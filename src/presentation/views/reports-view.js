/**
 * Vista de Reportes Básicos de Ocupación, Ingresos y Saldos (Fase 1).
 */

import { PAYMENT_METHOD } from "../../domain/schema.js";
import { formatCurrencyBob } from "../../infrastructure/clock.js";
import {
  PAYMENT_METHOD_LABELS,
  createFieldGroup,
  el
} from "../components/status-legend.js";

export function renderReportsView(container, store, uiState) {
  const { catalog } = store.getState();
  const symbol = catalog.venue.currencySymbol || "Bs";
  container.replaceChildren();

  const section = el("section", "section-block");
  section.appendChild(el("h1", "section-title", "Reportes Operativos y Financieros"));
  section.appendChild(
    el(
      "p",
      "section-lead",
      "Resumen de ocupación, ingresos cobrados manualmente y saldos pendientes por cobrar."
    )
  );

  const toolbar = el("div", "toolbar");
  const rFrom = el("input", "field-control");
  rFrom.type = "date";
  rFrom.value = uiState.repFrom || "";

  const rTo = el("input", "field-control");
  rTo.type = "date";
  rTo.value = uiState.repTo || "";

  const rCourt = el("select", "field-control");
  const allOpt = el("option", "", "Todas las canchas");
  allOpt.value = "ALL";
  rCourt.appendChild(allOpt);
  for (const c of catalog.courts || []) {
    const opt = el("option", "", c.name);
    opt.value = c.id;
    rCourt.appendChild(opt);
  }
  rCourt.value = uiState.repCourt || "ALL";

  toolbar.appendChild(createFieldGroup("Desde", "rep-from", rFrom));
  toolbar.appendChild(createFieldGroup("Hasta", "rep-to", rTo));
  toolbar.appendChild(createFieldGroup("Cancha", "rep-court", rCourt));
  section.appendChild(toolbar);

  for (const ctrl of [rFrom, rTo, rCourt]) {
    ctrl.addEventListener("change", () => {
      uiState.repFrom = rFrom.value;
      uiState.repTo = rTo.value;
      uiState.repCourt = rCourt.value;
      renderReportsView(container, store, uiState);
    });
  }

  const report = store.getReports({
    dateFrom: uiState.repFrom,
    dateTo: uiState.repTo,
    courtId: uiState.repCourt
  });

  const kpis = el("div", "kpi-grid");
  for (const [label, value] of [
    ["Reservas activas", String(report.activeReservationsCount)],
    ["Total facturado", formatCurrencyBob(report.totalBilledMinor, symbol)],
    ["Ingresos cobrados", formatCurrencyBob(report.totalCollectedMinor, symbol)],
    ["Saldos por cobrar", formatCurrencyBob(report.totalPendingBalanceMinor, symbol)]
  ]) {
    const card = el("div", "kpi-card");
    card.appendChild(el("p", "kpi-label", label));
    card.appendChild(el("p", "kpi-value", value));
    kpis.appendChild(card);
  }
  section.appendChild(kpis);

  const methodsCard = el("article", "card section-block");
  methodsCard.appendChild(el("h2", "", "Cobros por método manual"));
  const mList = el("ul", "meta-list");
  for (const method of Object.values(PAYMENT_METHOD)) {
    mList.appendChild(
      el(
        "li",
        "",
        `${PAYMENT_METHOD_LABELS[method]}: ${formatCurrencyBob(report.byMethodMinor[method] || 0, symbol)}`
      )
    );
  }
  methodsCard.appendChild(mList);
  section.appendChild(methodsCard);

  const occWrap = el("div", "table-scroll");
  const occTable = el("table", "data-table");
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  for (const h of ["Cancha", "Reservas activas", "Franjas reservadas", "Franjas bloqueadas", "Cobrado", "Por cobrar"]) {
    hr.appendChild(el("th", "", h));
  }
  thead.appendChild(hr);
  occTable.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const row of report.occupancyByCourt) {
    const tr = document.createElement("tr");
    tr.appendChild(el("td", "", `${row.courtName}${row.active ? "" : " (Inactiva)"}`));
    tr.appendChild(el("td", "", String(row.reservationCount)));
    tr.appendChild(el("td", "", String(row.reservedSlots)));
    tr.appendChild(el("td", "", String(row.blockedSlots)));
    tr.appendChild(el("td", "", formatCurrencyBob(row.collectedMinor, symbol)));
    tr.appendChild(el("td", "", formatCurrencyBob(row.pendingMinor, symbol)));
    tbody.appendChild(tr);
  }
  occTable.appendChild(tbody);
  occWrap.appendChild(occTable);
  section.appendChild(occWrap);

  container.appendChild(section);
}
