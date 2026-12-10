/**
 * Reglas puras para creación, cambio de estado y filtrado de reservas puntuales.
 */

import { checkAvailability } from "./availability.js";
import { calculateAdvanceRequiredMinor, getApplicableUsageRules, resolvePricingForInterval } from "./pricing.js";
import { PAYMENT_STATUS, RESERVATION_STATUS } from "./schema.js";

/**
 * Crea una reserva puntual revalidando disponibilidad, normas obligatorias y tarifas.
 */
export function createPunctualReservation(catalog, input, nowIso) {
  const errors = [];
  const customerName = String(input.customerName || "").trim();
  const customerPhone = String(input.customerPhone || "").trim();

  if (!customerName) errors.push("El nombre o referencia del cliente es obligatorio.");
  if (!customerPhone) errors.push("El teléfono de contacto es obligatorio.");

  const availability = checkAvailability(catalog, {
    courtId: input.courtId,
    sportId: input.sportId,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime
  });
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

  const initialStatus =
    input.initialStatus === RESERVATION_STATUS.CONFIRMED
      ? RESERVATION_STATUS.CONFIRMED
      : RESERVATION_STATUS.PENDING;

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
    status: initialStatus,
    totalMinor: pricing.totalMinor,
    advanceRequiredMinor,
    paidMinor: 0,
    paymentStatus: PAYMENT_STATUS.UNPAID,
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
 * Cambia el estado operativo de una reserva conservando siempre su historial.
 */
export function changeReservationStatus(catalog, reservationId, nextStatus, nowIso) {
  if (!Object.values(RESERVATION_STATUS).includes(nextStatus)) {
    return { ok: false, errors: ["Estado de reserva no válido."], catalog };
  }
  const existing = (catalog.reservations || []).find((r) => r.id === reservationId);
  if (!existing) {
    return { ok: false, errors: ["Reserva no encontrada."], catalog };
  }

  const nextReservations = catalog.reservations.map((r) =>
    r.id === reservationId ? { ...r, status: nextStatus, updatedAt: nowIso } : r
  );

  return {
    ok: true,
    errors: [],
    catalog: { ...catalog, reservations: nextReservations }
  };
}

/**
 * Filtra reservas por fecha exacta, cancha, texto de cliente y estado.
 */
export function filterReservations(
  catalog,
  { date = "", courtId = "ALL", customerQuery = "", status = "ALL" } = {}
) {
  const query = String(customerQuery || "").trim().toLowerCase();
  return (catalog.reservations || [])
    .filter((r) => {
      if (date && r.date !== date) return false;
      if (courtId && courtId !== "ALL" && r.courtId !== courtId) return false;
      if (status && status !== "ALL" && r.status !== status) return false;
      if (query) {
        const hay = `${r.customer?.name || ""} ${r.customer?.phone || ""} ${r.id}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => `${b.date} ${a.startTime}`.localeCompare(`${a.date} ${b.startTime}`));
}
