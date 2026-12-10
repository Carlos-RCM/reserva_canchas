/**
 * Motor puro de turnos fijos semanales, excepciones y proyección semanal (Fase 2).
 * Sin dependencias de DOM ni localStorage.
 */

import { buildAvailabilityGrid, findSlotConflicts, intervalsOverlap } from "./availability.js";
import {
  RESERVATION_STATUS,
  getWeekdayFromIsoDate,
  isValidIsoDate,
  parseTimeToMinutes
} from "./schema.js";

/**
 * Suma o resta días calendario sobre YYYY-MM-DD usando UTC para evitar saltos por horario.
 */
export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Expande las fechas de ocurrencia de un turno fijo dentro de [rangeFrom, rangeTo].
 */
export function expandRecurringOccurrences(recurring, rangeFrom = null, rangeTo = null) {
  if (!recurring || !isValidIsoDate(recurring.validFrom) || !isValidIsoDate(recurring.validUntil)) {
    return [];
  }
  const start = rangeFrom && rangeFrom > recurring.validFrom ? rangeFrom : recurring.validFrom;
  const end = rangeTo && rangeTo < recurring.validUntil ? rangeTo : recurring.validUntil;
  if (start > end) return [];

  const exceptionSet = new Set(recurring.exceptions || []);
  const startWeekday = getWeekdayFromIsoDate(start);
  const offset = (recurring.weekday - startWeekday + 7) % 7;
  let cursor = addDaysIso(start, offset);

  const occurrences = [];
  while (cursor && cursor <= end) {
    occurrences.push({
      date: cursor,
      isException: exceptionSet.has(cursor)
    });
    cursor = addDaysIso(cursor, 7);
  }
  return occurrences;
}

/**
 * Detecta conflictos de un turno fijo candidato contra otros turnos fijos, reservas y bloqueos.
 */
export function findRecurringConflicts(catalog, candidate, excludeRecurringId = null) {
  const recurringConflicts = [];
  const dateConflicts = [];
  const candStart = parseTimeToMinutes(candidate.startTime);
  const candEnd = parseTimeToMinutes(candidate.endTime);

  if (candStart === null || candEnd === null || candStart >= candEnd) {
    return { recurringConflicts, dateConflicts };
  }

  for (const other of catalog.recurringBookings || []) {
    if (other.id === excludeRecurringId || !other.active) continue;
    if (other.courtId !== candidate.courtId || other.weekday !== candidate.weekday) continue;
    if (candidate.validUntil < other.validFrom || other.validUntil < candidate.validFrom) continue;

    const oStart = parseTimeToMinutes(other.startTime);
    const oEnd = parseTimeToMinutes(other.endTime);
    if (oStart !== null && oEnd !== null && intervalsOverlap(candStart, candEnd, oStart, oEnd)) {
      recurringConflicts.push({
        id: other.id,
        label: `${other.customer?.name || "Turno fijo"} (${other.startTime}–${other.endTime})`
      });
    }
  }

  const occurrences = expandRecurringOccurrences(candidate);
  for (const occ of occurrences) {
    if (occ.isException) continue;
    const conflicts = findSlotConflicts(catalog, {
      courtId: candidate.courtId,
      date: occ.date,
      startTime: candidate.startTime,
      endTime: candidate.endTime
    }).filter((c) => c.kind !== "RECURRING");

    for (const c of conflicts) {
      dateConflicts.push({
        date: occ.date,
        kind: c.kind,
        id: c.id,
        label: c.label
      });
    }
  }

  return { recurringConflicts, dateConflicts };
}

/**
 * Crea un turno fijo semanal validando cancha, modalidad, horario y conflictos en la vigencia.
 */
