/**
 * Reglas puras para creación, cambio de estado y filtrado de reservas puntuales.
 */

import { checkAvailability } from "./availability.js";
import { derivePaymentStatus } from "./payment.js";
import { calculateAdvanceRequiredMinor, getApplicableUsageRules, resolvePricingForInterval } from "./pricing.js";
import { PAYMENT_STATUS, RESERVATION_STATUS } from "./schema.js";

function computeHoldExpiresAt(nowIso, holdMinutes) {
  if (!Number.isInteger(holdMinutes) || holdMinutes <= 0 || typeof nowIso !== "string") {
    return null;
  }
  const ms = Date.parse(nowIso);
  if (Number.isNaN(ms)) return null;
  const targetUtcMs = ms + holdMinutes * 60 * 1000 - 4 * 60 * 60 * 1000;
  const dt = new Date(targetUtcMs);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  const hh = String(dt.getUTCHours()).padStart(2, "0");
  const mi = String(dt.getUTCMinutes()).padStart(2, "0");
  const ss = String(dt.getUTCSeconds()).padStart(2, "0");
  return `${yy}-${mm}-${dd}T${hh}:${mi}:${ss}-04:00`;
}

function normalizePhone(phone) {
  return String(phone || "").replace(/\s+/g, "");
}

/**
 * Crea una reserva puntual revalidando disponibilidad, normas obligatorias, límite pendiente y tarifas.
 */
export function createPunctualReservation(catalog, input, nowIso) {
  const errors = [];
  const customerName = String(input.customerName || "").trim();
  const customerPhone = String(input.customerPhone || "").trim();

  if (!customerName) errors.push("El nombre o referencia del cliente es obligatorio.");
  if (!customerPhone) errors.push("El teléfono de contacto es obligatorio.");

  const maxPendingPerPhone = catalog.venue?.maxPendingPerPhone ?? 0;
  if (maxPendingPerPhone > 0 && customerPhone) {
    const normPhone = normalizePhone(customerPhone);
    const activePendingCount = (catalog.reservations || []).filter(
      (r) =>
        r.status === RESERVATION_STATUS.PENDING &&
        r.paidMinor < r.advanceRequiredMinor &&
        normalizePhone(r.customer?.phone) === normPhone
    ).length;
    if (activePendingCount >= maxPendingPerPhone) {
      errors.push(
        `Ya existen ${activePendingCount} solicitud(es) pendiente(s) de anticipo con el teléfono ${customerPhone}. Regulariza o cancela una antes de crear otra.`
      );
    }
  }

  const declaredMethod = String(input.paymentClaim?.declaredMethod || "NONE");
  const declaredReference = String(input.paymentClaim?.reference || "").trim();
  if ((declaredMethod === "QR" || declaredMethod === "TRANSFER") && !declaredReference) {
    errors.push("Si declaras haber abonado por QR o transferencia, ingresa el número de comprobante o referencia.");
  }

  const availability = checkAvailability(
    catalog,
    {
      courtId: input.courtId,
      sportId: input.sportId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime
    },
    { nowIso }
  );
  if (!availability.available) {
    errors.push(...availability.reasons);
  }

  const applicableRules = getApplicableUsageRules(catalog, {
    courtId: input.courtId,
    sportId: input.sportId
  });
  const mandatoryRuleIds = applicableRules
    .filter((r) => r.mandatoryAcceptance)
    .map((r) => r.id);

  const acceptedSet = new Set(Array.isArray(input.acceptedRuleIds) ? input.acceptedRuleIds : []);
  if (!input.acceptedRules) {
    errors.push("Debes aceptar explícitamente las normas de uso aplicables antes de confirmar.");
  } else {
    for (const rid of mandatoryRuleIds) {
      if (!acceptedSet.has(rid)) {
        errors.push(`Falta aceptar la norma obligatoria "${rid}".`);
      }
    }
  }

  const pricing = resolvePricingForInterval(catalog, {
    courtId: input.courtId,
    sportId: input.sportId,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime
  });
  if (!pricing.ok) {
    errors.push(pricing.error);
  }

  if (errors.length > 0) {
    return { ok: false, errors, reservation: null, catalog };
  }

  const advanceRequiredMinor = calculateAdvanceRequiredMinor(
    pricing.totalMinor,
    catalog.venue?.advancePercentage ?? 0
  );

  const holdExpiresAt = computeHoldExpiresAt(nowIso, catalog.venue?.holdMinutes ?? 0);

  const paymentClaim =
    declaredMethod !== "NONE"
      ? {
          declaredMethod,
          reference: declaredReference,
          declaredAt: nowIso
        }
      : null;

  const reservation = {
    id: input.id || `res-${Date.now()}`,
    courtId: input.courtId,
    sportId: input.sportId,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    customer: {
      name: customerName,
      phone: customerPhone
    },
    status: RESERVATION_STATUS.PENDING,
    totalMinor: pricing.totalMinor,
    advanceRequiredMinor,
    paidMinor: 0,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    holdExpiresAt,
    paymentClaim,
    acceptedRuleIds: applicableRules.map((r) => r.id),
    acceptedAt: nowIso,
    notes: String(input.notes || "").trim(),
    createdAt: nowIso,
    updatedAt: nowIso
  };

  return {
    ok: true,
    errors: [],
    reservation,
    pricingBreakdown: pricing.breakdown,
    catalog: {
      ...catalog,
      reservations: [...(catalog.reservations || []), reservation]
    }
  };
}

