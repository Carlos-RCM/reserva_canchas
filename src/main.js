/**
 * Punto de composición de la aplicación (Fase 1).
 */

import { createCatalogStore } from "./application/catalog-store.js";
import { loadInitialCatalog } from "./application/load-initial-catalog.js";
import { validateCatalogSnapshot } from "./domain/schema.js";
import { getNowIsoInLaPaz } from "./infrastructure/clock.js";
import { fetchSeedJson } from "./infrastructure/seed-loader.js";
import { createLocalStorageRepository } from "./infrastructure/storage-repository.js";
import { createModalManager } from "./presentation/components/modal.js";
import {
  createMessageBanner,
  createPrintableReceiptCard,
  el
} from "./presentation/components/status-legend.js";
import { createRouter } from "./presentation/router.js";
import { renderAdminView } from "./presentation/views/admin-view.js";
import { renderAvailabilityView } from "./presentation/views/availability-view.js?v=la-paz-gallery";
import { renderReportsView } from "./presentation/views/reports-view.js";
import { renderReservationsView } from "./presentation/views/reservations-view.js";

function setupMobileNavToggle() {
  const toggleBtn = document.getElementById("nav-toggle");
  const nav = document.getElementById("main-nav");
  if (!toggleBtn || !nav) return;

  toggleBtn.addEventListener("click", () => {
    const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
    const nextExpanded = !expanded;
    toggleBtn.setAttribute("aria-expanded", String(nextExpanded));
    toggleBtn.setAttribute("aria-label", nextExpanded ? "Cerrar menú principal" : "Abrir menú principal");
    nav.classList.toggle("is-open", nextExpanded);
  });

  nav.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.matches("[data-route]")) {
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.setAttribute("aria-label", "Abrir menú principal");
      nav.classList.remove("is-open");
    }
  });
}

async function bootstrap() {
  setupMobileNavToggle();

  const viewContainer = document.getElementById("app-view");
  const feedbackContainer = document.getElementById("app-feedback");
  const navElement = document.getElementById("main-nav");
  const venueTitle = document.getElementById("venue-title");
  const venueMeta = document.getElementById("venue-meta");
  const headerReceiptBtn = document.getElementById("header-receipt-btn");
  const modal = createModalManager(document.getElementById("app-modal"));

  const seedResult = await loadInitialCatalog({
    loadSeed: () => fetchSeedJson("./data/datos.json"),
    validateSnapshot: validateCatalogSnapshot
  });

  if (!seedResult.ok) {
    feedbackContainer.replaceChildren(
      createMessageBanner("error", "No se pudo cargar data/datos.json:", seedResult.errors)
    );
    viewContainer.replaceChildren(
      el(
        "p",
        "empty-state",
        "Sirve el proyecto con un servidor HTTP local (por ejemplo: python -m http.server 8080) y recarga la página."
      )
    );
    return;
  }

  const repository = createLocalStorageRepository({
    fallbackCatalog: seedResult.catalog,
    validateSnapshot: validateCatalogSnapshot
  });

  const store = createCatalogStore({
    repository,
    clock: { nowIso: () => getNowIsoInLaPaz() }
  });

  const uiState = {
    gridDate: seedResult.catalog.reservations?.[0]?.date || "",
    gridCourtFilter: "ALL",
    filterCourt: "ALL",
    filterStatus: "ALL",
    repCourt: "ALL",
    lastReceipt: null
  };

  function openReceiptModal(reservation) {
    if (!reservation) return;
    const { catalog } = store.getState();
    const latest =
      (catalog.reservations || []).find((r) => r.id === reservation.id) || reservation;
    modal.open({
      title: `Comprobante de reserva · ${latest.id}`,
      subtitle: catalog.venue.name,
      renderContent(body, { close }) {
        body.appendChild(createPrintableReceiptCard(catalog, latest, close));
      }
    });
  }

  function syncHeaderReceiptButton() {
    if (!headerReceiptBtn) return;
    if (uiState.lastReceipt) {
      headerReceiptBtn.hidden = false;
      headerReceiptBtn.textContent = "Último comprobante";
    } else {
      headerReceiptBtn.hidden = true;
    }
  }

  if (headerReceiptBtn) {
    headerReceiptBtn.addEventListener("click", () => {
      openReceiptModal(uiState.lastReceipt);
    });
  }

  function setLastReceipt(reservation) {
    uiState.lastReceipt = reservation;
    syncHeaderReceiptButton();
  }

  let currentRoute = "disponibilidad";
  const context = {
    uiState,
    modal,
    openReceiptModal,
    setLastReceipt
  };

  function syncHeader(catalog) {
    if (venueTitle) venueTitle.textContent = catalog.venue.name;
    if (venueMeta) {
      venueMeta.textContent = `${catalog.venue.city || "El Alto"} · Zona ${catalog.venue.timezone} · Moneda ${catalog.venue.currency} (${catalog.venue.currencySymbol || "Bs"})`;
    }
    syncHeaderReceiptButton();
  }

  function renderCurrentRoute() {
    const state = store.getState();
    syncHeader(state.catalog);
    if (state.warning) {
      feedbackContainer.replaceChildren(createMessageBanner("warn", "Aviso localStorage:", [state.warning]));
    } else {
      feedbackContainer.replaceChildren();
    }

    if (currentRoute === "reservas") {
      renderReservationsView(viewContainer, store, context);
    } else if (currentRoute === "admin") {
      renderAdminView(viewContainer, store, context);
    } else if (currentRoute === "reportes") {
      renderReportsView(viewContainer, store, uiState);
    } else {
      renderAvailabilityView(viewContainer, store, context);
    }
  }

  store.subscribe(() => renderCurrentRoute());

  const router = createRouter({
    navElement,
    onRouteChange(route) {
      currentRoute = route;
      renderCurrentRoute();
    }
  });

  router.start();
}

bootstrap();
