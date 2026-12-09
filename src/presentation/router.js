/**
 * Enrutador hash accesible para las vistas de Fase 0.
 */

const VALID_ROUTES = new Set(["disponibilidad", "reservas", "admin", "reportes"]);
const DEFAULT_ROUTE = "disponibilidad";

export function normalizeRoute(hashValue) {
  const cleaned = String(hashValue || "")
    .replace(/^#\/?/, "")
    .trim()
    .toLowerCase();
  return VALID_ROUTES.has(cleaned) ? cleaned : DEFAULT_ROUTE;
}

export function createRouter({ navElement, onRouteChange }) {
  function syncNavLinks(activeRoute) {
    const links = navElement.querySelectorAll("[data-route]");
    for (const link of links) {
      const isCurrent = link.getAttribute("data-route") === activeRoute;
      if (isCurrent) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function handleNavigation() {
    const route = normalizeRoute(window.location.hash);
    syncNavLinks(route);
    onRouteChange(route);
  }

  function start() {
    window.addEventListener("hashchange", handleNavigation);
    handleNavigation();
  }

  return { start };
}
