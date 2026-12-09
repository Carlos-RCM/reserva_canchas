/**
 * Punto de composición de la aplicación (Fase 0).
 */

import { loadInitialCatalog } from "./application/load-initial-catalog.js";
import { validateCatalogSnapshot } from "./domain/schema.js";
import { getTodayIsoInLaPaz } from "./infrastructure/clock.js";
import { fetchSeedJson } from "./infrastructure/seed-loader.js";
import { el } from "./presentation/components/status-legend.js";
import { createRouter } from "./presentation/router.js";
import { renderAvailabilitySeedView } from "./presentation/views/availability-seed-view.js";
import {
  renderAdminPreviewView,
  renderReportsPreviewView,
  renderReservationsPreviewView
} from "./presentation/views/phase-roadmap-views.js";

function setupMobileNavToggle() {
  const toggleBtn = document.getElementById("nav-toggle");
  const nav = document.getElementById("main-nav");
  if (!toggleBtn || !nav) return;

  toggleBtn.addEventListener("click", () => {
    const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
    toggleBtn.setAttribute("aria-expanded", String(!expanded));
    nav.classList.toggle("is-open", !expanded);
  });

  nav.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.matches("[data-route]")) {
      toggleBtn.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    }
  });
}

function renderErrors(feedbackContainer, errors) {
  feedbackContainer.replaceChildren();
  if (!errors || errors.length === 0) return;

  const box = el("div", "banner banner--error");
  box.setAttribute("role", "alert");
  box.appendChild(el("strong", "", "No se pudo cargar el catálogo inicial:"));
  const list = el("ul", "meta-list");
  for (const message of errors) {
    list.appendChild(el("li", "", message));
  }
  box.appendChild(list);
  feedbackContainer.appendChild(box);
}

async function bootstrap() {
  setupMobileNavToggle();

  const viewContainer = document.getElementById("app-view");
  const feedbackContainer = document.getElementById("app-feedback");
  const navElement = document.getElementById("main-nav");
  const venueTitle = document.getElementById("venue-title");
  const venueMeta = document.getElementById("venue-meta");

  const result = await loadInitialCatalog({
    loadSeed: () => fetchSeedJson("./data/datos.json"),
    validateSnapshot: validateCatalogSnapshot
  });

  if (!result.ok) {
    renderErrors(feedbackContainer, result.errors);
    viewContainer.replaceChildren(
      el(
        "p",
        "empty-state",
        "Sirve el proyecto con un servidor HTTP local (por ejemplo: python -m http.server 8080) y recarga la página."
      )
    );
    return;
  }

  const catalog = result.catalog;
  if (venueTitle) {
    venueTitle.textContent = catalog.venue.name;
  }
  if (venueMeta) {
    venueMeta.textContent = `${catalog.venue.city || "El Alto"} · Zona ${catalog.venue.timezone} · Moneda ${catalog.venue.currency} (${catalog.venue.currencySymbol || "Bs"})`;
  }

  const seedDefaultDate = catalog.reservations?.[0]?.date || getTodayIsoInLaPaz();

  const router = createRouter({
    navElement,
    onRouteChange(route) {
      if (route === "reservas") {
        renderReservationsPreviewView(viewContainer, catalog);
      } else if (route === "admin") {
        renderAdminPreviewView(viewContainer, catalog);
      } else if (route === "reportes") {
        renderReportsPreviewView(viewContainer);
      } else {
        renderAvailabilitySeedView(viewContainer, catalog, seedDefaultDate);
      }
    }
  });

  router.start();
}

bootstrap();
