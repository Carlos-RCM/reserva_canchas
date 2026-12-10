/**
 * Reglas puras de disponibilidad, intervalos semiabiertos [inicio, fin) y detección de solapamientos.
 * Sin dependencias de DOM ni localStorage.
 */

import {
  BLOCK_REASON,
  GRID_SLOT_STATE,
  RESERVATION_STATUS,
  getWeekdayFromIsoDate,
  isValidIsoDate,
  parseTimeToMinutes
} from "./schema.js";

export function formatMinutesToHhmm(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mins = String(totalMinutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

/**
 * Intervalos semiabiertos [aStart, aEnd) y [bStart, bEnd).
 * 19:00-20:00 y 20:00-21:00 no se solapan porque 1140 < 1200 && 1200 < 1200 es falso.
 */
export function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Evalúa si un turno fijo aplica en una fecha ISO dada.
 */
export function doesRecurringApplyOnDate(recurring, isoDate) {
  if (!recurring || !recurring.active || !isValidIsoDate(isoDate)) {
    return false;
  }
  const weekday = getWeekdayFromIsoDate(isoDate);
  if (weekday === null || recurring.weekday !== weekday) {
    return false;
  }
  if (isoDate < recurring.validFrom || isoDate > recurring.validUntil) {
    return false;
  }
  return !(recurring.exceptions || []).includes(isoDate);
}

/**
 * Detecta todos los conflictos en misma cancha y fecha contra reservas activas, turnos fijos y bloqueos.
 */
export function findSlotConflicts(
  catalog,
  { courtId, date, startTime, endTime, excludeReservationId = null }
) {
  const conflicts = [];
  const reqStart = parseTimeToMinutes(startTime);
  const reqEnd = parseTimeToMinutes(endTime);
  if (reqStart === null || reqEnd === null || reqStart >= reqEnd) {
    return conflicts;
  }

  for (const block of catalog.blocks || []) {
    if (block.courtId !== courtId || block.date !== date) continue;
    const bStart = parseTimeToMinutes(block.startTime);
    const bEnd = parseTimeToMinutes(block.endTime);
    if (bStart !== null && bEnd !== null && intervalsOverlap(reqStart, reqEnd, bStart, bEnd)) {
      conflicts.push({
        kind: "BLOCK",
        id: block.id,
        startTime: block.startTime,
        endTime: block.endTime,
        label: block.description || block.reason || BLOCK_REASON.OTHER
      });
    }
  }

  for (const res of catalog.reservations || []) {
    if (res.id === excludeReservationId) continue;
    if (res.courtId !== courtId || res.date !== date) continue;
    if (res.status === RESERVATION_STATUS.CANCELLED) continue;
    const rStart = parseTimeToMinutes(res.startTime);
    const rEnd = parseTimeToMinutes(res.endTime);
    if (rStart !== null && rEnd !== null && intervalsOverlap(reqStart, reqEnd, rStart, rEnd)) {
      conflicts.push({
        kind: "RESERVATION",
        id: res.id,
        status: res.status,
        holdExpiresAt: res.holdExpiresAt || null,
        startTime: res.startTime,
        endTime: res.endTime,
        label: `${res.customer?.name || "Reserva"} (${res.sportId})`
      });
    }
  }

  for (const rec of catalog.recurringBookings || []) {
    if (rec.courtId !== courtId || !doesRecurringApplyOnDate(rec, date)) continue;
    const fStart = parseTimeToMinutes(rec.startTime);
    const fEnd = parseTimeToMinutes(rec.endTime);
    if (fStart !== null && fEnd !== null && intervalsOverlap(reqStart, reqEnd, fStart, fEnd)) {
      conflicts.push({
        kind: "RECURRING",
        id: rec.id,
        startTime: rec.startTime,
        endTime: rec.endTime,
        label: `${rec.customer?.name || "Turno fijo"} (${rec.sportId})`
      });
    }
  }

  return conflicts;
}

/**
 * Determina si una fecha y hora de inicio ya transcurrieron respecto a nowIso (YYYY-MM-DDTHH:mm...).
 */
export function isPastDateTime(date, startTime, nowIso) {
  if (typeof nowIso !== "string" || nowIso.length < 16) return false;
  const nowDate = nowIso.slice(0, 10);
  const nowMinutes = parseTimeToMinutes(nowIso.slice(11, 16));
  const reqStart = parseTimeToMinutes(startTime);
  if (!isValidIsoDate(date) || !isValidIsoDate(nowDate) || nowMinutes === null || reqStart === null) {
    return false;
  }
  if (date < nowDate) return true;
  if (date === nowDate && reqStart <= nowMinutes) return true;
  return false;
}

/**
 * Valida disponibilidad completa para una solicitud puntual.
 */
export function checkAvailability(
  catalog,
  { courtId, sportId, date, startTime, endTime, excludeReservationId = null },
  options = {}
) {
  const reasons = [];
  const court = (catalog.courts || []).find((c) => c.id === courtId);

  if (!court) {
    reasons.push("La cancha seleccionada no existe.");
    return { available: false, reasons, conflicts: [] };
  }
  if (!court.active) {
    reasons.push(`La cancha "${court.name}" está desactivada y no admite reservas.`);
  }
  if (sportId && !(court.sportIds || []).includes(sportId)) {
    reasons.push(`La modalidad "${sportId}" no está habilitada en "${court.name}".`);
  }
  if (!isValidIsoDate(date)) {
    reasons.push("La fecha debe tener formato válido YYYY-MM-DD.");
  }

  const reqStart = parseTimeToMinutes(startTime);
  const reqEnd = parseTimeToMinutes(endTime);
  if (reqStart === null || reqEnd === null) {
    reasons.push("Las horas de inicio y fin deben tener formato HH:mm.");
  } else if (reqStart >= reqEnd) {
    reasons.push("La hora de inicio debe ser estrictamente anterior a la hora de fin.");
  } else if (court.openingHours) {
    const openMin = parseTimeToMinutes(court.openingHours.start);
    const closeMin = parseTimeToMinutes(court.openingHours.end);
    if (openMin !== null && closeMin !== null && (reqStart < openMin || reqEnd > closeMin)) {
      reasons.push(
        `El horario solicitado (${startTime}–${endTime}) está fuera del horario operativo (${court.openingHours.start}–${court.openingHours.end}).`
      );
    }
  }

  if (options.nowIso && isPastDateTime(date, startTime, options.nowIso)) {
    reasons.push("No se puede reservar en una fecha u horario del pasado.");
  }

  const conflicts =
    reasons.length === 0
      ? findSlotConflicts(catalog, { courtId, date, startTime, endTime, excludeReservationId })
      : [];

  for (const conflict of conflicts) {
    if (conflict.kind === "BLOCK") {
      reasons.push(`Horario bloqueado (${conflict.startTime}–${conflict.endTime}): ${conflict.label}.`);
    } else if (conflict.kind === "RESERVATION") {
      reasons.push(`Ya existe una reserva activa en ${conflict.startTime}–${conflict.endTime}.`);
    } else if (conflict.kind === "RECURRING") {
      reasons.push(`Existe un turno fijo semanal en ${conflict.startTime}–${conflict.endTime}.`);
    }
  }

  return {
    available: reasons.length === 0,
    reasons,
    conflicts
  };
}

/**
 * Construye la grilla horaria por franjas para una cancha y fecha.
 */
export function buildAvailabilityGrid(catalog, court, isoDate, options = {}) {
  if (!catalog || !court || !court.openingHours || !isValidIsoDate(isoDate)) {
    return [];
  }
  const slotMinutes = catalog.venue?.defaultSlotDuration || 60;
  const openMin = parseTimeToMinutes(court.openingHours.start);
  const closeMin = parseTimeToMinutes(court.openingHours.end);
  if (openMin === null || closeMin === null || openMin >= closeMin) {
    return [];
  }

  const slots = [];
  for (let start = openMin; start + slotMinutes <= closeMin; start += slotMinutes) {
    const end = start + slotMinutes;
    const startTime = formatMinutesToHhmm(start);
    const endTime = formatMinutesToHhmm(end);
    const conflicts = findSlotConflicts(catalog, {
      courtId: court.id,
      date: isoDate,
      startTime,
      endTime
    });

    if (!court.active && conflicts.length === 0) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.BLOCKED,
        detail: "Cancha desactivada",
        conflict: null
      });
      continue;
    }

    const blockConflict = conflicts.find((c) => c.kind === "BLOCK");
    if (blockConflict) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.BLOCKED,
        detail: blockConflict.label,
        conflict: blockConflict
      });
      continue;
    }

    const resConflict = conflicts.find((c) => c.kind === "RESERVATION");
    if (resConflict) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.RESERVED,
        detail: resConflict.label,
        conflict: resConflict
      });
      continue;
    }

    const recConflict = conflicts.find((c) => c.kind === "RECURRING");
    if (recConflict) {
      slots.push({
        startTime,
        endTime,
        state: GRID_SLOT_STATE.FIXED,
        detail: recConflict.label,
        conflict: recConflict
      });
      continue;
    }

    const isPast = options.nowIso ? isPastDateTime(isoDate, startTime, options.nowIso) : false;
    slots.push({
      startTime,
      endTime,
      state: GRID_SLOT_STATE.FREE,
      isPast,
      detail: isPast ? "Horario pasado" : "Disponible",
      conflict: null
    });
  }

  return slots;
}