/**
 * Cambia el estado operativo de una reserva validando el anticipo requerido antes de confirmar.
 */
export function changeReservationStatus(catalog, reservationId, nextStatus, nowIso, options = {}) {
  if (!Object.values(RESERVATION_STATUS).includes(nextStatus)) {
    return { ok: false, errors: ["Estado de reserva no válido."], catalog };
  }
  const existing = (catalog.reservations || []).find((r) => r.id === reservationId);
  if (!existing) {
    return { ok: false, errors: ["Reserva no encontrada."], catalog };
  }

  const requireAdvance = catalog.venue?.requireAdvanceToConfirm ?? true;
  if (
    nextStatus === RESERVATION_STATUS.CONFIRMED &&
    requireAdvance &&
    existing.advanceRequiredMinor > 0 &&
    existing.paidMinor < existing.advanceRequiredMinor
  ) {
    const exceptionNote = String(options.exceptionNote || "").trim();
    if (!options.bypassAdvanceCheck || !exceptionNote) {
      const symbol = catalog.venue?.currencySymbol || "Bs";
      const reqStr = (existing.advanceRequiredMinor / 100).toFixed(2);
      const paidStr = (existing.paidMinor / 100).toFixed(2);
      return {
        ok: false,
        requiresAdvance: true,
        errors: [
          `Falta cubrir el anticipo mínimo (${symbol} ${reqStr}, pagado ${symbol} ${paidStr}). Registra el pago manual o usa confirmación excepcional con motivo.`
        ],
        catalog
      };
    }
  }

  const exceptionNote = String(options.exceptionNote || "").trim();
  const nextReservations = catalog.reservations.map((r) =>
    r.id === reservationId
      ? {
          ...r,
          status: nextStatus,
          ...(nextStatus === RESERVATION_STATUS.CONFIRMED && options.bypassAdvanceCheck && exceptionNote
            ? { confirmationExceptionNote: exceptionNote }
            : {}),
          updatedAt: nowIso
        }
      : r
  );

  return {
    ok: true,
    errors: [],
    catalog: { ...catalog, reservations: nextReservations }
  };
}

/**
 * Reprograma una reserva activa validando disponibilidad, política climática de tarifa e historial.
 */
