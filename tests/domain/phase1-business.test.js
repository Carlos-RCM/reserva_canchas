import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { checkAvailability, intervalsOverlap } from "../../src/domain/availability.js";
import { registerManualPayment } from "../../src/domain/payment.js";
import {
  PROMOTION_PRIORITY_MODES,
  calculateAdvanceRequiredMinor,
  getApplicableUsageRules,
  resolvePricingForInterval
} from "../../src/domain/pricing.js";
import { buildBasicReports } from "../../src/domain/reports.js";
import {
  changeReservationStatus,
  createPunctualReservation
} from "../../src/domain/reservation.js";
import { PAYMENT_METHOD, PAYMENT_STATUS, RESERVATION_STATUS } from "../../src/domain/schema.js";
import { setCourtActive, upsertCourt } from "../../src/domain/court.js";

async function loadSeed() {
  const raw = await readFile(new URL("../../data/datos.json", import.meta.url), "utf8");
  return JSON.parse(raw);
}

test("disponibilidad: intervalos semiabiertos permiten consecutivas y bloquean cruces parciales/totales", async () => {
  const catalog = await loadSeed();
  assert.equal(intervalsOverlap(19 * 60, 20 * 60, 20 * 60, 21 * 60), false);
  assert.equal(intervalsOverlap(18 * 60 + 30, 19 * 60 + 30, 18 * 60, 19 * 60), true);

  // Cancha 1 ya tiene 18:00-19:00 y 19:00-20:00 el 2026-12-08 -> 20:00-21:00 es consecutiva válida
  const validNext = checkAvailability(catalog, {
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "20:00",
    endTime: "21:00"
  });
  assert.equal(validNext.available, true);

  // Cruce parcial 18:30-19:30 sobre cancha-1 debe rechazarse
  const partialOverlap = checkAvailability(catalog, {
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "18:30",
    endTime: "19:30"
  });
  assert.equal(partialOverlap.available, false);
  assert.ok(partialOverlap.reasons.some((r) => r.includes("reserva activa")));

  // Mismo horario 18:00-19:00 en cancha-3 (distinta) debe estar disponible
  const otherCourt = checkAvailability(catalog, {
    courtId: "cancha-3",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "18:00",
    endTime: "19:00"
  });
  assert.equal(otherCourt.available, true);
});

test("disponibilidad: detecta bloqueos, turnos fijos, excepciones, cancha inactiva y fuera de horario", async () => {
  const catalog = await loadSeed();

  // Bloqueo por granizo en cancha-3 15:00-17:00
  const blocked = checkAvailability(catalog, {
    courtId: "cancha-3",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "15:00",
    endTime: "16:00"
  });
  assert.equal(blocked.available, false);
  assert.ok(blocked.reasons.some((r) => r.includes("bloqueado")));

  // Turno fijo martes en cancha-2 20:00-21:00
  const fixedBusy = checkAvailability(catalog, {
    courtId: "cancha-2",
    sportId: "futsal",
    date: "2026-12-08",
    startTime: "20:00",
    endTime: "21:00"
  });
  assert.equal(fixedBusy.available, false);
  assert.ok(fixedBusy.reasons.some((r) => r.includes("turno fijo")));

  // Con excepción registrada para esa fecha se libera
  catalog.recurringBookings[0].exceptions.push("2026-12-08");
  const freedByException = checkAvailability(catalog, {
    courtId: "cancha-2",
    sportId: "futsal",
    date: "2026-12-08",
    startTime: "20:00",
    endTime: "21:00"
  });
  assert.equal(freedByException.available, true);

  // Fuera de horario en cancha-2 (abre 08:00-22:00)
  const outOfHours = checkAvailability(catalog, {
    courtId: "cancha-2",
    sportId: "voley",
    date: "2026-12-08",
    startTime: "07:00",
    endTime: "08:00"
  });
  assert.equal(outOfHours.available, false);

  // Cancha desactivada no admite reservas
  const deactivated = setCourtActive(catalog, "cancha-3", false).catalog;
  const inactiveCheck = checkAvailability(deactivated, {
    courtId: "cancha-3",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "09:00",
    endTime: "10:00"
  });
  assert.equal(inactiveCheck.available, false);
});

test("tarifas y reglas: aplica prioridad promocional, franja mixta diurna/nocturna y normas por modalidad", async () => {
  const catalog = await loadSeed();

  // En cancha-3 09:00-10:00 coinciden promocional (80 Bs) y diurna (100 Bs) -> PROMOTIONAL_FIRST gana 8000
  const promo = resolvePricingForInterval(catalog, {
    courtId: "cancha-3",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "09:00",
    endTime: "10:00"
  });
  assert.equal(promo.ok, true);
  assert.equal(promo.totalMinor, 8000);

  // Cambiar prioridad a HIGHEST_SPECIFICITY (y promo sin sportId) mantiene regla clara
  catalog.venue.promotionPriority = PROMOTION_PRIORITY_MODES.HIGHEST_SPECIFICITY;
  const mixed = resolvePricingForInterval(catalog, {
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "17:00",
    endTime: "19:00"
  });
  // 17:00-18:00 diurna (10000) + 18:00-19:00 nocturna (14000) = 24000
  assert.equal(mixed.ok, true);
  assert.equal(mixed.totalMinor, 24000);
  assert.equal(calculateAdvanceRequiredMinor(24000, 30), 7200);

  const voleyRules = getApplicableUsageRules(catalog, {
    courtId: "cancha-2",
    sportId: "voley"
  });
  assert.equal(voleyRules.length, 1);
  assert.equal(voleyRules[0].id, "regla-voley-modular");
});

