/**
 * Vista de Gestión de Reservas, Estados y Registro Manual de Pagos (Fase 1).
 */

import { calculateBalanceMinor } from "../../domain/payment.js";
import { PAYMENT_METHOD, RESERVATION_STATUS } from "../../domain/schema.js";
import { formatCurrencyBob, parseBobToMinor } from "../../infrastructure/clock.js";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  createFieldGroup,
  createMessageBanner,
  el,
  findEntityName
} from "../components/status-legend.js";

const WEEKDAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function openManualPaymentModal({ store, modal, reservation, symbol, onPaid }) {
  const balanceMinor = calculateBalanceMinor(reservation);

  modal.open({
    title: `Registrar pago manual · ${reservation.id}`,
    subtitle: `Saldo pendiente: ${formatCurrencyBob(balanceMinor, symbol)}`,
    renderContent(body, { close }) {
      const errorBox = el("div", "");
      body.appendChild(errorBox);
      body.appendChild(
        createMessageBanner("info", "Registro manual:", [
          "Los pagos por transferencia o QR se registran manualmente en caja y no realizan verificación bancaria automática."
        ])
      );

      const form = el("form", "");
      const grid = el("div", "form-grid");

      const amountInput = el("input", "field-control");
      amountInput.type = "number";
      amountInput.step = "0.01";
      amountInput.min = "0.01";
      amountInput.required = true;
      amountInput.value = (balanceMinor / 100).toFixed(2);

      const methodSelect = el("select", "field-control");
      for (const m of Object.values(PAYMENT_METHOD)) {
        const opt = el("option", "", PAYMENT_METHOD_LABELS[m] || m);
        opt.value = m;
        methodSelect.appendChild(opt);
      }

      const noteInput = el("input", "field-control");
      noteInput.type = "text";
      noteInput.placeholder = "Ej. Nro. comprobante manual o caja";

      grid.appendChild(createFieldGroup(`Monto (${symbol})`, "modal-pay-amt", amountInput));
      grid.appendChild(createFieldGroup("Método de pago", "modal-pay-method", methodSelect));
      grid.appendChild(createFieldGroup("Observación", "modal-pay-note", noteInput));

      const actions = el("div", "form-actions");
      const cancelBtn = el("button", "btn", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", close);

      const submitBtn = el("button", "btn btn--primary", "Guardar pago manual");
      submitBtn.type = "submit";
      actions.appendChild(cancelBtn);
      actions.appendChild(submitBtn);

      form.appendChild(grid);
      form.appendChild(actions);

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const amountMinor = parseBobToMinor(amountInput.value);
        if (amountMinor === null) {
          errorBox.replaceChildren(
            createMessageBanner("error", "Monto inválido:", [
              "Ingresa un monto válido en Bs con hasta 2 decimales."
            ])
          );
          return;
        }
        const out = store.addManualPayment({
          reservationId: reservation.id,
          amountMinor,
          method: methodSelect.value,
          note: noteInput.value
        });
        if (!out.ok) {
          errorBox.replaceChildren(createMessageBanner("error", "Error en pago:", out.errors));
          return;
        }
        close();
        onPaid(amountMinor);
      });

      body.appendChild(form);
    }
  });
}

