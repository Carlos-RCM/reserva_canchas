/**
 * Reglas puras para administración de canchas polifuncionales, tarifas, normas y bloqueos.
 */

import { doesRecurringApplyOnDate, intervalsOverlap } from "./availability.js";
import {
  BLOCK_REASON,
  PRICING_TYPE,
  RESERVATION_STATUS,
  isValidIsoDate,
  parseTimeToMinutes
} from "./schema.js";

function validateHourPair(startTime, endTime, label, errors) {
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  if (s === null || e === null || s >= e) {
    errors.push(`${label}: horario inválido (${startTime}–${endTime}).`);
  }
}

export function upsertCourt(catalog, input) {
  const errors = [];
  const name = String(input.name || "").trim();
  const surface = String(input.surface || "").trim();
  const sportIds = Array.isArray(input.sportIds) ? input.sportIds : [];
  const validSportIds = new Set((catalog.sports || []).map((s) => s.id));

  if (!name) errors.push("El nombre de la cancha es obligatorio.");
  if (!surface) errors.push("La superficie es obligatoria.");
  if (!Number.isInteger(input.capacity) || input.capacity <= 0) {
    errors.push("La capacidad debe ser un entero positivo.");
  }
  if (sportIds.length === 0) {
    errors.push("La cancha debe habilitar al menos una modalidad deportiva.");
  } else {
    for (const sid of sportIds) {
      if (!validSportIds.has(sid)) errors.push(`Modalidad desconocida: ${sid}.`);
    }
  }
  validateHourPair(input.openingStart, input.openingEnd, "Horario de apertura", errors);

  if (errors.length > 0) {
    return { ok: false, errors, catalog };
  }

  const id = input.id || `cancha-${Date.now()}`;
  const courtRecord = {
    id,
    name,
    active: input.active !== false,
    surface,
    description: String(input.description || "").trim(),
    capacity: input.capacity,
    sportIds,
    openingHours: {
      start: input.openingStart,
      end: input.openingEnd
    }
  };

  const exists = (catalog.courts || []).some((c) => c.id === id);
  const nextCourts = exists
    ? catalog.courts.map((c) => (c.id === id ? courtRecord : c))
    : [...(catalog.courts || []), courtRecord];

  return { ok: true, errors: [], court: courtRecord, catalog: { ...catalog, courts: nextCourts } };
}

export function setCourtActive(catalog, courtId, active) {
  const exists = (catalog.courts || []).some((c) => c.id === courtId);
  if (!exists) {
    return { ok: false, errors: ["Cancha no encontrada."], catalog };
  }
  return {
    ok: true,
    errors: [],
    catalog: {
      ...catalog,
      courts: catalog.courts.map((c) => (c.id === courtId ? { ...c, active: Boolean(active) } : c))
    }
  };
}

export function updateVenueConfig(
  catalog,
  {
    advancePercentage,
    promotionPriority,
    weatherReschedulePolicy,
    requireAdvanceToConfirm,
    holdMinutes,
    maxPendingPerPhone
  }
) {
  const errors = [];
  if (
    typeof advancePercentage !== "number" ||
    Number.isNaN(advancePercentage) ||
    advancePercentage < 0 ||
    advancePercentage > 100
  ) {
    errors.push("El porcentaje de anticipo debe estar entre 0 y 100.");
  }
  if (
    promotionPriority &&
    !["PROMOTIONAL_FIRST", "HIGHEST_SPECIFICITY"].includes(promotionPriority)
  ) {
    errors.push("Prioridad promocional no reconocida.");
  }
  if (
    weatherReschedulePolicy &&
    !["KEEP_ORIGINAL_PRICE", "RECALCULATE_RATE"].includes(weatherReschedulePolicy)
  ) {
    errors.push("Política de reprogramación por clima no reconocida.");
  }
  if (
    holdMinutes !== undefined &&
    (!Number.isInteger(holdMinutes) || holdMinutes < 0 || holdMinutes > 1440)
  ) {
    errors.push("El tiempo de retención debe ser un entero entre 0 y 1440 minutos.");
  }
  if (
    maxPendingPerPhone !== undefined &&
    (!Number.isInteger(maxPendingPerPhone) || maxPendingPerPhone < 0 || maxPendingPerPhone > 20)
  ) {
    errors.push("El límite de solicitudes pendientes por teléfono debe estar entre 0 y 20.");
  }
  if (errors.length > 0) return { ok: false, errors, catalog };

  return {
    ok: true,
    errors: [],
    catalog: {
      ...catalog,
      venue: {
        ...catalog.venue,
        advancePercentage,
        promotionPriority: promotionPriority || catalog.venue.promotionPriority,
        weatherReschedulePolicy:
          weatherReschedulePolicy || catalog.venue.weatherReschedulePolicy || "RECALCULATE_RATE",
        requireAdvanceToConfirm:
          typeof requireAdvanceToConfirm === "boolean"
            ? requireAdvanceToConfirm
            : catalog.venue.requireAdvanceToConfirm ?? true,
        holdMinutes:
          holdMinutes !== undefined ? holdMinutes : catalog.venue.holdMinutes ?? 30,
        maxPendingPerPhone:
          maxPendingPerPhone !== undefined
            ? maxPendingPerPhone
            : catalog.venue.maxPendingPerPhone ?? 2
      }
    }
  };
}