export function rescheduleReservation(catalog, reservationId, target, nowIso) {
  const existing = (catalog.reservations || []).find((r) => r.id === reservationId);
  if (!existing) {
    return { ok: false, errors: ["Reserva no encontrada."], catalog };
  }
  if (
    existing.status === RESERVATION_STATUS.CANCELLED ||
    existing.status === RESERVATION_STATUS.COMPLETED
  ) {
    return {
      ok: false,
      errors: ["No se pueden reprogramar reservas canceladas o completadas."],
      catalog
    };
  }

  const nextCourtId = target.courtId || existing.courtId;
  const nextSportId = target.sportId || existing.sportId;
  const nextDate = target.date || existing.date;
  const nextStart = target.startTime || existing.startTime;
  const nextEnd = target.endTime || existing.endTime;
  const reason = String(target.reason || "").trim();
  const isWeatherContingency = Boolean(target.isWeatherContingency);

  const errors = [];
  if (!reason) {
    errors.push("Indica el motivo de la reprogramación (ej. granizo, lluvia, cambio solicitado).");
  }

  const availability = checkAvailability(
    catalog,
    {
      courtId: nextCourtId,
      sportId: nextSportId,
      date: nextDate,
      startTime: nextStart,
      endTime: nextEnd,
      excludeReservationId: reservationId
    },
    { nowIso }
  );
  if (!availability.available) {
    errors.push(...availability.reasons);
  }

  const pricing = resolvePricingForInterval(catalog, {
    courtId: nextCourtId,
    sportId: nextSportId,
    date: nextDate,
    startTime: nextStart,
    endTime: nextEnd
  });
  if (!pricing.ok) {
    errors.push(pricing.error);
  }

  const weatherPolicy = catalog.venue?.weatherReschedulePolicy || "RECALCULATE_RATE";
  const keepOriginalPrice = isWeatherContingency && weatherPolicy === "KEEP_ORIGINAL_PRICE";

  const nextTotalMinor = keepOriginalPrice ? existing.totalMinor : pricing.totalMinor;
  if (pricing.ok && !keepOriginalPrice && nextTotalMinor < existing.paidMinor) {
    errors.push(
      "La nueva franja tiene una tarifa menor al monto ya pagado. Usa política de conservación de tarifa por contingencia o ajusta el horario."
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors, catalog };
  }

  const nextAdvanceMinor = keepOriginalPrice
    ? existing.advanceRequiredMinor
    : calculateAdvanceRequiredMinor(nextTotalMinor, catalog.venue?.advancePercentage ?? 0);
  const nextPaymentStatus = derivePaymentStatus(nextTotalMinor, existing.paidMinor);

  const historyEntry = {
    from: {
      courtId: existing.courtId,
      sportId: existing.sportId,
      date: existing.date,
      startTime: existing.startTime,
      endTime: existing.endTime,
      totalMinor: existing.totalMinor
    },
    to: {
      courtId: nextCourtId,
      sportId: nextSportId,
      date: nextDate,
      startTime: nextStart,
      endTime: nextEnd,
      totalMinor: nextTotalMinor
    },
    reason,
    isWeatherContingency,
    policyApplied: keepOriginalPrice ? "KEEP_ORIGINAL_PRICE" : "RECALCULATE_RATE",
    rescheduledAt: nowIso
  };

  const nextReservations = catalog.reservations.map((r) =>
    r.id === reservationId
      ? {
          ...r,
          courtId: nextCourtId,
          sportId: nextSportId,
          date: nextDate,
          startTime: nextStart,
          endTime: nextEnd,
          totalMinor: nextTotalMinor,
          advanceRequiredMinor: nextAdvanceMinor,
          paymentStatus: nextPaymentStatus,
          rescheduleHistory: [...(r.rescheduleHistory || []), historyEntry],
          updatedAt: nowIso
        }
      : r
  );

  return {
    ok: true,
    errors: [],
    catalog: { ...catalog, reservations: nextReservations }
  };
}

/**
 * Filtra reservas por fecha, rango de fechas, cancha, modalidad, texto de cliente y estado.
 */
export function filterReservations(
  catalog,
  {
    date = "",
    dateFrom = "",
    dateTo = "",
    courtId = "ALL",
    sportId = "ALL",
    customerQuery = "",
    status = "ALL"
  } = {}
) {
  const query = String(customerQuery || "").trim().toLowerCase();
  return (catalog.reservations || [])
    .filter((r) => {
      if (date && r.date !== date) return false;
      if (dateFrom && r.date < dateFrom) return false;
      if (dateTo && r.date > dateTo) return false;
      if (courtId && courtId !== "ALL" && r.courtId !== courtId) return false;
      if (sportId && sportId !== "ALL" && r.sportId !== sportId) return false;
      if (status && status !== "ALL" && r.status !== status) return false;
      if (query) {
        const hay = `${r.customer?.name || ""} ${r.customer?.phone || ""} ${r.id}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => `${b.date} ${a.startTime}`.localeCompare(`${a.date} ${b.startTime}`));
}