test("reservas, pagos y cancelación: exige normas, separa estados, calcula saldos y libera horario", async () => {
  const catalog = await loadSeed();
  const rules = getApplicableUsageRules(catalog, { courtId: "cancha-1", sportId: "futbol-7" });

  // Sin aceptar normas falla
  const rejectedNoRules = createPunctualReservation(
    catalog,
    {
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-08",
      startTime: "20:00",
      endTime: "21:00",
      customerName: "Equipo Prueba",
      customerPhone: "71111111",
      acceptedRules: false,
      acceptedRuleIds: []
    },
    "2026-12-08T12:00:00-04:00"
  );
  assert.equal(rejectedNoRules.ok, false);

  // Con normas aceptadas crea reserva en estado PENDING y UNPAID
  const created = createPunctualReservation(
    catalog,
    {
      id: "res-test-1",
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-08",
      startTime: "20:00",
      endTime: "21:00",
      customerName: "Equipo Prueba",
      customerPhone: "71111111",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id)
    },
    "2026-12-08T12:00:00-04:00"
  );
  assert.equal(created.ok, true);
  assert.equal(created.reservation.status, RESERVATION_STATUS.PENDING);
  assert.equal(created.reservation.paymentStatus, PAYMENT_STATUS.UNPAID);
  assert.equal(created.reservation.totalMinor, 14000);
  assert.equal(created.reservation.advanceRequiredMinor, 4200);

  // Pago parcial deja estado de pago ADVANCE_PARTIAL sin mutar estado operativo
  const paid1 = registerManualPayment(
    created.catalog,
    { reservationId: "res-test-1", amountMinor: 4200, method: PAYMENT_METHOD.QR },
    "2026-12-08T12:05:00-04:00"
  );
  assert.equal(paid1.ok, true);
  const resAfter1 = paid1.catalog.reservations.find((r) => r.id === "res-test-1");
  assert.equal(resAfter1.paymentStatus, PAYMENT_STATUS.ADVANCE_PARTIAL);
  assert.equal(resAfter1.status, RESERVATION_STATUS.PENDING);

  // Pago mayor al saldo pendiente debe rechazarse
  const overpay = registerManualPayment(
    paid1.catalog,
    { reservationId: "res-test-1", amountMinor: 10000, method: PAYMENT_METHOD.CASH },
    "2026-12-08T12:10:00-04:00"
  );
  assert.equal(overpay.ok, false);

  // Pago restante completa PAID
  const paid2 = registerManualPayment(
    paid1.catalog,
    { reservationId: "res-test-1", amountMinor: 9800, method: PAYMENT_METHOD.CASH },
    "2026-12-08T12:15:00-04:00"
  );
  assert.equal(paid2.ok, true);
  const resAfter2 = paid2.catalog.reservations.find((r) => r.id === "res-test-1");
  assert.equal(resAfter2.paymentStatus, PAYMENT_STATUS.PAID);

  // Cancelar libera horario pero conserva registro en historial
  const cancelled = changeReservationStatus(
    paid2.catalog,
    "res-test-1",
    RESERVATION_STATUS.CANCELLED,
    "2026-12-08T13:00:00-04:00"
  );
  assert.equal(cancelled.ok, true);
  assert.ok(cancelled.catalog.reservations.some((r) => r.id === "res-test-1"));
  const freedCheck = checkAvailability(cancelled.catalog, {
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-08",
    startTime: "20:00",
    endTime: "21:00"
  });
  assert.equal(freedCheck.available, true);
});

test("administración de canchas polifuncionales y reportes básicos", async () => {
  const catalog = await loadSeed();
  const added = upsertCourt(catalog, {
    id: "cancha-4",
    name: "Cancha 4 — Mixta",
    surface: "Césped sintético",
    capacity: 14,
    openingStart: "08:00",
    openingEnd: "22:00",
    sportIds: ["futbol-7", "futsal"]
  });
  assert.equal(added.ok, true);
  assert.equal(added.catalog.courts.length, 4);

  const report = buildBasicReports(catalog, { dateFrom: "2026-12-08", dateTo: "2026-12-08" });
  assert.equal(report.activeReservationsCount, 3);
  assert.equal(report.totalBilledMinor, 40000);
  assert.equal(report.totalCollectedMinor, 16200);
  assert.equal(report.totalPendingBalanceMinor, 23800);
  assert.equal(report.byMethodMinor[PAYMENT_METHOD.QR], 4200);
  assert.equal(report.byMethodMinor[PAYMENT_METHOD.CASH], 12000);
  assert.equal(report.statusCounts[RESERVATION_STATUS.CONFIRMED], 2);
  assert.equal(report.statusCounts[RESERVATION_STATUS.PENDING], 1);
  assert.equal(report.statusCounts[RESERVATION_STATUS.NO_SHOW], 0);
  assert.ok(report.occupancyByCourt.every((row) => row.availableSlots > 0));
  assert.ok(report.occupancyByCourt.every((row) => row.occupancyPct >= 0 && row.occupancyPct <= 100));
  assert.ok(report.bySport.some((row) => row.sportId === "futbol-7"));
});
