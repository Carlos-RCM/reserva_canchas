/**
 * Reglas puras de normas de uso, tarifas (diurna/nocturna/promocional) y cálculo de anticipo.
 */

import { PRICING_TYPE, isValidIsoDate, parseTimeToMinutes } from "./schema.js";

export const PROMOTION_PRIORITY_MODES = Object.freeze({
  PROMOTIONAL_FIRST: "PROMOTIONAL_FIRST",
  HIGHEST_SPECIFICITY: "HIGHEST_SPECIFICITY"
});

/**
 * Obtiene normas aplicables para una cancha y modalidad ordenadas de más específica a general.
 */
export function getApplicableUsageRules(catalog, { courtId, sportId }) {
  const court = (catalog.courts || []).find((c) => c.id === courtId);
  if (!court) return [];

  const matching = (catalog.usageRules || []).filter((rule) => {
    if (rule.courtId !== null && rule.courtId !== undefined && rule.courtId !== courtId) {
      return false;
    }
    if (rule.sportId !== null && rule.sportId !== undefined && rule.sportId !== sportId) {
      return false;
    }
    if (rule.surface && rule.surface !== court.surface) {
      return false;
    }
    return true;
  });

  return matching.sort((a, b) => {
    const score = (r) =>
      (r.courtId ? 4 : 0) + (r.sportId ? 2 : 0) + (r.surface ? 1 : 0);
    return score(b) - score(a);
  });
}

function selectRuleForPoint(candidates, pointMinutes, priorityMode) {
  const covering = candidates.filter((rule) => {
    const rStart = parseTimeToMinutes(rule.startTime);
    const rEnd = parseTimeToMinutes(rule.endTime);
    return rStart !== null && rEnd !== null && pointMinutes >= rStart && pointMinutes < rEnd;
  });

  if (covering.length === 0) return null;

  const sorted = [...covering].sort((a, b) => {
    const promoA = a.type === PRICING_TYPE.PROMOTIONAL ? 1 : 0;
    const promoB = b.type === PRICING_TYPE.PROMOTIONAL ? 1 : 0;
    const specA = a.sportId ? 1 : 0;
    const specB = b.sportId ? 1 : 0;

    if (priorityMode === PROMOTION_PRIORITY_MODES.HIGHEST_SPECIFICITY) {
      if (specB !== specA) return specB - specA;
      if (promoB !== promoA) return promoB - promoA;
    } else {
      if (promoB !== promoA) return promoB - promoA;
      if (specB !== specA) return specB - specA;
    }
    return a.priceMinor - b.priceMinor;
  });

  return sorted[0];
}

/**
 * Calcula tarifa por cancha, modalidad, fecha y rango [startTime, endTime).
 * Cada regla define priceMinor por bloque base (venue.defaultSlotDuration, por defecto 60 min).
 */
export function resolvePricingForInterval(
  catalog,
  { courtId, sportId, date, startTime, endTime }
) {
  const reqStart = parseTimeToMinutes(startTime);
  const reqEnd = parseTimeToMinutes(endTime);
  if (reqStart === null || reqEnd === null || reqStart >= reqEnd || !isValidIsoDate(date)) {
    return { ok: false, totalMinor: 0, breakdown: [], error: "Rango o fecha inválidos para tarifa." };
  }

  const slotMinutes = catalog.venue?.defaultSlotDuration || 60;
  const priorityMode =
    catalog.venue?.promotionPriority || PROMOTION_PRIORITY_MODES.PROMOTIONAL_FIRST;

  const candidates = (catalog.pricingRules || []).filter(
    (rule) =>
      rule.active &&
      rule.courtId === courtId &&
      (rule.sportId === null || rule.sportId === undefined || rule.sportId === sportId) &&
      date >= rule.validFrom &&
      date <= rule.validUntil
  );

  const boundaries = new Set([reqStart, reqEnd]);
  for (const rule of candidates) {
    const rStart = parseTimeToMinutes(rule.startTime);
    const rEnd = parseTimeToMinutes(rule.endTime);
    if (rStart !== null && rStart > reqStart && rStart < reqEnd) boundaries.add(rStart);
    if (rEnd !== null && rEnd > reqStart && rEnd < reqEnd) boundaries.add(rEnd);
  }

  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);
  const breakdown = [];
  let totalMinor = 0;

  for (let i = 0; i < sortedPoints.length - 1; i += 1) {
    const segStart = sortedPoints[i];
    const segEnd = sortedPoints[i + 1];
    const rule = selectRuleForPoint(candidates, segStart, priorityMode);

    if (!rule) {
      return {
        ok: false,
        totalMinor: 0,
        breakdown: [],
        error: "No existe tarifa activa configurada para toda la franja horaria solicitada."
      };
    }

    const durationMinutes = segEnd - segStart;
    const segmentMinor = Math.round((rule.priceMinor * durationMinutes) / slotMinutes);
    totalMinor += segmentMinor;
    breakdown.push({
      ruleId: rule.id,
      label: rule.label || rule.type,
      type: rule.type,
      durationMinutes,
      unitPriceMinor: rule.priceMinor,
      subtotalMinor: segmentMinor
    });
  }

  return { ok: true, totalMinor, breakdown, error: null };
}

/**
 * Calcula anticipo requerido en centavos usando redondeo estándar al entero más cercano.
 */
export function calculateAdvanceRequiredMinor(totalMinor, advancePercentage) {
  if (!Number.isInteger(totalMinor) || totalMinor < 0) return 0;
  if (typeof advancePercentage !== "number" || Number.isNaN(advancePercentage)) return 0;
  const clamped = Math.max(0, Math.min(100, advancePercentage));
  return Math.round((totalMinor * clamped) / 100);
}
