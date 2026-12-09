/**
 * Componentes compartidos de presentación y etiquetas en español.
 */

import {
  BLOCK_REASON,
  GRID_SLOT_STATE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PRICING_TYPE,
  RESERVATION_STATUS
} from "../../domain/schema.js";

export const SLOT_STATE_META = Object.freeze({
  [GRID_SLOT_STATE.FREE]: { label: "Libre", badgeClass: "badge--free" },
  [GRID_SLOT_STATE.RESERVED]: { label: "Reservado", badgeClass: "badge--reserved" },
  [GRID_SLOT_STATE.BLOCKED]: { label: "Bloqueado", badgeClass: "badge--blocked" },
  [GRID_SLOT_STATE.FIXED]: { label: "Fijo", badgeClass: "badge--fixed" }
});

export const RESERVATION_STATUS_LABELS = Object.freeze({
  [RESERVATION_STATUS.PENDING]: "Pendiente",
  [RESERVATION_STATUS.CONFIRMED]: "Confirmada",
  [RESERVATION_STATUS.COMPLETED]: "Completada",
  [RESERVATION_STATUS.CANCELLED]: "Cancelada",
  [RESERVATION_STATUS.NO_SHOW]: "No show"
});

export const PAYMENT_STATUS_LABELS = Object.freeze({
  [PAYMENT_STATUS.UNPAID]: "Pendiente",
  [PAYMENT_STATUS.ADVANCE_PARTIAL]: "Anticipo parcial",
  [PAYMENT_STATUS.PAID]: "Pagado"
});

export const PAYMENT_METHOD_LABELS = Object.freeze({
  [PAYMENT_METHOD.CASH]: "Efectivo",
  [PAYMENT_METHOD.TRANSFER]: "Transferencia",
  [PAYMENT_METHOD.QR]: "QR",
  [PAYMENT_METHOD.OTHER]: "Otro"
});

export const PRICING_TYPE_LABELS = Object.freeze({
  [PRICING_TYPE.DAY]: "Diurna",
  [PRICING_TYPE.NIGHT]: "Nocturna",
  [PRICING_TYPE.PROMOTIONAL]: "Promocional"
});

export const BLOCK_REASON_LABELS = Object.freeze({
  [BLOCK_REASON.MAINTENANCE]: "Mantenimiento",
  [BLOCK_REASON.RAIN]: "Lluvia",
  [BLOCK_REASON.HAIL]: "Granizo",
  [BLOCK_REASON.COLD]: "Frío intenso",
  [BLOCK_REASON.OTHER]: "Otro"
});

/**
 * Crea un elemento DOM con clase y texto seguro.
 */
export function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "") node.textContent = text;
  return node;
}

/**
 * Renderiza la leyenda oficial de estados de la grilla.
 */
export function createStatusLegend() {
  const list = el("ul", "legend-list");
  list.setAttribute("aria-label", "Leyenda de estados de horario");

  for (const meta of Object.values(SLOT_STATE_META)) {
    const item = el("li", "legend-item");
    item.appendChild(el("span", `badge ${meta.badgeClass}`, meta.label));
    list.appendChild(item);
  }
  return list;
}
