/**
 * Reportes puros de ocupación, ingresos cobrados y saldos por cobrar (Fase 1).
 */

import {
  PAYMENT_METHOD,
  RESERVATION_STATUS,
  isValidIsoDate,
  parseTimeToMinutes
} from "./schema.js";

function inDateRange(date, dateFrom, dateTo) {
  if (dateFrom && date < dateFrom) return false;
  if (dateTo && date > dateTo) return false;
  return true;
}

function durationSlots(startTime, endTime, slotMinutes) {
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  if (s === null || e === null || s >= e) return 0;
  return (e - s) / slotMinutes;
}

function countDaysInclusive(dateFrom, dateTo, fallbackDates) {
  if (isValidIsoDate(dateFrom) && isValidIsoDate(dateTo) && dateFrom <= dateTo) {
    const start = Date.parse(`${dateFrom}T00:00:00Z`);
    const end = Date.parse(`${dateTo}T00:00:00Z`);
    return Math.floor((end - start) / 86400000) + 1;
  }
  return new Set(fallbackDates).size || 1;
}

/**
 * Construye reportes básicos de ocupación y finanzas para un rango de fechas.
 */
export function buildBasicReports(catalog, { dateFrom = "", dateTo = "", courtId = "ALL" } = {}) {
  const slotMinutes = catalog.venue?.defaultSlotDuration || 60;
  const courts = (catalog.courts || []).filter((c) => courtId === "ALL" || c.id === courtId);

  const relevantReservations = (catalog.reservations || []).filter(
    (r) =>
      (courtId === "ALL" || r.courtId === courtId) &&
      inDateRange(r.date, dateFrom, dateTo)
  );

  const activeReservations = relevantReservations.filter(
    (r) => r.status !== RESERVATION_STATUS.CANCELLED
  );

  const statusCounts = {
    [RESERVATION_STATUS.PENDING]: 0,
    [RESERVATION_STATUS.CONFIRMED]: 0,
    [RESERVATION_STATUS.COMPLETED]: 0,
    [RESERVATION_STATUS.CANCELLED]: 0,
    [RESERVATION_STATUS.NO_SHOW]: 0
  };
  for (const reservation of relevantReservations) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, reservation.status)) {
      statusCounts[reservation.status] += 1;
    }
  }

  const relevantResIds = new Set(relevantReservations.map((r) => r.id));
  const relevantPayments = (catalog.payments || []).filter((p) =>
    relevantResIds.has(p.reservationId)
  );

  const byMethodMinor = {
    [PAYMENT_METHOD.CASH]: 0,
    [PAYMENT_METHOD.TRANSFER]: 0,
    [PAYMENT_METHOD.QR]: 0,
    [PAYMENT_METHOD.OTHER]: 0
  };
  for (const pay of relevantPayments) {
    byMethodMinor[pay.method] = (byMethodMinor[pay.method] || 0) + pay.amountMinor;
  }

  let totalBilledMinor = 0;
  let totalCollectedMinor = 0;
  let totalPendingBalanceMinor = 0;

  for (const res of activeReservations) {
    totalBilledMinor += res.totalMinor;
    totalCollectedMinor += res.paidMinor;
    totalPendingBalanceMinor += Math.max(0, res.totalMinor - res.paidMinor);
  }

  const occupancyByCourt = courts.map((court) => {
    const courtRes = activeReservations.filter((r) => r.courtId === court.id);
    const courtBlocks = (catalog.blocks || []).filter(
      (b) => b.courtId === court.id && inDateRange(b.date, dateFrom, dateTo)
    );
    const reservedSlots = courtRes.reduce(
      (sum, r) => sum + durationSlots(r.startTime, r.endTime, slotMinutes),
      0
    );
    const blockedSlots = courtBlocks.reduce(
      (sum, b) => sum + durationSlots(b.startTime, b.endTime, slotMinutes),
      0
    );
    const courtIncomeMinor = courtRes.reduce((sum, r) => sum + r.paidMinor, 0);
    const courtPendingMinor = courtRes.reduce(
      (sum, r) => sum + Math.max(0, r.totalMinor - r.paidMinor),
      0
    );
    const openingStart = parseTimeToMinutes(court.openingHours?.start);
    const openingEnd = parseTimeToMinutes(court.openingHours?.end);
    const daysInRange = countDaysInclusive(
      dateFrom,
      dateTo,
      activeReservations.filter((r) => r.courtId === court.id).map((r) => r.date)
    );
    const courtAvailableSlots =
      court.active && openingStart !== null && openingEnd !== null && openingEnd > openingStart
        ? ((openingEnd - openingStart) / slotMinutes) * daysInRange
        : 0;
    const occupancyPct = courtAvailableSlots > 0
      ? Math.min(100, Math.round((reservedSlots / courtAvailableSlots) * 100))
      : 0;

    return {
      courtId: court.id,
      courtName: court.name,
      active: court.active,
      reservationCount: courtRes.length,
      reservedSlots,
      availableSlots: courtAvailableSlots,
      occupancyPct,
      blockedSlots,
      collectedMinor: courtIncomeMinor,
      pendingMinor: courtPendingMinor
    };
  });

  const bySport = {};
  for (const reservation of activeReservations) {
    const sportId = reservation.sportId || "SIN_MODALIDAD";
    if (!bySport[sportId]) {
      bySport[sportId] = {
        sportId,
        reservationCount: 0,
        reservedSlots: 0,
        collectedMinor: 0,
        pendingMinor: 0
      };
    }
    bySport[sportId].reservationCount += 1;
    bySport[sportId].reservedSlots += durationSlots(
      reservation.startTime,
      reservation.endTime,
      slotMinutes
    );
    bySport[sportId].collectedMinor += reservation.paidMinor;
    bySport[sportId].pendingMinor += Math.max(0, reservation.totalMinor - reservation.paidMinor);
  }

  return {
    totalReservationsCount: relevantReservations.length,
    activeReservationsCount: activeReservations.length,
    cancelledReservationsCount: relevantReservations.length - activeReservations.length,
    statusCounts,
    bySport: Object.values(bySport).sort((a, b) => b.reservedSlots - a.reservedSlots),
    totalBilledMinor,
    totalCollectedMinor,
    totalPendingBalanceMinor,
    byMethodMinor,
    occupancyByCourt
  };
}
