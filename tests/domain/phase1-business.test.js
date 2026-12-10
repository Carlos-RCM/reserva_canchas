import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  buildAvailabilityGrid,
  checkAvailability,
  intervalsOverlap,
  isPastDateTime
} from "../../src/domain/availability.js";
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

test("disponibilidad y reserva: bloquean fechas u horarios del pasado respecto a nowIso", async () => {
  const catalog = await loadSeed();
  const nowIso = "2026-12-10T18:05:00-04:00";

  assert.equal(isPastDateTime("2026-12-09", "20:00", nowIso), true);
  assert.equal(isPastDateTime("2026-12-10", "08:00", nowIso), true);
  assert.equal(isPastDateTime("2026-12-10", "18:00", nowIso), true);
  assert.equal(isPastDateTime("2026-12-10", "19:00", nowIso), false);
  assert.equal(isPastDateTime("2026-12-11", "08:00", nowIso), false);

  const pastCheck = checkAvailability(
    catalog,
    {
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "08:00",
      endTime: "09:00"
    },
    { nowIso }
  );
  assert.equal(pastCheck.available, false);
  assert.ok(pastCheck.reasons.some((r) => r.includes("pasado")));

  const rules = getApplicableUsageRules(catalog, { courtId: "cancha-1", sportId: "futbol-7" });
  const rejectedPastBooking = createPunctualReservation(
    catalog,
    {
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "08:00",
      endTime: "09:00",
      customerName: "Cliente Tarde",
      customerPhone: "71111111",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id)
    },
    nowIso
  );
  assert.equal(rejectedPastBooking.ok, false);
  assert.ok(rejectedPastBooking.errors.some((e) => e.includes("pasado")));

  // En la grilla de hoy a las 18:05, 08:00 queda marcado isPast y 19:00 queda disponible
  const court1 = catalog.courts.find((c) => c.id === "cancha-1");
  const todayGrid = buildAvailabilityGrid(catalog, court1, "2026-12-10", { nowIso });
  assert.equal(todayGrid.find((s) => s.startTime === "08:00").isPast, true);
  assert.equal(todayGrid.find((s) => s.startTime === "19:00").isPast, false);
});

test("anticipo requerido, retención, declaración de pago y límite por teléfono", async () => {
  const catalog = await loadSeed();
  const nowIso = "2026-12-10T10:00:00-04:00";
  const rules = getApplicableUsageRules(catalog, { courtId: "cancha-1", sportId: "futbol-7" });

  // Declarar pago QR sin referencia se rechaza
  const missingRef = createPunctualReservation(
    catalog,
    {
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "18:00",
      endTime: "19:00",
      customerName: "Equipo Anticipo",
      customerPhone: "74444444",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id),
      paymentClaim: { declaredMethod: "QR", reference: "" }
    },
    nowIso
  );
  assert.equal(missingRef.ok, false);

  // Crear pre-reserva 1 con declaración QR válida -> nace PENDING + UNPAID + holdExpiresAt (+30 min)
  const res1 = createPunctualReservation(
    catalog,
    {
      id: "res-hold-1",
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "18:00",
      endTime: "19:00",
      customerName: "Equipo Anticipo",
      customerPhone: "74444444",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id),
      paymentClaim: { declaredMethod: "QR", reference: "QR-9988" }
    },
    nowIso
  );
  assert.equal(res1.ok, true);
  assert.equal(res1.reservation.status, RESERVATION_STATUS.PENDING);
  assert.equal(res1.reservation.paymentStatus, PAYMENT_STATUS.UNPAID);
  assert.equal(res1.reservation.holdExpiresAt, "2026-12-10T10:30:00-04:00");
  assert.equal(res1.reservation.paymentClaim.reference, "QR-9988");

  // Confirmar sin haber registrado anticipo debe bloquearse
  const confirmBlocked = changeReservationStatus(
    res1.catalog,
    "res-hold-1",
    RESERVATION_STATUS.CONFIRMED,
    nowIso
  );
  assert.equal(confirmBlocked.ok, false);
  assert.equal(confirmBlocked.requiresAdvance, true);

  // Confirmar con excepción administrativa explícita sí permite y guarda nota
  const confirmExc = changeReservationStatus(
    res1.catalog,
    "res-hold-1",
    RESERVATION_STATUS.CONFIRMED,
    nowIso,
    { bypassAdvanceCheck: true, exceptionNote: "Cliente habitual autorizado" }
  );
  assert.equal(confirmExc.ok, true);
  assert.equal(
    confirmExc.catalog.reservations.find((r) => r.id === "res-hold-1").confirmationExceptionNote,
    "Cliente habitual autorizado"
  );

  // Registrar pago manual que cubre el anticipo con confirmIfAdvanceCovered=true confirma en 1 paso
  const paidConfirm = registerManualPayment(
    res1.catalog,
    {
      reservationId: "res-hold-1",
      amountMinor: 4200,
      method: PAYMENT_METHOD.QR,
      confirmIfAdvanceCovered: true
    },
    nowIso
  );
  assert.equal(paidConfirm.ok, true);
  assert.equal(paidConfirm.autoConfirmed, true);
  assert.equal(
    paidConfirm.catalog.reservations.find((r) => r.id === "res-hold-1").status,
    RESERVATION_STATUS.CONFIRMED
  );

  // Límite maxPendingPerPhone=2 bloquea la 3ra solicitud pendiente sin anticipo del mismo teléfono
  const p1 = createPunctualReservation(
    catalog,
    {
      id: "res-pend-1",
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "18:00",
      endTime: "19:00",
      customerName: "Usuario Spam",
      customerPhone: "75555555",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id)
    },
    nowIso
  );
  const p2 = createPunctualReservation(
    p1.catalog,
    {
      id: "res-pend-2",
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "19:00",
      endTime: "20:00",
      customerName: "Usuario Spam",
      customerPhone: "75555555",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id)
    },
    nowIso
  );
  const p3 = createPunctualReservation(
    p2.catalog,
    {
      id: "res-pend-3",
      courtId: "cancha-1",
      sportId: "futbol-7",
      date: "2026-12-10",
      startTime: "20:00",
      endTime: "21:00",
      customerName: "Usuario Spam",
      customerPhone: "75555555",
      acceptedRules: true,
      acceptedRuleIds: rules.map((r) => r.id)
    },
    nowIso
  );
  assert.equal(p2.ok, true);
  assert.equal(p3.ok, false);
  assert.ok(p3.errors.some((e) => e.includes("pendiente")));
});