export function createRecurringBooking(catalog, input) {
  const errors = [];
  const court = (catalog.courts || []).find((c) => c.id === input.courtId);
  const customerName = String(input.customerName || "").trim();
  const customerPhone = String(input.customerPhone || "").trim();

  if (!court) {
    errors.push("La cancha seleccionada no existe.");
  } else {
    if (!court.active) errors.push(`La cancha "${court.name}" está desactivada.`);
    if (!(court.sportIds || []).includes(input.sportId)) {
      errors.push(`La modalidad "${input.sportId}" no está habilitada en "${court.name}".`);
    }
  }

  const weekday = Number(input.weekday);
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    errors.push("El día de la semana debe estar entre 0 (domingo) y 6 (sábado).");
  }

  const startMin = parseTimeToMinutes(input.startTime);
  const endMin = parseTimeToMinutes(input.endTime);
  if (startMin === null || endMin === null || startMin >= endMin) {
    errors.push("Horario inválido: inicio debe ser menor que fin.");
  } else if (court?.openingHours) {
    const openMin = parseTimeToMinutes(court.openingHours.start);
    const closeMin = parseTimeToMinutes(court.openingHours.end);
    if (openMin !== null && closeMin !== null && (startMin < openMin || endMin > closeMin)) {
      errors.push(
        `El turno (${input.startTime}–${input.endTime}) excede el horario operativo (${court.openingHours.start}–${court.openingHours.end}).`
      );
    }
  }

  if (!isValidIsoDate(input.validFrom) || !isValidIsoDate(input.validUntil) || input.validFrom > input.validUntil) {
    errors.push("La vigencia (desde/hasta) es inválida.");
  }
  if (!customerName) errors.push("El nombre del cliente es obligatorio.");
  if (!customerPhone) errors.push("El teléfono de contacto es obligatorio.");

  if (errors.length > 0) {
    return { ok: false, errors, recurring: null, catalog };
  }

  const candidate = {
    id: input.id || `fijo-${Date.now()}`,
    courtId: input.courtId,
    sportId: input.sportId,
    weekday,
    startTime: input.startTime,
    endTime: input.endTime,
    validFrom: input.validFrom,
    validUntil: input.validUntil,
    customer: {
      name: customerName,
      phone: customerPhone
    },
    active: true,
    exceptions: Array.isArray(input.exceptions) ? [...new Set(input.exceptions)].sort() : []
  };

  const { recurringConflicts, dateConflicts } = findRecurringConflicts(catalog, candidate);

  for (const rc of recurringConflicts) {
    errors.push(`Se solapa con el turno fijo existente ${rc.label}.`);
  }

  if (dateConflicts.length > 0) {
    if (input.skipConflictingDates) {
      const merged = new Set(candidate.exceptions);
      for (const dc of dateConflicts) merged.add(dc.date);
      candidate.exceptions = Array.from(merged).sort();
    } else {
      const sample = dateConflicts
        .slice(0, 3)
        .map((dc) => `${dc.date} (${dc.label})`)
        .join(", ");
      errors.push(
        `Hay ${dateConflicts.length} fecha(s) ocupada(s) en la vigencia: ${sample}. Puedes marcar "Omitir fechas ocupadas como excepciones".`
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, recurring: null, catalog };
  }

  return {
    ok: true,
    errors: [],
    recurring: candidate,
    catalog: {
      ...catalog,
      recurringBookings: [...(catalog.recurringBookings || []), candidate]
    }
  };
}

/**
 * Pausa o reactiva un turno fijo semanal.
 */
export function toggleRecurringActive(catalog, recurringId, active) {
  const existing = (catalog.recurringBookings || []).find((r) => r.id === recurringId);
  if (!existing) {
    return { ok: false, errors: ["Turno fijo no encontrado."], catalog };
  }

  if (active) {
    const { recurringConflicts, dateConflicts } = findRecurringConflicts(
      catalog,
      { ...existing, active: true },
      recurringId
    );
    const errors = [];
    for (const rc of recurringConflicts) {
      errors.push(`No se puede reactivar: solapa con ${rc.label}.`);
    }
    for (const dc of dateConflicts.slice(0, 3)) {
      errors.push(`Conflicto en fecha ${dc.date} (${dc.label}). Agrega excepción antes de reactivar.`);
    }
    if (errors.length > 0) {
      return { ok: false, errors, catalog };
    }
  }

  return {
    ok: true,
    errors: [],
    catalog: {
      ...catalog,
      recurringBookings: catalog.recurringBookings.map((r) =>
        r.id === recurringId ? { ...r, active: Boolean(active) } : r
      )
    }
  };
}

