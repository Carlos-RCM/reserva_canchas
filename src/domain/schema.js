/**
 * Esquema, constantes del dominio y validación estructural base (Fase 0).
 * Módulo puro: sin acceso a DOM, fetch ni localStorage.
 */

export const SUPPORTED_SCHEMA_VERSION = "1.0.0";

export const RESERVATION_STATUS = Object.freeze({
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  NO_SHOW: "NO_SHOW"
});

export const PAYMENT_STATUS = Object.freeze({
  UNPAID: "UNPAID",
  ADVANCE_PARTIAL: "ADVANCE_PARTIAL",
  PAID: "PAID"
});

export const PAYMENT_METHOD = Object.freeze({
  CASH: "CASH",
  TRANSFER: "TRANSFER",
  QR: "QR",
  OTHER: "OTHER"
});

export const BLOCK_REASON = Object.freeze({
  MAINTENANCE: "MAINTENANCE",
  RAIN: "RAIN",
  HAIL: "HAIL",
  COLD: "COLD",
  OTHER: "OTHER"
});

export const PRICING_TYPE = Object.freeze({
  DAY: "DAY",
  NIGHT: "NIGHT",
  PROMOTIONAL: "PROMOTIONAL"
});

export const GRID_SLOT_STATE = Object.freeze({
  FREE: "FREE",
  RESERVED: "RESERVED",
  BLOCKED: "BLOCKED",
  FIXED: "FIXED"
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Convierte HH:mm en minutos desde medianoche o devuelve null si es inválido.
 */
export function parseTimeToMinutes(value) {
  if (typeof value !== "string") {
    return null;
  }
  const match = TIME_HHMM_RE.exec(value);
  if (!match) {
    return null;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Verifica fecha calendario YYYY-MM-DD real.
 */
export function isValidIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

/**
 * Calcula el día de la semana (0=domingo .. 6=sábado) para YYYY-MM-DD.
 */
export function getWeekdayFromIsoDate(isoDate) {
  if (!isValidIsoDate(isoDate)) {
    return null;
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isNonNegativeInt(value) {
  return Number.isInteger(value) && value >= 0;
}

function validateTimeRange(startTime, endTime, context, errors) {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  if (startMin === null) {
    errors.push(`${context}: startTime inválido ("${startTime}"), esperado HH:mm.`);
  }
  if (endMin === null) {
    errors.push(`${context}: endTime inválido ("${endTime}"), esperado HH:mm.`);
  }
  if (startMin !== null && endMin !== null && startMin >= endMin) {
    errors.push(`${context}: startTime (${startTime}) debe ser anterior a endTime (${endTime}).`);
  }
}

function collectUniqueIds(items, label, errors) {
  const ids = new Set();
  if (!Array.isArray(items)) {
    errors.push(`${label} debe ser un arreglo.`);
    return ids;
  }
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || typeof item !== "object" || !isNonEmptyString(item.id)) {
      errors.push(`${label}[${i}] requiere un id string no vacío.`);
      continue;
    }
    if (ids.has(item.id)) {
      errors.push(`${label} contiene id duplicado: "${item.id}".`);
    } else {
      ids.add(item.id);
    }
  }
  return ids;
}

function validateVenue(venue, errors, warnings) {
  if (!venue || typeof venue !== "object") {
    errors.push("Falta el objeto venue.");
    return;
  }
  for (const field of ["id", "name", "timezone", "currency"]) {
    if (!isNonEmptyString(venue[field])) {
      errors.push(`venue.${field} es obligatorio.`);
    }
  }
  if (venue.timezone !== "America/La_Paz") {
    warnings.push(`venue.timezone="${venue.timezone}" difiere de America/La_Paz.`);
  }
  if (venue.currency !== "BOB") {
    warnings.push(`venue.currency="${venue.currency}" difiere de BOB.`);
  }
  if (
    typeof venue.advancePercentage !== "number" ||
    Number.isNaN(venue.advancePercentage) ||
    venue.advancePercentage < 0 ||
    venue.advancePercentage > 100
  ) {
    errors.push("venue.advancePercentage debe estar entre 0 y 100.");
  }
  if (!Number.isInteger(venue.defaultSlotDuration) || venue.defaultSlotDuration <= 0) {
    errors.push("venue.defaultSlotDuration debe ser un entero positivo en minutos.");
  }
  if (!venue.businessHours || typeof venue.businessHours !== "object") {
    errors.push("venue.businessHours es obligatorio.");
  } else {
    validateTimeRange(venue.businessHours.start, venue.businessHours.end, "venue.businessHours", errors);
  }
}

function validateCourts(courts, sportIds, errors) {
  const courtIds = collectUniqueIds(courts, "courts", errors);
  if (!Array.isArray(courts)) {
    return courtIds;
  }
  for (const court of courts) {
    if (!court || typeof court !== "object") continue;
    const ctx = `courts[${court.id || "?"}]`;
    if (!isNonEmptyString(court.name)) errors.push(`${ctx}: name es obligatorio.`);
    if (typeof court.active !== "boolean") errors.push(`${ctx}: active debe ser booleano.`);
    if (!isNonEmptyString(court.surface)) errors.push(`${ctx}: surface es obligatorio.`);
    if (!Number.isInteger(court.capacity) || court.capacity <= 0) {
      errors.push(`${ctx}: capacity debe ser un entero positivo.`);
    }
    if (!Array.isArray(court.sportIds) || court.sportIds.length === 0) {
      errors.push(`${ctx}: debe habilitar al menos una modalidad en sportIds[].`);
    } else {
      for (const sid of court.sportIds) {
        if (!sportIds.has(sid)) {
          errors.push(`${ctx}: sportId "${sid}" no existe en sports.`);
        }
      }
    }
    if (!court.openingHours || typeof court.openingHours !== "object") {
      errors.push(`${ctx}: openingHours es obligatorio.`);
    } else {
      validateTimeRange(court.openingHours.start, court.openingHours.end, `${ctx}.openingHours`, errors);
    }
  }
  return courtIds;
}

function validateUsageRules(rules, courtIds, sportIds, errors) {
  collectUniqueIds(rules, "usageRules", errors);
  if (!Array.isArray(rules)) return new Set();
  const ruleIds = new Set();
  for (const rule of rules) {
    if (!rule || typeof rule !== "object") continue;
    if (isNonEmptyString(rule.id)) ruleIds.add(rule.id);
    const ctx = `usageRules[${rule.id || "?"}]`;
    if (rule.courtId !== null && rule.courtId !== undefined && !courtIds.has(rule.courtId)) {
      errors.push(`${ctx}: courtId "${rule.courtId}" no existe en courts.`);
    }
    if (rule.sportId !== null && rule.sportId !== undefined && !sportIds.has(rule.sportId)) {
      errors.push(`${ctx}: sportId "${rule.sportId}" no existe en sports.`);
    }
    if (!isNonEmptyString(rule.allowedFootwear)) errors.push(`${ctx}: allowedFootwear es obligatorio.`);
    if (!Number.isInteger(rule.maxCapacity) || rule.maxCapacity <= 0) {
      errors.push(`${ctx}: maxCapacity debe ser entero positivo.`);
    }
    if (!isNonEmptyString(rule.ballType)) errors.push(`${ctx}: ballType es obligatorio.`);
    if (typeof rule.mandatoryAcceptance !== "boolean") {
      errors.push(`${ctx}: mandatoryAcceptance debe ser booleano.`);
    }
  }
  return ruleIds;
}

function validatePricingRules(pricingRules, courtIds, sportIds, errors) {
  collectUniqueIds(pricingRules, "pricingRules", errors);
  if (!Array.isArray(pricingRules)) return;
  const validTypes = new Set(Object.values(PRICING_TYPE));
  for (const rule of pricingRules) {
    if (!rule || typeof rule !== "object") continue;
    const ctx = `pricingRules[${rule.id || "?"}]`;
    if (!courtIds.has(rule.courtId)) {
      errors.push(`${ctx}: courtId "${rule.courtId}" no existe en courts.`);
    }
    if (rule.sportId !== null && rule.sportId !== undefined && !sportIds.has(rule.sportId)) {
      errors.push(`${ctx}: sportId "${rule.sportId}" no existe en sports.`);
    }
    if (!validTypes.has(rule.type)) {
      errors.push(`${ctx}: type inválido "${rule.type}".`);
    }
    validateTimeRange(rule.startTime, rule.endTime, ctx, errors);
    if (!isNonNegativeInt(rule.priceMinor)) {
      errors.push(`${ctx}: priceMinor debe ser entero no negativo (centavos).`);
    }
    if (!isValidIsoDate(rule.validFrom) || !isValidIsoDate(rule.validUntil)) {
      errors.push(`${ctx}: validFrom y validUntil deben tener formato YYYY-MM-DD.`);
    } else if (rule.validFrom > rule.validUntil) {
      errors.push(`${ctx}: validFrom no puede ser posterior a validUntil.`);
    }
    if (typeof rule.active !== "boolean") {
      errors.push(`${ctx}: active debe ser booleano.`);
    }
  }
}

function validateReservations(reservations, courtIds, sportIds, ruleIds, errors) {
  const reservationIds = collectUniqueIds(reservations, "reservations", errors);
  if (!Array.isArray(reservations)) return reservationIds;
  const validResStatuses = new Set(Object.values(RESERVATION_STATUS));
  const validPayStatuses = new Set(Object.values(PAYMENT_STATUS));

  for (const res of reservations) {
    if (!res || typeof res !== "object") continue;
    const ctx = `reservations[${res.id || "?"}]`;
    if (!courtIds.has(res.courtId)) errors.push(`${ctx}: courtId "${res.courtId}" inválido.`);
    if (!sportIds.has(res.sportId)) errors.push(`${ctx}: sportId "${res.sportId}" inválido.`);
    if (!isValidIsoDate(res.date)) errors.push(`${ctx}: date "${res.date}" inválida.`);
    validateTimeRange(res.startTime, res.endTime, ctx, errors);
    if (!res.customer || !isNonEmptyString(res.customer.name) || !isNonEmptyString(res.customer.phone)) {
      errors.push(`${ctx}: customer.name y customer.phone son obligatorios.`);
    }
    if (!validResStatuses.has(res.status)) errors.push(`${ctx}: status "${res.status}" inválido.`);
    if (!validPayStatuses.has(res.paymentStatus)) {
      errors.push(`${ctx}: paymentStatus "${res.paymentStatus}" inválido.`);
    }
    for (const moneyField of ["totalMinor", "advanceRequiredMinor", "paidMinor"]) {
      if (!isNonNegativeInt(res[moneyField])) {
        errors.push(`${ctx}: ${moneyField} debe ser entero no negativo.`);
      }
    }
    if (isNonNegativeInt(res.paidMinor) && isNonNegativeInt(res.totalMinor) && res.paidMinor > res.totalMinor) {
      errors.push(`${ctx}: paidMinor no puede superar totalMinor.`);
    }
    if (!Array.isArray(res.acceptedRuleIds)) {
      errors.push(`${ctx}: acceptedRuleIds debe ser un arreglo.`);
    } else {
      for (const rid of res.acceptedRuleIds) {
        if (!ruleIds.has(rid)) {
          errors.push(`${ctx}: acceptedRuleId "${rid}" no existe en usageRules.`);
        }
      }
    }
  }
  return reservationIds;
}

function validateRecurringAndBlocks(data, courtIds, sportIds, errors) {
  collectUniqueIds(data.recurringBookings, "recurringBookings", errors);
  if (Array.isArray(data.recurringBookings)) {
    for (const item of data.recurringBookings) {
      if (!item || typeof item !== "object") continue;
      const ctx = `recurringBookings[${item.id || "?"}]`;
      if (!courtIds.has(item.courtId)) errors.push(`${ctx}: courtId "${item.courtId}" inválido.`);
      if (!sportIds.has(item.sportId)) errors.push(`${ctx}: sportId "${item.sportId}" inválido.`);
      if (!Number.isInteger(item.weekday) || item.weekday < 0 || item.weekday > 6) {
        errors.push(`${ctx}: weekday debe estar entre 0 (domingo) y 6 (sábado).`);
      }
      validateTimeRange(item.startTime, item.endTime, ctx, errors);
      if (!isValidIsoDate(item.validFrom) || !isValidIsoDate(item.validUntil) || item.validFrom > item.validUntil) {
        errors.push(`${ctx}: vigencia validFrom/validUntil inválida.`);
      } else {
        for (const exDate of item.exceptions || []) {
          if (!isValidIsoDate(exDate)) {
            errors.push(`${ctx}: excepción "${exDate}" inválida (esperado YYYY-MM-DD).`);
          } else if (exDate < item.validFrom || exDate > item.validUntil) {
            errors.push(`${ctx}: excepción "${exDate}" fuera de la vigencia del turno fijo.`);
          } else if (getWeekdayFromIsoDate(exDate) !== item.weekday) {
            errors.push(`${ctx}: excepción "${exDate}" no corresponde al día de semana del turno fijo.`);
          }
        }
      }
      if (!Array.isArray(item.exceptions)) {
        errors.push(`${ctx}: exceptions debe ser un arreglo.`);
      } else {
        const uniqueExceptions = new Set();
        for (const exDate of item.exceptions) {
          if (uniqueExceptions.has(exDate)) {
            errors.push(`${ctx}: contiene excepción duplicada "${exDate}".`);
          }
          uniqueExceptions.add(exDate);
        }
      }
      if (typeof item.active !== "boolean") {
        errors.push(`${ctx}: active debe ser booleano.`);
      }
      if (!item.customer || !isNonEmptyString(item.customer.name) || !isNonEmptyString(item.customer.phone)) {
        errors.push(`${ctx}: customer.name y customer.phone son obligatorios.`);
      }
    }
  }

  collectUniqueIds(data.blocks, "blocks", errors);
  const validReasons = new Set(Object.values(BLOCK_REASON));
  if (Array.isArray(data.blocks)) {
    for (const block of data.blocks) {
      if (!block || typeof block !== "object") continue;
      const ctx = `blocks[${block.id || "?"}]`;
      if (!courtIds.has(block.courtId)) errors.push(`${ctx}: courtId "${block.courtId}" inválido.`);
      if (!isValidIsoDate(block.date)) errors.push(`${ctx}: date "${block.date}" inválida.`);
      validateTimeRange(block.startTime, block.endTime, ctx, errors);
      if (!validReasons.has(block.reason)) errors.push(`${ctx}: reason "${block.reason}" inválido.`);
    }
  }
}

function validatePayments(payments, reservationIds, errors) {
  collectUniqueIds(payments, "payments", errors);
  if (!Array.isArray(payments)) return;
  const validMethods = new Set(Object.values(PAYMENT_METHOD));
  for (const payment of payments) {
    if (!payment || typeof payment !== "object") continue;
    const ctx = `payments[${payment.id || "?"}]`;
    if (!reservationIds.has(payment.reservationId)) {
      errors.push(`${ctx}: reservationId "${payment.reservationId}" no existe en reservations.`);
    }
    if (!isNonNegativeInt(payment.amountMinor) || payment.amountMinor === 0) {
      errors.push(`${ctx}: amountMinor debe ser entero positivo.`);
    }
    if (!validMethods.has(payment.method)) {
      errors.push(`${ctx}: method "${payment.method}" inválido.`);
    }
  }
}

/**
 * Valida la integridad estructural y referencial de un snapshot del catálogo.
 */
export function validateCatalogSnapshot(data) {
  const errors = [];
  const warnings = [];

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { valid: false, errors: ["El catálogo raíz debe ser un objeto JSON."], warnings };
  }

  if (data.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    errors.push(
      `schemaVersion "${data.schemaVersion}" no soportada (esperada "${SUPPORTED_SCHEMA_VERSION}").`
    );
  }

  validateVenue(data.venue, errors, warnings);

  const sportIds = collectUniqueIds(data.sports, "sports", errors);
  if (Array.isArray(data.sports)) {
    for (const sport of data.sports) {
      if (sport && typeof sport === "object" && !isNonEmptyString(sport.name)) {
        errors.push(`sports[${sport.id || "?"}]: name es obligatorio.`);
      }
    }
  }

  const courtIds = validateCourts(data.courts, sportIds, errors);
  const ruleIds = validateUsageRules(data.usageRules, courtIds, sportIds, errors);
  validatePricingRules(data.pricingRules, courtIds, sportIds, errors);
  const reservationIds = validateReservations(data.reservations, courtIds, sportIds, ruleIds, errors);
  validateRecurringAndBlocks(data, courtIds, sportIds, errors);
  validatePayments(data.payments, reservationIds, errors);

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
