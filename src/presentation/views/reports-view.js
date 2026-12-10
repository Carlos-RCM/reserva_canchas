/**
 * Vista rediseñada de Reportes Operativos y Financieros con proporciones y barras por método.
 */

import { PAYMENT_METHOD, RESERVATION_STATUS } from "../../domain/schema.js";
import { formatCurrencyBob, getTodayIsoInLaPaz } from "../../infrastructure/clock.js";
import {
  PAYMENT_METHOD_LABELS,
  RESERVATION_STATUS_LABELS,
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
      "Indicadores de ocupación, estados operativos, recaudación proporcional y saldos por cobrar."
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

  const clearBtn = el("button", "btn", "Limpiar rango");
  clearBtn.type = "button";
  clearBtn.addEventListener("click", () => {
    uiState.repFrom = "";
    uiState.repTo = "";
    uiState.repCourt = "ALL";
    renderReportsView(container, store, uiState);
  });

  toolbar.appendChild(createFieldGroup("Desde", "rep-from", rFrom));
  toolbar.appendChild(createFieldGroup("Hasta", "rep-to", rTo));
  toolbar.appendChild(createFieldGroup("Cancha", "rep-court", rCourt));
  toolbar.appendChild(clearBtn);

  const exportCsvBtn = el("button", "btn btn--primary", "Exportar CSV");
  exportCsvBtn.type = "button";
  exportCsvBtn.addEventListener("click", () => {
    const filters = {
      dateFrom: rFrom.value,
      dateTo: rTo.value,
      courtId: rCourt.value
    };
    const csvText = store.exportReportCsvForFilters(filters);
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte_reservas_${getTodayIsoInLaPaz()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  });
  toolbar.appendChild(exportCsvBtn);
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

  /* KPIs con énfasis numérico tabular */
  const kpis = el("div", "kpi-grid");
  const kpiItems = [
    { label: "Reservas activas", value: String(report.activeReservationsCount), warn: false },
    { label: "Total facturado", value: formatCurrencyBob(report.totalBilledMinor, symbol), warn: false },
    { label: "Ingresos cobrados", value: formatCurrencyBob(report.totalCollectedMinor, symbol), warn: false },
    {
      label: "Saldos por cobrar",
      value: formatCurrencyBob(report.totalPendingBalanceMinor, symbol),
      warn: report.totalPendingBalanceMinor > 0
    },
    {
      label: "Reservas canceladas",
      value: String(report.cancelledReservationsCount),
      warn: report.cancelledReservationsCount > 0
    },
    {
      label: "No show",
      value: String(report.statusCounts[RESERVATION_STATUS.NO_SHOW]),
      warn: report.statusCounts[RESERVATION_STATUS.NO_SHOW] > 0
    }
  ];
  for (const item of kpiItems) {
    const card = el("div", `kpi-card${item.warn ? " kpi-card--warn" : ""}`);
    card.appendChild(el("p", "kpi-label", item.label));
    card.appendChild(el("p", "kpi-value", item.value));
    kpis.appendChild(card);
  }
  section.appendChild(kpis);

  /* Proporción Cobrado vs. Saldo pendiente */
  const collectedPct =
    report.totalBilledMinor > 0
      ? Math.round((report.totalCollectedMinor / report.totalBilledMinor) * 100)
      : 0;
  const pendingPct = report.totalBilledMinor > 0 ? 100 - collectedPct : 0;

  const ratioCard = el("article", "card ratio-card");
  ratioCard.appendChild(el("h2", "", "Proporción de recaudación"));
  const ratioHeader = el("div", "ratio-header num-tabular");
  ratioHeader.appendChild(
    el(
      "span",
      "",
      `Cobrado: ${formatCurrencyBob(report.totalCollectedMinor, symbol)} (${collectedPct}%)`
    )
  );
  ratioHeader.appendChild(
    el(
      "span",
      "",
      `Pendiente: ${formatCurrencyBob(report.totalPendingBalanceMinor, symbol)} (${pendingPct}%)`
    )
  );
  ratioCard.appendChild(ratioHeader);

  const track = el("div", "progress-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-valuenow", String(collectedPct));
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100");
  const fill = el("div", "progress-fill");
  fill.style.width = `${collectedPct}%`;
  track.appendChild(fill);
  ratioCard.appendChild(track);
  section.appendChild(ratioCard);

  /* Cobros por método manual con barra proporcional y montos alineados */
  const methodsCard = el("article", "card section-block");
  methodsCard.appendChild(el("h2", "", "Cobros por método manual"));
  const totalMethodsMinor = Object.values(PAYMENT_METHOD).reduce(
    (sum, m) => sum + (report.byMethodMinor[m] || 0),
    0
  );

  const methodBars = el("div", "method-bars");
  for (const method of Object.values(PAYMENT_METHOD)) {
    const amountMinor = report.byMethodMinor[method] || 0;
    const pct = totalMethodsMinor > 0 ? Math.round((amountMinor / totalMethodsMinor) * 100) : 0;

    const row = el("div", "method-row");
    const top = el("div", "method-row__top");
    top.appendChild(el("span", "", `${PAYMENT_METHOD_LABELS[method]} (${pct}%)`));
    top.appendChild(el("span", "method-row__amount", formatCurrencyBob(amountMinor, symbol)));
    row.appendChild(top);

    const mTrack = el("div", "progress-track");
    const mFill = el("div", "progress-fill");
    mFill.style.width = `${pct}%`;
    mTrack.appendChild(mFill);
    row.appendChild(mTrack);

    methodBars.appendChild(row);
  }
  methodsCard.appendChild(methodBars);
  section.appendChild(methodsCard);

  /* Distribución por estado operativo */
  const statusCard = el("article", "card section-block");
  statusCard.appendChild(el("h2", "", "Reservas por estado"));
  const statusBars = el("div", "method-bars");
  const statusTotal = Object.values(report.statusCounts).reduce((sum, count) => sum + count, 0);
  for (const status of Object.values(RESERVATION_STATUS)) {
    const count = report.statusCounts[status] || 0;
    const pct = statusTotal > 0 ? Math.round((count / statusTotal) * 100) : 0;
    const row = el("div", "method-row");
    const top = el("div", "method-row__top");
    top.appendChild(el("span", "", `${RESERVATION_STATUS_LABELS[status]} (${pct}%)`));
    top.appendChild(el("span", "method-row__amount", String(count)));
    row.appendChild(top);
    const track = el("div", "progress-track");
    const fill = el("div", "progress-fill");
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    row.appendChild(track);
    statusBars.appendChild(row);
  }
  statusCard.appendChild(statusBars);
  section.appendChild(statusCard);

  /* Desglose por modalidad */
  const sportCard = el("article", "card section-block");
  sportCard.appendChild(el("h2", "", "Ocupación por modalidad"));
  const sportWrap = el("div", "table-scroll");
  const sportTable = el("table", "data-table");
  const sportThead = document.createElement("thead");
  const sportHeader = document.createElement("tr");
  for (const header of ["Modalidad", "Reservas activas", "Franjas reservadas", "Cobrado", "Por cobrar"]) {
    sportHeader.appendChild(el("th", "cell-nowrap", header));
  }
  sportThead.appendChild(sportHeader);
  sportTable.appendChild(sportThead);

  const sportTbody = document.createElement("tbody");
  for (const row of report.bySport) {
    const tr = document.createElement("tr");
    tr.appendChild(el("td", "", row.sportId));
    tr.appendChild(el("td", "num-tabular", String(row.reservationCount)));
    tr.appendChild(el("td", "num-tabular", String(row.reservedSlots)));
    tr.appendChild(el("td", "num-tabular", formatCurrencyBob(row.collectedMinor, symbol)));
    tr.appendChild(el("td", "num-tabular", formatCurrencyBob(row.pendingMinor, symbol)));
    sportTbody.appendChild(tr);
  }
  sportTable.appendChild(sportTbody);
  sportWrap.appendChild(sportTable);
  sportCard.appendChild(sportWrap);
  section.appendChild(sportCard);

  /* Ocupación por cancha */
  const occWrap = el("div", "table-scroll");
  const occTable = el("table", "data-table");
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  for (const h of [
    "Cancha",
    "Reservas activas",
    "Franjas reservadas",
    "Ocupación",
    "Franjas bloqueadas",
    "Cobrado",
    "Por cobrar"
  ]) {
    hr.appendChild(el("th", "cell-nowrap", h));
  }
  thead.appendChild(hr);
  occTable.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const row of report.occupancyByCourt) {
    const tr = document.createElement("tr");
    tr.appendChild(el("td", "", `${row.courtName}${row.active ? "" : " (Inactiva)"}`));
    tr.appendChild(el("td", "num-tabular", String(row.reservationCount)));
    tr.appendChild(el("td", "num-tabular", String(row.reservedSlots)));
    tr.appendChild(el("td", "num-tabular", `${row.occupancyPct}%`));
    tr.appendChild(el("td", "num-tabular", String(row.blockedSlots)));
    tr.appendChild(el("td", "num-tabular", formatCurrencyBob(row.collectedMinor, symbol)));
    tr.appendChild(el("td", "num-tabular", formatCurrencyBob(row.pendingMinor, symbol)));
    tbody.appendChild(tr);
  }
  occTable.appendChild(tbody);
  occWrap.appendChild(occTable);
  section.appendChild(occWrap);

  container.appendChild(section);
}