/**
 * Registra una excepción en un turno fijo para liberar una fecha puntual.
 */
export function addRecurringException(catalog, recurringId, isoDate) {
  const existing = (catalog.recurringBookings || []).find((r) => r.id === recurringId);
  if (!existing) {
    return { ok: false, errors: ["Turno fijo no encontrado."], catalog };
  }
  if (!isValidIsoDate(isoDate)) {
    return { ok: false, errors: ["La fecha de excepción debe tener formato YYYY-MM-DD."], catalog };
  }
  if (isoDate < existing.validFrom || isoDate > existing.validUntil) {
    return { ok: false, errors: ["La fecha está fuera de la vigencia del turno fijo."], catalog };
  }
  if (getWeekdayFromIsoDate(isoDate) !== existing.weekday) {
    return { ok: false, errors: ["La fecha indicada no corresponde al día de la semana del turno fijo."], catalog };
  }
  if ((existing.exceptions || []).includes(isoDate)) {
    return { ok: false, errors: [`La fecha ${isoDate} ya estaba registrada como excepción.`], catalog };
  }

  return {
    ok: true,
    errors: [],
    catalog: {
      ...catalog,
      recurringBookings: catalog.recurringBookings.map((r) =>
        r.id === recurringId
          ? { ...r, exceptions: [...(r.exceptions || []), isoDate].sort() }
          : r
      )
    }
  };
}

/**
 * Quita una excepción revalidando que esa fecha siga libre de reservas o bloqueos.
 */
export function removeRecurringException(catalog, recurringId, isoDate) {
  const existing = (catalog.recurringBookings || []).find((r) => r.id === recurringId);
  if (!existing) {
    return { ok: false, errors: ["Turno fijo no encontrado."], catalog };
  }
  if (!(existing.exceptions || []).includes(isoDate)) {
    return { ok: false, errors: ["La fecha indicada no es una excepción del turno."], catalog };
  }

  if (existing.active) {
    const conflicts = findSlotConflicts(catalog, {
      courtId: existing.courtId,
      date: isoDate,
      startTime: existing.startTime,
      endTime: existing.endTime
    }).filter((c) => c.id !== recurringId);

    const activeResConflicts = conflicts.filter(
      (c) => c.kind !== "RESERVATION" || c.status !== RESERVATION_STATUS.CANCELLED
    );
    if (activeResConflicts.length > 0) {
      return {
        ok: false,
        errors: [
          `No se puede quitar la excepción ${isoDate}: la franja ya está ocupada (${activeResConflicts[0].label}).`
        ],
        catalog
      };
    }
  }

  return {
    ok: true,
    errors: [],
    catalog: {
      ...catalog,
      recurringBookings: catalog.recurringBookings.map((r) =>
        r.id === recurringId
          ? { ...r, exceptions: (r.exceptions || []).filter((d) => d !== isoDate) }
          : r
      )
    }
  };
}

/**
 * Construye proyección de disponibilidad de 7 días para una cancha desde startIsoDate.
 */
export function buildWeeklyAvailability(catalog, court, startIsoDate, daysCount = 7, options = {}) {
  if (!court || !isValidIsoDate(startIsoDate)) return [];
  const days = [];
  for (let i = 0; i < daysCount; i += 1) {
    const date = addDaysIso(startIsoDate, i);
    days.push({
      date,
      weekday: getWeekdayFromIsoDate(date),
      slots: buildAvailabilityGrid(catalog, court, date, options)
    });
  }
  return days;
}
