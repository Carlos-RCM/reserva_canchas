/**
 * Proyección pura de solo lectura para la grilla semilla de Fase 0.
 * Sin DOM ni persistencia; el motor completo de disponibilidad y reservas corresponde a Fase 1.
 */

import {
  BLOCK_REASON,
  GRID_SLOT_STATE,
  RESERVATION_STATUS,
  getWeekdayFromIsoDate,
  parseTimeToMinutes
} from "./schema.js";

function formatMinutesToHhmm(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mins = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Genera bloques horarios de vista previa para una cancha y fecha dadas a partir del seed.
 */
export function buildCourtSeedTimeline(catalog, court, isoDate) {
  if (!catalog || !court || !court.openingHours) {
    return [];
  }
  const slotMinutes = catalog.venue?.defaultSlotDuration || 60;
  const openMin = parseTimeToMinutes(court.openingHours.start);
  const closeMin = parseTimeToMinutes(court.openingHours.end);
  if (openMin === null || closeMin === null || openMin >= closeMin) {
    return [];
  }

  const weekday = getWeekdayFromIsoDate(isoDate);
  const activeReservations = (catalog.reservations || []).filter(
    (r) =>
      r.courtId === court.id &&
      r.date === isoDate &&
      r.status !== RESERVATION_STATUS.CANCELLED
  );
  const courtBlocks = (catalog.blocks || []).filter(
    (b) => b.courtId === court.id && b.date === isoDate
  );
  const courtRecurring = (catalog.recurringBookings || []).filter(
    (rb) =>
      rb.courtId === court.id &&
      rb.active &&
      weekday !== null &&
      rb.weekday === weekday &&
      isoDate >= rb.validFrom &&
      isoDate <= rb.validUntil &&
      !(rb.exceptions || []).includes(isoDate)
  );

  const slots = [];
  for (let start = openMin; start + slotMinutes <= closeMin; start += slotMinutes) {
    const end = start + slotMinutes;
    const startTime = formatMinutesToHhmm(start);
    const endTime = formatMinutesToHhmm(end);

    const matchedBlock = courtBlocks.find((b) =>
      intervalsOverlap(start, end, parseTimeToMinutes(b.startTime), parseTimeToMinutes(b.endTime))
    );
    if (matchedBlock) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.BLOCKED,
        detail: matchedBlock.description || matchedBlock.reason || BLOCK_REASON.OTHER
      });
      continue;
    }

    const matchedReservation = activeReservations.find((r) =>
      intervalsOverlap(start, end, parseTimeToMinutes(r.startTime), parseTimeToMinutes(r.endTime))
    );
    if (matchedReservation) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.RESERVED,
        detail: `${matchedReservation.customer?.name || "Reserva"} (${matchedReservation.sportId})`
      });
      continue;
    }

    const matchedRecurring = courtRecurring.find((rb) =>
      intervalsOverlap(start, end, parseTimeToMinutes(rb.startTime), parseTimeToMinutes(rb.endTime))
    );
    if (matchedRecurring) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.FIXED,
        detail: `${matchedRecurring.customer?.name || "Turno fijo"} (${matchedRecurring.sportId})`
      });
      continue;
    }

    slots.push({
      startTime,
      endTime,
      state: GRID_SLOT_STATE.FREE,
      detail: "Disponible (vista previa)"
    });
  }

  return slots;
}