export function upsertPricingRule(catalog, input) {
  const errors = [];
  if (!(catalog.courts || []).some((c) => c.id === input.courtId)) {
    errors.push("Debe seleccionar una cancha válida.");
  }
  if (!Object.values(PRICING_TYPE).includes(input.type)) {
    errors.push("Tipo de tarifa inválido.");
  }
  validateHourPair(input.startTime, input.endTime, "Franja tarifaria", errors);
  if (!Number.isInteger(input.priceMinor) || input.priceMinor < 0) {
    errors.push("El monto debe ser entero no negativo en centavos.");
  }
  if (!isValidIsoDate(input.validFrom) || !isValidIsoDate(input.validUntil) || input.validFrom > input.validUntil) {
    errors.push("Vigencia validFrom/validUntil inválida.");
  }
  if (errors.length > 0) return { ok: false, errors, catalog };

  const id = input.id || `tarifa-${Date.now()}`;
  const record = {
    id,
    courtId: input.courtId,
    sportId: input.sportId || null,
    type: input.type,
    label: String(input.label || "").trim() || input.type,
    startTime: input.startTime,
    endTime: input.endTime,
    priceMinor: input.priceMinor,
    validFrom: input.validFrom,
    validUntil: input.validUntil,
    active: input.active !== false
  };

  const exists = (catalog.pricingRules || []).some((p) => p.id === id);
  const nextPricing = exists
    ? catalog.pricingRules.map((p) => (p.id === id ? record : p))
    : [...(catalog.pricingRules || []), record];

  return { ok: true, errors: [], catalog: { ...catalog, pricingRules: nextPricing } };
}

export function upsertUsageRule(catalog, input) {
  const errors = [];
  const allowedFootwear = String(input.allowedFootwear || "").trim();
  const ballType = String(input.ballType || "").trim();
  if (!allowedFootwear) errors.push("El calzado permitido es obligatorio.");
  if (!ballType) errors.push("El tipo de balón es obligatorio.");
  if (!Number.isInteger(input.maxCapacity) || input.maxCapacity <= 0) {
    errors.push("El aforo máximo debe ser un entero positivo.");
  }
  if (errors.length > 0) return { ok: false, errors, catalog };

  const id = input.id || `regla-${Date.now()}`;
  const record = {
    id,
    version: String(input.version || "1.0"),
    courtId: input.courtId || null,
    sportId: input.sportId || null,
    surface: String(input.surface || "").trim() || null,
    allowedFootwear,
    maxCapacity: input.maxCapacity,
    ballType,
    notes: String(input.notes || "").trim(),
    mandatoryAcceptance: input.mandatoryAcceptance !== false
  };

  const exists = (catalog.usageRules || []).some((r) => r.id === id);
  const nextRules = exists
    ? catalog.usageRules.map((r) => (r.id === id ? record : r))
    : [...(catalog.usageRules || []), record];

  return { ok: true, errors: [], catalog: { ...catalog, usageRules: nextRules } };
}

/**
 * Identifica reservas activas y turnos fijos afectados por un bloqueo en cancha/fecha/franja.
 */
export function findImpactedByBlock(catalog, { courtId, date, startTime, endTime }) {
  const bStart = parseTimeToMinutes(startTime);
  const bEnd = parseTimeToMinutes(endTime);
  if (bStart === null || bEnd === null || bStart >= bEnd || !isValidIsoDate(date)) {
    return { reservations: [], recurringBookings: [] };
  }

  const reservations = (catalog.reservations || []).filter((res) => {
    if (res.courtId !== courtId || res.date !== date) return false;
    if (res.status === RESERVATION_STATUS.CANCELLED || res.status === RESERVATION_STATUS.COMPLETED) {
      return false;
    }
    const rStart = parseTimeToMinutes(res.startTime);
    const rEnd = parseTimeToMinutes(res.endTime);
    return rStart !== null && rEnd !== null && intervalsOverlap(bStart, bEnd, rStart, rEnd);
  });

  const recurringBookings = (catalog.recurringBookings || []).filter((rec) => {
    if (rec.courtId !== courtId || !doesRecurringApplyOnDate(rec, date)) return false;
    const fStart = parseTimeToMinutes(rec.startTime);
    const fEnd = parseTimeToMinutes(rec.endTime);
    return fStart !== null && fEnd !== null && intervalsOverlap(bStart, bEnd, fStart, fEnd);
  });

  return { reservations, recurringBookings };
}

export function createBlock(catalog, input, nowIso) {
  const errors = [];
  if (!(catalog.courts || []).some((c) => c.id === input.courtId)) {
    errors.push("Cancha inválida para el bloqueo.");
  }
  if (!isValidIsoDate(input.date)) errors.push("Fecha de bloqueo inválida.");
  validateHourPair(input.startTime, input.endTime, "Horario de bloqueo", errors);
  if (!Object.values(BLOCK_REASON).includes(input.reason)) {
    errors.push("Motivo de bloqueo inválido.");
  }
  if (errors.length > 0) return { ok: false, errors, catalog };

  const block = {
    id: input.id || `bloq-${Date.now()}`,
    courtId: input.courtId,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    reason: input.reason,
    description: String(input.description || "").trim(),
    createdAt: nowIso
  };

  return {
    ok: true,
    errors: [],
    block,
    catalog: { ...catalog, blocks: [...(catalog.blocks || []), block] }
  };
}

export function removeBlock(catalog, blockId) {
  const nextBlocks = (catalog.blocks || []).filter((b) => b.id !== blockId);
  if (nextBlocks.length === (catalog.blocks || []).length) {
    return { ok: false, errors: ["Bloqueo no encontrado."], catalog };
  }
  return { ok: true, errors: [], catalog: { ...catalog, blocks: nextBlocks } };
}
