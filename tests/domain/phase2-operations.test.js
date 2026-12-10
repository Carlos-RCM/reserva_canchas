import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { checkAvailability } from "../../src/domain/availability.js";
import { findImpactedByBlock, updateVenueConfig } from "../../src/domain/court.js";
import {
  addDaysIso,
  addRecurringException,
  buildWeeklyAvailability,
  createRecurringBooking,
  expandRecurringOccurrences,
  removeRecurringException,
  toggleRecurringActive
} from "../../src/domain/recurring-booking.js";
import { filterReservations, rescheduleReservation } from "../../src/domain/reservation.js";
import { GRID_SLOT_STATE, PAYMENT_STATUS } from "../../src/domain/schema.js";

async function loadSeed() {
  const raw = await readFile(new URL("../../data/datos.json", import.meta.url), "utf8");
  return JSON.parse(raw);
}

test("turnos fijos: expansión semanal, creación validada y detección de conflictos", async () => {
  const catalog = await loadSeed();

  // Turno fijo seed: martes (2) en cancha-2 20:00-21:00 desde 2026-11-01
  const occs = expandRecurringOccurrences(catalog.recurringBookings[0], "2026-12-01", "2026-12-22");
  assert.deepEqual(
    occs.map((o) => o.date),
    ["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22"]
  );

  // Intentar crear turno fijo en cancha-1 martes 18:00-19:00 choca con reserva seed 2026-12-08
  const blocked = createRecurringBooking(catalog, {
    courtId: "cancha-1",
    sportId: "futbol-7",
    weekday: 2,
    startTime: "18:00",
    endTime: "19:00",
    validFrom: "2026-12-01",
    validUntil: "2026-12-31",
    customerName: "Equipo Martes",
    customerPhone: "73333333",
    skipConflictingDates: false
  });
  assert.equal(blocked.ok, false);
  assert.ok(blocked.errors.some((e) => e.includes("2026-12-08")));

  // Con skipConflictingDates=true agrega 2026-12-08 como excepción automática y se crea limpio
  const createdWithSkip = createRecurringBooking(catalog, {
    id: "fijo-martes-c1",
    courtId: "cancha-1",
    sportId: "futbol-7",
    weekday: 2,
    startTime: "18:00",
    endTime: "19:00",
    validFrom: "2026-12-01",
    validUntil: "2026-12-31",
    customerName: "Equipo Martes",
    customerPhone: "73333333",
    skipConflictingDates: true
  });
  assert.equal(createdWithSkip.ok, true);
  assert.deepEqual(createdWithSkip.recurring.exceptions, ["2026-12-08"]);

  // El martes 2026-12-15 sí queda ocupado por el turno fijo
  const dec15 = checkAvailability(createdWithSkip.catalog, {
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-15",
    startTime: "18:00",
    endTime: "19:00"
  });
  assert.equal(dec15.available, false);
});

test("excepciones y pausa de turno fijo liberan fechas puntuales y validan al reactivar", async () => {
  const catalog = await loadSeed();

  // Fecha que no coincide con martes (2026-12-09 es miércoles) se rechaza
  const badWeekday = addRecurringException(catalog, "fijo-demo-001", "2026-12-09");
  assert.equal(badWeekday.ok, false);

  // Agregar excepción en martes 2026-12-15 libera el horario
  const added = addRecurringException(catalog, "fijo-demo-001", "2026-12-15");
  assert.equal(added.ok, true);
  const avail = checkAvailability(added.catalog, {
    courtId: "cancha-2",
    sportId: "futsal",
    date: "2026-12-15",
    startTime: "20:00",
    endTime: "21:00"
  });
  assert.equal(avail.available, true);

  // Si alguien reserva el 2026-12-15, no se puede quitar la excepción
  const withCollision = structuredClone(added.catalog);
  withCollision.reservations.push({
    ...withCollision.reservations[2],
    id: "res-en-excepcion",
    date: "2026-12-15",
    startTime: "20:00",
    endTime: "21:00"
  });
  const cannotRemove = removeRecurringException(withCollision, "fijo-demo-001", "2026-12-15");
  assert.equal(cannotRemove.ok, false);

  // Pausar y reactivar cuando no hay conflicto
  const paused = toggleRecurringActive(catalog, "fijo-demo-001", false);
  assert.equal(paused.ok, true);
  assert.equal(paused.catalog.recurringBookings[0].active, false);
  const resumed = toggleRecurringActive(paused.catalog, "fijo-demo-001", true);
  assert.equal(resumed.ok, true);
});

