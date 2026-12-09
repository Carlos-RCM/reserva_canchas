/**
 * Vista de Fase 0: catálogo de canchas polifuncionales, normas, tarifas demo y grilla semilla.
 */

import { buildCourtSeedTimeline } from "../../domain/seed-preview.js";
import { formatCurrencyBob } from "../../infrastructure/clock.js";
import {
  PRICING_TYPE_LABELS,
  SLOT_STATE_META,
  createStatusLegend,
  el
} from "../components/status-legend.js";

function findSportName(sports, sportId) {
  const found = (sports || []).find((s) => s.id === sportId);
  return found ? found.name : sportId;
}

function getRulesForCourt(catalog, court) {
  return (catalog.usageRules || []).filter(
    (rule) =>
      (rule.courtId === null || rule.courtId === court.id) &&
      (!rule.surface || rule.surface === court.surface) &&
      (!rule.sportId || court.sportIds.includes(rule.sportId))
  );
}

function getPricingForCourt(catalog, court) {
  return (catalog.pricingRules || []).filter(
    (price) => price.active && price.courtId === court.id
  );
}

function buildCourtCard(catalog, court) {
  const card = el("article", "card");
  card.appendChild(el("h3", "", court.name));

  const statusBadge = el(
    "span",
    `badge ${court.active ? "badge--free" : "badge--blocked"}`,
    court.active ? "Activa" : "Inactiva"
  );
  card.appendChild(statusBadge);

  card.appendChild(
    el(
      "p",
      "section-lead",
      `${court.surface} · Capacidad base: ${court.capacity} personas · Horario: ${court.openingHours.start}–${court.openingHours.end}`
    )
  );
  if (court.description) {
    card.appendChild(el("p", "", court.description));
  }

  const sportsLabel = el("p", "field-label", "Modalidades habilitadas:");
  card.appendChild(sportsLabel);
  const tagList = el("ul", "tag-list");
  for (const sid of court.sportIds) {
    tagList.appendChild(el("li", "tag", findSportName(catalog.sports, sid)));
  }
  card.appendChild(tagList);

  const pricing = getPricingForCourt(catalog, court);
  if (pricing.length > 0) {
    card.appendChild(el("p", "field-label", "Tarifas referenciales (demo editables):"));
    const priceList = el("ul", "meta-list");
    for (const p of pricing) {
      const typeText = PRICING_TYPE_LABELS[p.type] || p.type;
      const amount = formatCurrencyBob(p.priceMinor, catalog.venue.currencySymbol || "Bs");
      priceList.appendChild(
        el("li", "", `${typeText} (${p.startTime}–${p.endTime}): ${amount}`)
      );
    }
    card.appendChild(priceList);
  }

  const rules = getRulesForCourt(catalog, court);
  if (rules.length > 0) {
    card.appendChild(el("p", "field-label", "Normas de uso aplicables:"));
    const rulesList = el("ul", "meta-list");
    for (const r of rules) {
      rulesList.appendChild(
        el(
          "li",
          "",
          `${findSportName(catalog.sports, r.sportId)}: ${r.allowedFootwear} Máx. ${r.maxCapacity} personas. Balón: ${r.ballType}.`
        )
      );
    }
    card.appendChild(rulesList);
  }

  return card;
}

