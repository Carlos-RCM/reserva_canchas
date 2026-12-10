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
import { formatCurrencyBob } from "../../infrastructure/clock.js";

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

export function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "") node.textContent = text;
  return node;
}

export function findEntityName(list, id) {
  const found = (list || []).find((item) => item.id === id);
  return found ? found.name : id;
}

export function createFieldGroup(labelText, controlId, controlEl) {
  const group = el("div", "field-group");
  const label = el("label", "field-label", labelText);
  label.setAttribute("for", controlId);
  controlEl.id = controlId;
  if (!controlEl.className) controlEl.className = "field-control";
  group.appendChild(label);
  group.appendChild(controlEl);
  return group;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function createBannerSvg(type) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("class", "banner__icon");
  svg.setAttribute("aria-hidden", "true");

  const pathsByType = {
    error: [
      "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z",
      "M15 9l-6 6",
      "M9 9l6 6"
    ],
    warn: [
      "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z",
      "M12 9v4",
      "M12 17h.01"
    ],
    success: [
      "M22 11.08V12a10 10 0 1 1-5.93-9.14",
      "M22 4 12 14.01l-3-3"
    ],
    info: [
      "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z",
      "M12 16v-4",
      "M12 8h.01"
    ]
  };

  for (const d of pathsByType[type] || pathsByType.info) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

export function createMessageBanner(type, title, messages = []) {
  const cssType =
    type === "error"
      ? "banner--error"
      : type === "success"
        ? "banner--success"
        : type === "warn"
          ? "banner--warn"
          : "banner--info";

  const box = el("div", `banner ${cssType}`);
  box.setAttribute("role", type === "error" ? "alert" : "status");
  box.appendChild(createBannerSvg(type));

  const content = el("div", "banner__content");
  content.appendChild(el("strong", "", title));
  if (messages.length === 1) {
    content.appendChild(el("span", "", ` ${messages[0]}`));
  } else if (messages.length > 1) {
    const ul = el("ul", "meta-list");
    for (const msg of messages) {
      ul.appendChild(el("li", "", msg));
    }
    content.appendChild(ul);
  }
  box.appendChild(content);
  return box;
}

export function createStatusLegend() {
  const list = el("ul", "legend-list");
  list.setAttribute("aria-label", "Leyenda de estados de horario");
  for (const meta of Object.values(SLOT_STATE_META)) {
    const item = el("li", "legend-item");
    item.appendChild(el("span", `badge ${meta.badgeClass}`, meta.label));
    list.appendChild(item);
  }
  const holdItem = el("li", "legend-item");
  holdItem.appendChild(el("span", "badge badge--pending-hold", "Pre-reservado"));
  list.appendChild(holdItem);
  return list;
}

export function createPrintableReceiptCard(catalog, reservation, onClose) {
  const symbol = catalog.venue?.currencySymbol || "Bs";
  const balanceMinor = Math.max(0, reservation.totalMinor - reservation.paidMinor);
  const card = el("section", "receipt-card");
  card.setAttribute("aria-label", "Comprobante de reserva");

  card.appendChild(el("h2", "", `Comprobante de reserva · ${reservation.id}`));
  card.appendChild(el("p", "slot-detail", catalog.venue.name));

  const list = el("ul", "meta-list");
  list.appendChild(el("li", "", `Cancha: ${findEntityName(catalog.courts, reservation.courtId)}`));
  list.appendChild(el("li", "", `Modalidad: ${findEntityName(catalog.sports, reservation.sportId)}`));
  list.appendChild(el("li", "", `Fecha y horario: ${reservation.date} · ${reservation.startTime}–${reservation.endTime}`));
  list.appendChild(el("li", "", `Cliente: ${reservation.customer.name} (${reservation.customer.phone})`));
  list.appendChild(
    el("li", "", `Estado reserva: ${RESERVATION_STATUS_LABELS[reservation.status] || reservation.status}`)
  );
  list.appendChild(
    el("li", "", `Estado pago: ${PAYMENT_STATUS_LABELS[reservation.paymentStatus] || reservation.paymentStatus}`)
  );
  list.appendChild(el("li", "", `Total: ${formatCurrencyBob(reservation.totalMinor, symbol)}`));
  list.appendChild(
    el("li", "", `Anticipo requerido (${catalog.venue.advancePercentage}%): ${formatCurrencyBob(reservation.advanceRequiredMinor, symbol)}`)
  );
  list.appendChild(el("li", "", `Pagado: ${formatCurrencyBob(reservation.paidMinor, symbol)}`));
  list.appendChild(el("li", "", `Saldo pendiente: ${formatCurrencyBob(balanceMinor, symbol)}`));
  if (reservation.status === RESERVATION_STATUS.PENDING && reservation.holdExpiresAt) {
    list.appendChild(
      el("li", "", `Retención de pre-reserva hasta: ${reservation.holdExpiresAt.slice(0, 16).replace("T", " ")}`)
    );
  }
  if (reservation.paymentClaim && reservation.paymentClaim.declaredMethod !== "NONE") {
    const claimLabel =
      reservation.paymentClaim.declaredMethod === "QR"
        ? "QR"
        : reservation.paymentClaim.declaredMethod === "TRANSFER"
          ? "Transferencia"
          : "Efectivo en recepción";
    list.appendChild(
      el(
        "li",
        "",
        `Declaración del cliente (pendiente de verificación): ${claimLabel}${reservation.paymentClaim.reference ? ` · Ref: ${reservation.paymentClaim.reference}` : ""}`
      )
    );
  }
  if (reservation.confirmationExceptionNote) {
    list.appendChild(
      el("li", "", `Confirmación excepcional: ${reservation.confirmationExceptionNote}`)
    );
  }
  list.appendChild(
    el("li", "", `Normas aceptadas: ${(reservation.acceptedRuleIds || []).join(", ") || "Ninguna"} (${reservation.acceptedAt || "-"})`)
  );
  card.appendChild(list);

  const actions = el("div", "form-actions no-print");
  const printBtn = el("button", "btn btn--primary", "Imprimir comprobante");
  printBtn.type = "button";
  printBtn.addEventListener("click", () => window.print());

  actions.appendChild(printBtn);
  if (typeof onClose === "function") {
    const closeBtn = el("button", "btn", "Cerrar");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", onClose);
    actions.appendChild(closeBtn);
  }
  card.appendChild(actions);
  return card;
}