test("bloqueo climático detecta impacto y reprogramación respeta política e historial", async () => {
  const catalog = await loadSeed();

  // Bloqueo en cancha-1 18:00-20:00 el 2026-12-08 impacta res-demo-001 y res-demo-002
  const impact = findImpactedByBlock(catalog, {
    courtId: "cancha-1",
    date: "2026-12-08",
    startTime: "18:00",
    endTime: "20:00"
  });
  assert.equal(impact.reservations.length, 2);

  // Política KEEP_ORIGINAL_PRICE: mover res-demo-001 (140 Bs, pagado 42 Bs) a cancha-2 techada (120 Bs) conserva 140 Bs
  const keepCfg = updateVenueConfig(catalog, {
    advancePercentage: 30,
    promotionPriority: "PROMOTIONAL_FIRST",
    weatherReschedulePolicy: "KEEP_ORIGINAL_PRICE"
  }).catalog;

  const reschedKeep = rescheduleReservation(
    keepCfg,
    "res-demo-001",
    {
      courtId: "cancha-2",
      sportId: "futsal",
      date: "2026-12-08",
      startTime: "18:00",
      endTime: "19:00",
      reason: "Granizo en cancha abierta: traslado a techada",
      isWeatherContingency: true
    },
    "2026-12-08T17:30:00-04:00"
  );
  assert.equal(reschedKeep.ok, true);
  const moved = reschedKeep.catalog.reservations.find((r) => r.id === "res-demo-001");
  assert.equal(moved.courtId, "cancha-2");
  assert.equal(moved.totalMinor, 14000);
  assert.equal(moved.paymentStatus, PAYMENT_STATUS.ADVANCE_PARTIAL);
  assert.equal(moved.rescheduleHistory.length, 1);
  assert.equal(moved.rescheduleHistory[0].policyApplied, "KEEP_ORIGINAL_PRICE");

  // Con RECALCULATE_RATE al mover res-demo-001 (140 Bs) a horario diurno (100 Bs), recalcula a 100 Bs
  const reschedRecalc = rescheduleReservation(
    catalog,
    "res-demo-001",
    {
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-08",
      startTime: "10:00",
      endTime: "11:00",
      reason: "Cambio solicitado a horario diurno",
      isWeatherContingency: false
    },
    "2026-12-08T09:00:00-04:00"
  );
  assert.equal(reschedRecalc.ok, true);
  const movedRecalc = reschedRecalc.catalog.reservations.find((r) => r.id === "res-demo-001");
  assert.equal(movedRecalc.totalMinor, 10000);

  // Reprogramar a un horario en el pasado (hoy 2026-12-10 18:05 -> 08:00) debe rechazarse
  const reschedPast = rescheduleReservation(
    catalog,
    "res-demo-001",
    {
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "08:00",
      endTime: "09:00",
      reason: "Intento en horario pasado",
      isWeatherContingency: false
    },
    "2026-12-10T18:05:00-04:00"
  );
  assert.equal(reschedPast.ok, false);
  assert.ok(reschedPast.errors.some((e) => e.includes("pasado")));
});

test("calendario semanal de 7 días y filtros ampliados funcionan correctamente", async () => {
  const catalog = await loadSeed();
  assert.equal(addDaysIso("2026-12-08", 6), "2026-12-14");

  const court2 = catalog.courts.find((c) => c.id === "cancha-2");
  const weekly = buildWeeklyAvailability(catalog, court2, "2026-12-08", 7);
  assert.equal(weekly.length, 7);
  assert.equal(weekly[0].date, "2026-12-08");
  assert.equal(
    weekly[0].slots.find((s) => s.startTime === "20:00").state,
    GRID_SLOT_STATE.FIXED
  );

  const filtered = filterReservations(catalog, {
    dateFrom: "2026-12-08",
    dateTo: "2026-12-08",
    sportId: "voley"
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, "res-demo-003");
});
