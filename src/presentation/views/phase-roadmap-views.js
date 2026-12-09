/**
 * Vistas informativas de Fase 0 para secciones que se implementarán en Fase 1 y posteriores.
 */

import { formatCurrencyBob } from "../../infrastructure/clock.js";
import {
  PAYMENT_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  el
} from "../components/status-legend.js";

function findName(list, id) {
  const item = (list || []).find((entry) => entry.id === id);
  return item ? item.name : id;
}

export function renderReservationsPreviewView(container, catalog) {
  container.replaceChildren();

  const section = el("section", "section-block");
  section.appendChild(el("h1", "section-title", "Reservas y Turnos Fijos"));
  section.appendChild(
    el(
      "p",
      "section-lead",
      "El flujo interactivo de reserva puntual, aceptación explícita de normas y registro de pagos se implementará en Fase 1. Los turnos fijos completos con excepciones llegarán en Fase 2."
    )
  );

  const tableWrap = el("div", "table-scroll");
  const table = el("table", "data-table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const header of [
    "Código",
    "Fecha y horario",
    "Cancha / Modalidad",
    "Cliente (Demo)",
    "Estado reserva",
    "Pago / Saldo"
  ]) {
    headRow.appendChild(el("th", "", header));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  const symbol = catalog.venue?.currencySymbol || "Bs";
  for (const res of catalog.reservations || []) {
    const row = document.createElement("tr");
    row.appendChild(el("td", "", res.id));
    row.appendChild(el("td", "", `${res.date} · ${res.startTime}–${res.endTime}`));
    row.appendChild(
      el(
        "td",
        "",
        `${findName(catalog.courts, res.courtId)} (${findName(catalog.sports, res.sportId)})`
      )
    );
    row.appendChild(el("td", "", `${res.customer.name} · ${res.customer.phone}`));
    row.appendChild(el("td", "", RESERVATION_STATUS_LABELS[res.status] || res.status));
    const balanceMinor = res.totalMinor - res.paidMinor;
    row.appendChild(
      el(
        "td",
        "",
        `${PAYMENT_STATUS_LABELS[res.paymentStatus] || res.paymentStatus} · Total ${formatCurrencyBob(res.totalMinor, symbol)} · Saldo ${formatCurrencyBob(balanceMinor, symbol)}`
      )
    );
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  tableWrap.appendChild(table);
  section.appendChild(tableWrap);
  container.appendChild(section);
}

export function renderAdminPreviewView(container, catalog) {
  container.replaceChildren();

  const section = el("section", "section-block");
  section.appendChild(el("h1", "section-title", "Panel de Administración"));
  section.appendChild(
    el(
      "p",
      "section-lead",
      "En Fase 1 se habilitarán los formularios de administración de canchas, modalidades, tarifas, reglas de uso, bloqueos, registro manual de pagos y respaldo JSON. El acceso local no equivale a autenticación segura."
    )
  );

  const cards = el("div", "cards-grid");

  const configCard = el("article", "card");
  configCard.appendChild(el("h2", "", "Configuración vigente (solo lectura)"));
  const list = el("ul", "meta-list");
  list.appendChild(el("li", "", `Predio: ${catalog.venue.name}`));
  list.appendChild(el("li", "", `Zona horaria: ${catalog.venue.timezone}`));
  list.appendChild(
    el(
      "li",
      "",
      `Horario general: ${catalog.venue.businessHours.start}–${catalog.venue.businessHours.end}`
    )
  );
  list.appendChild(
    el("li", "", `Anticipo configurable (demo): ${catalog.venue.advancePercentage}%`)
  );
  list.appendChild(
    el("li", "", `Canchas en semilla: ${(catalog.courts || []).length}`)
  );
  configCard.appendChild(list);

  const roadmapCard = el("article", "card");
  roadmapCard.appendChild(el("h2", "", "Capacidades planificadas Fase 1"));
  const roadmapList = el("ul", "meta-list");
  roadmapList.appendChild(el("li", "", "Alta, edición y desactivación de canchas polifuncionales."));
  roadmapList.appendChild(el("li", "", "Edición de tarifas diurnas, nocturnas y promocionales."));
  roadmapList.appendChild(el("li", "", "Bloqueos por mantenimiento, lluvia, granizo o frío."));
  roadmapList.appendChild(el("li", "", "Exportación e importación JSON con validación previa."));
  roadmapCard.appendChild(roadmapList);

  cards.appendChild(configCard);
  cards.appendChild(roadmapCard);
  section.appendChild(cards);
  container.appendChild(section);
}

export function renderReportsPreviewView(container) {
  container.replaceChildren();

  const section = el("section", "section-block");
  section.appendChild(el("h1", "section-title", "Reportes Operativos y Financieros"));
  section.appendChild(
    el(
      "p",
      "section-lead",
      "En Fase 1 se incorporarán los reportes básicos de ocupación, ingresos cobrados (efectivo/transferencia/QR manual) y saldos por cobrar, y en Fase 3 las métricas completas y exportaciones."
    )
  );

  const card = el("article", "card");
  card.appendChild(el("h2", "", "Alcance previsto"));
  const list = el("ul", "meta-list");
  list.appendChild(el("li", "", "Ocupación por cancha, modalidad y rango de fechas (Fase 1 / Fase 3)."));
  list.appendChild(el("li", "", "Ingresos cobrados separados por método manual de pago (Fase 1)."));
  list.appendChild(el("li", "", "Saldos pendientes por cobrar de reservas activas (Fase 1)."));
  card.appendChild(list);
  section.appendChild(card);

  container.appendChild(section);
}
