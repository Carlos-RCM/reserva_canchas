/**
 * Reglas puras de cálculo de saldos, estados de pago y registro manual de pagos.
 */

import { PAYMENT_METHOD, PAYMENT_STATUS, RESERVATION_STATUS } from "./schema.js";

export function calculateBalanceMinor(reservation) {
  if (!reservation) return 0;
  return Math.max(0, reservation.totalMinor - reservation.paidMinor);
}

export function derivePaymentStatus(totalMinor, paidMinor) {
  if (!Number.isInteger(paidMinor) || paidMinor <= 0) {
    return PAYMENT_STATUS.UNPAID;
  }
  if (paidMinor >= totalMinor) {
    return PAYMENT_STATUS.PAID;
  }
  return PAYMENT_STATUS.ADVANCE_PARTIAL;
}

/**
 * Registra un pago manual (efectivo, transferencia o QR) sin modificar el estado operativo de la reserva.
 */
export function registerManualPayment(
  catalog,
  { reservationId, amountMinor, method, note = "", paymentId, confirmIfAdvanceCovered = false },
  nowIso
) {
  const errors = [];
  const reservation = (catalog.reservations || []).find((r) => r.id === reservationId);
  if (!reservation) {
    return { ok: false, errors: ["La reserva indicada no existe."], catalog };
  }
  if (reservation.status === RESERVATION_STATUS.CANCELLED) {
    return {
      ok: false,
      errors: ["No se pueden registrar pagos sobre una reserva cancelada."],
      catalog
    };
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    errors.push("El monto del pago debe ser un entero positivo en centavos.");
  }
  if (!Object.values(PAYMENT_METHOD).includes(method)) {
    errors.push("El método de pago no es válido.");
  }

  const remaining = calculateBalanceMinor(reservation);
  if (Number.isInteger(amountMinor) && amountMinor > remaining) {
    errors.push("El monto ingresado supera el saldo pendiente de la reserva.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, catalog };
  }

  const newPaidMinor = reservation.paidMinor + amountMinor;
  const newPaymentStatus = derivePaymentStatus(reservation.totalMinor, newPaidMinor);
  const autoConfirmed =
    Boolean(confirmIfAdvanceCovered) &&
    reservation.status === RESERVATION_STATUS.PENDING &&
    newPaidMinor >= reservation.advanceRequiredMinor;

  const payment = {
    id: paymentId || `pago-${Date.now()}`,
    reservationId,
    amountMinor,
    method,
    paidAt: nowIso,
    note: String(note || "").trim()
  };

  const nextReservations = catalog.reservations.map((r) =>
    r.id === reservationId
      ? {
          ...r,
          status: autoConfirmed ? RESERVATION_STATUS.CONFIRMED : r.status,
          paidMinor: newPaidMinor,
          paymentStatus: newPaymentStatus,
          updatedAt: nowIso
        }
      : r
  );

  return {
    ok: true,
    errors: [],
    autoConfirmed,
    payment,
    catalog: {
      ...catalog,
      reservations: nextReservations,
      payments: [...(catalog.payments || []), payment]
    }
  };
}