function buildScheduleTable(catalog, selectedDate, selectedCourtId) {
  const wrapper = el("div", "table-scroll");
  const visibleCourts = (catalog.courts || []).filter(
    (c) => selectedCourtId === "ALL" || c.id === selectedCourtId
  );

  if (visibleCourts.length === 0) {
    wrapper.appendChild(el("p", "empty-state", "No hay canchas para el filtro seleccionado."));
    return wrapper;
  }

  const timelines = visibleCourts.map((court) => ({
    court,
    slots: buildCourtSeedTimeline(catalog, court, selectedDate)
  }));

  const slotHours = Array.from(
    new Set(
      timelines.flatMap((entry) => entry.slots.map((s) => `${s.startTime}–${s.endTime}`))
    )
  ).sort();

  const table = el("table", "data-table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  headRow.appendChild(el("th", "", "Franja horaria"));
  for (const entry of timelines) {
    headRow.appendChild(el("th", "", entry.court.name));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const range of slotHours) {
    const [startTime, endTime] = range.split("–");
    const row = document.createElement("tr");
    row.appendChild(el("th", "", range));

    for (const entry of timelines) {
      const cell = document.createElement("td");
      const slot = entry.slots.find(
        (s) => s.startTime === startTime && s.endTime === endTime
      );
      if (!slot) {
        cell.appendChild(el("span", "slot-detail", "Fuera de horario"));
      } else {
        const meta = SLOT_STATE_META[slot.state] || SLOT_STATE_META.FREE;
        const container = el("div", "slot-cell");
        container.appendChild(el("span", `badge ${meta.badgeClass}`, meta.label));
        container.appendChild(el("span", "slot-detail", slot.detail));
        cell.appendChild(container);
      }
      row.appendChild(cell);
    }

    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  wrapper.appendChild(table);
  return wrapper;
}

export function renderAvailabilitySeedView(container, catalog, initialDate) {
  container.replaceChildren();

  const introSection = el("section", "section-block");
  introSection.appendChild(el("h1", "section-title", "Disponibilidad y Canchas (Grilla Semilla)"));
  introSection.appendChild(
    el(
      "p",
      "section-lead",
      "Vista base de Fase 0 en modo solo lectura. La creación de reservas, aceptación de normas y cálculo interactivo de pagos se habilitarán en Fase 1."
    )
  );

  if (catalog.isDemoData) {
    const demoBanner = el("div", "banner banner--warn");
    demoBanner.textContent = `${catalog.demoNotice} Anticipo configurado demo: ${catalog.venue.advancePercentage}%.`;
    introSection.appendChild(demoBanner);
  }

  const toolbar = el("div", "toolbar");

  const dateGroup = el("div", "field-group");
  const dateLabel = el("label", "field-label", "Fecha de consulta");
  dateLabel.setAttribute("for", "seed-date-input");
  const dateInput = el("input", "field-control");
  dateInput.type = "date";
  dateInput.id = "seed-date-input";
  dateInput.value = initialDate;
  dateGroup.appendChild(dateLabel);
  dateGroup.appendChild(dateInput);

  const courtGroup = el("div", "field-group");
  const courtLabel = el("label", "field-label", "Cancha");
  courtLabel.setAttribute("for", "seed-court-select");
  const courtSelect = el("select", "field-control");
  courtSelect.id = "seed-court-select";
  const allOption = el("option", "", "Todas las canchas");
  allOption.value = "ALL";
  courtSelect.appendChild(allOption);
  for (const court of catalog.courts || []) {
    const option = el("option", "", court.name);
    option.value = court.id;
    courtSelect.appendChild(option);
  }
  courtGroup.appendChild(courtLabel);
  courtGroup.appendChild(courtSelect);

  toolbar.appendChild(dateGroup);
  toolbar.appendChild(courtGroup);
  introSection.appendChild(toolbar);
  introSection.appendChild(createStatusLegend());

  const gridMount = el("div", "");
  function refreshTable() {
    gridMount.replaceChildren(
      buildScheduleTable(catalog, dateInput.value || initialDate, courtSelect.value)
    );
  }
  dateInput.addEventListener("change", refreshTable);
  courtSelect.addEventListener("change", refreshTable);
  refreshTable();

  introSection.appendChild(gridMount);
  container.appendChild(introSection);

  const courtsSection = el("section", "section-block");
  courtsSection.appendChild(el("h2", "section-title", "Canchas polifuncionales registradas"));
  courtsSection.appendChild(
    el(
      "p",
      "section-lead",
      "Cada cancha admite una o varias modalidades con sus propias tarifas y normas de uso."
    )
  );
  const cardsGrid = el("div", "cards-grid");
  for (const court of catalog.courts || []) {
    cardsGrid.appendChild(buildCourtCard(catalog, court));
  }
  courtsSection.appendChild(cardsGrid);
  container.appendChild(courtsSection);
}