export function renderReservationsView(container, store, context) {
  const { uiState, modal, openReceiptModal, setLastReceipt } = context;
  const { catalog } = store.getState();
  const symbol = catalog.venue.currencySymbol || "Bs";
  container.replaceChildren();

  const section = el("section", "section-block");
  section.appendChild(el("h1", "section-title", "Reservas y Pagos"));
  section.appendChild(
    el(
      "p",
      "section-lead",
      "Filtra por fecha, cancha o cliente, actualiza estados de reserva y registra pagos manuales (efectivo, transferencia o QR)."
    )
  );

  if (uiState.resFeedback) {
    section.appendChild(
      createMessageBanner(
        uiState.resFeedback.type,
        uiState.resFeedback.title,
        uiState.resFeedback.messages
      )
    );
  }

  // Filtros
  const filtersToolbar = el("div", "toolbar");
  const fDate = el("input", "field-control");
  fDate.type = "date";
  fDate.value = uiState.filterDate || "";

  const fCourt = el("select", "field-control");
  const cAll = el("option", "", "Todas las canchas");
  cAll.value = "ALL";
  fCourt.appendChild(cAll);
  for (const c of catalog.courts || []) {
    const opt = el("option", "", c.name);
    opt.value = c.id;
    fCourt.appendChild(opt);
  }
  fCourt.value = uiState.filterCourt || "ALL";

  const fStatus = el("select", "field-control");
  const sAll = el("option", "", "Todos los estados");
  sAll.value = "ALL";
  fStatus.appendChild(sAll);
  for (const [key, label] of Object.entries(RESERVATION_STATUS_LABELS)) {
    const opt = el("option", "", label);
    opt.value = key;
    fStatus.appendChild(opt);
  }
  fStatus.value = uiState.filterStatus || "ALL";

  const fQuery = el("input", "field-control");
  fQuery.type = "search";
  fQuery.placeholder = "Nombre, teléfono o código";
  fQuery.value = uiState.filterQuery || "";

  const clearBtn = el("button", "btn", "Limpiar filtros");
  clearBtn.type = "button";
  clearBtn.addEventListener("click", () => {
    uiState.filterDate = "";
    uiState.filterCourt = "ALL";
    uiState.filterStatus = "ALL";
    uiState.filterQuery = "";
    renderReservationsView(container, store, context);
  });

  filtersToolbar.appendChild(createFieldGroup("Fecha", "flt-date", fDate));
  filtersToolbar.appendChild(createFieldGroup("Cancha", "flt-court", fCourt));
  filtersToolbar.appendChild(createFieldGroup("Estado", "flt-status", fStatus));
  filtersToolbar.appendChild(createFieldGroup("Cliente / Código", "flt-query", fQuery));
  filtersToolbar.appendChild(clearBtn);
  section.appendChild(filtersToolbar);

  for (const ctrl of [fDate, fCourt, fStatus]) {
    ctrl.addEventListener("change", () => {
      uiState.filterDate = fDate.value;
      uiState.filterCourt = fCourt.value;
      uiState.filterStatus = fStatus.value;
      renderReservationsView(container, store, context);
    });
  }
  fQuery.addEventListener("input", () => {
    uiState.filterQuery = fQuery.value;
    renderReservationsView(container, store, context);
  });

  const rows = store.listReservations({
    date: uiState.filterDate,
    courtId: uiState.filterCourt,
    status: uiState.filterStatus,
    customerQuery: uiState.filterQuery
  });

  const tableWrap = el("div", "table-scroll");
  if (rows.length === 0) {
    tableWrap.appendChild(
      el("p", "empty-state", "No hay reservas que coincidan con los filtros seleccionados.")
    );
  } else {
    const table = el("table", "data-table");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of [
      "Código y fecha",
      "Cancha / Modalidad",
      "Cliente",
      "Estado",
      "Finanzas",
      "Acciones de estado",
      "Pago y comprobante"
    ]) {
      hr.appendChild(el("th", "cell-nowrap", h));
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const res of rows) {
      const tr = document.createElement("tr");
      tr.appendChild(el("td", "", `${res.id}\n${res.date} · ${res.startTime}–${res.endTime}`));
      tr.appendChild(
        el(
          "td",
          "",
          `${findEntityName(catalog.courts, res.courtId)} (${findEntityName(catalog.sports, res.sportId)})`
        )
      );
      tr.appendChild(el("td", "", `${res.customer.name}\nTel: ${res.customer.phone}`));

      const statusTd = document.createElement("td");
      statusTd.appendChild(
        el(
          "span",
          `badge ${res.status === RESERVATION_STATUS.CANCELLED ? "badge--blocked" : res.status === RESERVATION_STATUS.CONFIRMED ? "badge--free" : "badge--reserved"}`,
          RESERVATION_STATUS_LABELS[res.status] || res.status
        )
      );
      tr.appendChild(statusTd);

      const balanceMinor = calculateBalanceMinor(res);
      const payTd = document.createElement("td");
      payTd.appendChild(
        el("span", "badge badge--fixed", PAYMENT_STATUS_LABELS[res.paymentStatus] || res.paymentStatus)
      );
      payTd.appendChild(
        el(
          "div",
          "slot-detail",
          `Total: ${formatCurrencyBob(res.totalMinor, symbol)} | Pagado: ${formatCurrencyBob(res.paidMinor, symbol)} | Saldo: ${formatCurrencyBob(balanceMinor, symbol)}`
        )
      );
      tr.appendChild(payTd);

      // Columna 1 de acciones: transiciones de estado en una sola línea
      const stateActionsTd = el("td", "cell-nowrap");
      const stateActionsRow = el("div", "actions-inline");

      if (res.status === RESERVATION_STATUS.PENDING) {
        const confirmBtn = el("button", "btn btn--sm btn--primary", "Confirmar");
        confirmBtn.type = "button";
        confirmBtn.addEventListener("click", () => {
          const out = store.setReservationStatus(res.id, RESERVATION_STATUS.CONFIRMED);
          uiState.resFeedback = out.ok
            ? { type: "success", title: "Reserva confirmada:", messages: [res.id] }
            : { type: "error", title: "Error:", messages: out.errors };
          renderReservationsView(container, store, context);
        });
        stateActionsRow.appendChild(confirmBtn);
      }

      if (res.status === RESERVATION_STATUS.CONFIRMED) {
        const completeBtn = el("button", "btn btn--sm", "Completar");
        completeBtn.type = "button";
        completeBtn.addEventListener("click", () => {
          const out = store.setReservationStatus(res.id, RESERVATION_STATUS.COMPLETED);
          uiState.resFeedback = out.ok
            ? { type: "success", title: "Reserva completada:", messages: [res.id] }
            : { type: "error", title: "Error:", messages: out.errors };
          renderReservationsView(container, store, context);
        });
        stateActionsRow.appendChild(completeBtn);

        const noShowBtn = el("button", "btn btn--sm", "No show");
        noShowBtn.type = "button";
        noShowBtn.addEventListener("click", () => {
          if (!window.confirm(`¿Marcar ${res.id} como No show?`)) return;
          const out = store.setReservationStatus(res.id, RESERVATION_STATUS.NO_SHOW);
          uiState.resFeedback = out.ok
            ? { type: "warn", title: "Registrado como No show:", messages: [res.id] }
            : { type: "error", title: "Error:", messages: out.errors };
          renderReservationsView(container, store, context);
        });
        stateActionsRow.appendChild(noShowBtn);
      }

      if (res.status !== RESERVATION_STATUS.CANCELLED && res.status !== RESERVATION_STATUS.COMPLETED) {
        const cancelBtn = el("button", "btn btn--sm btn--danger", "Cancelar");
        cancelBtn.type = "button";
        cancelBtn.addEventListener("click", () => {
          if (
            !window.confirm(
              `¿Cancelar la reserva ${res.id}? El horario quedará libre manteniendo el historial.`
            )
          ) {
            return;
          }
          const out = store.setReservationStatus(res.id, RESERVATION_STATUS.CANCELLED);
          uiState.resFeedback = out.ok
            ? { type: "success", title: "Reserva cancelada:", messages: [`${res.id} liberó el horario.`] }
            : { type: "error", title: "Error:", messages: out.errors };
          renderReservationsView(container, store, context);
        });
        stateActionsRow.appendChild(cancelBtn);
      }

      if (stateActionsRow.childElementCount === 0) {
        stateActionsRow.appendChild(el("span", "slot-detail", "Sin acciones"));
      }
      stateActionsTd.appendChild(stateActionsRow);
      tr.appendChild(stateActionsTd);

      // Columna 2 de acciones: pago y comprobante en una sola línea
      const payActionsTd = el("td", "cell-nowrap");
      const payActionsRow = el("div", "actions-inline");

      if (res.status !== RESERVATION_STATUS.CANCELLED && balanceMinor > 0) {
        const payBtn = el("button", "btn btn--sm btn--primary", "Registrar pago");
        payBtn.type = "button";
        payBtn.addEventListener("click", () => {
          openManualPaymentModal({
            store,
            modal,
            reservation: res,
            symbol,
            onPaid(amountMinor) {
              uiState.resFeedback = {
                type: "success",
                title: "Pago registrado:",
                messages: [`${formatCurrencyBob(amountMinor, symbol)} registrado en ${res.id}.`]
              };
            }
          });
        });
        payActionsRow.appendChild(payBtn);
      }

      const receiptBtn = el("button", "btn btn--sm", "Comprobante");
      receiptBtn.type = "button";
      receiptBtn.addEventListener("click", () => {
        setLastReceipt(res);
        openReceiptModal(res);
      });
      payActionsRow.appendChild(receiptBtn);

      payActionsTd.appendChild(payActionsRow);
      tr.appendChild(payActionsTd);
      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    tableWrap.appendChild(table);
  }
  section.appendChild(tableWrap);
  container.appendChild(section);

  // Turnos fijos semilla (solo lectura; gestión completa en Fase 2)
  const recSection = el("section", "section-block");
  recSection.appendChild(el("h2", "section-title", "Turnos fijos semanales vigentes"));
  recSection.appendChild(
    el(
      "p",
      "section-lead",
      "Los turnos fijos activos bloquean disponibilidad automáticamente. Su creación, edición y excepciones completas corresponden a la Fase 2."
    )
  );
  const recWrap = el("div", "table-scroll");
  const recTable = el("table", "data-table");
  const rHead = document.createElement("thead");
  const rHr = document.createElement("tr");
  for (const h of ["Código", "Cancha / Modalidad", "Día y horario", "Vigencia", "Cliente"]) {
    rHr.appendChild(el("th", "", h));
  }
  rHead.appendChild(rHr);
  recTable.appendChild(rHead);
  const rBody = document.createElement("tbody");
  for (const rb of catalog.recurringBookings || []) {
    const tr = document.createElement("tr");
    tr.appendChild(el("td", "", rb.id));
    tr.appendChild(
      el(
        "td",
        "",
        `${findEntityName(catalog.courts, rb.courtId)} (${findEntityName(catalog.sports, rb.sportId)})`
      )
    );
    tr.appendChild(el("td", "", `${WEEKDAY_NAMES[rb.weekday]} · ${rb.startTime}–${rb.endTime}`));
    tr.appendChild(el("td", "", `${rb.validFrom} al ${rb.validUntil}`));
    tr.appendChild(el("td", "", `${rb.customer?.name || "-"} (${rb.customer?.phone || "-"})`));
    rBody.appendChild(tr);
  }
  recTable.appendChild(rBody);
  recWrap.appendChild(recTable);
  recSection.appendChild(recWrap);
  container.appendChild(recSection);
}
