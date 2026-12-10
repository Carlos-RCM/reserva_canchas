/**
 * Enrutador hash accesible con separación de vistas por perfil (Cliente / Administrador).
 */

const VALID_ROUTES = new Set(["inicio", "disponibilidad", "reservas", "admin", "reportes"]);
const DEFAULT_ROUTE = "inicio";

export const ROLE_ALLOWED_ROUTES = Object.freeze({
  client: ["disponibilidad"],
  admin: ["reservas", "admin", "reportes"]
});

export const ROLE_DEFAULT_ROUTE = Object.freeze({
  client: "disponibilidad",
  admin: "admin"
});

export function normalizeRoute(hashValue) {
  const cleaned = String(hashValue || "")
    .replace(/^#\/?/, "")
    .trim()
    .toLowerCase();
  return VALID_ROUTES.has(cleaned) ? cleaned : DEFAULT_ROUTE;
}

export function inferRoleForRoute(route) {
  if (ROLE_ALLOWED_ROUTES.client.includes(route)) return "client";
  if (ROLE_ALLOWED_ROUTES.admin.includes(route)) return "admin";
  return null;
}

export function resolveRouteForRole(requestedRoute, activeRole) {
  if (requestedRoute === "inicio") {
    return "inicio";
  }
  if (!activeRole) {
    return inferRoleForRoute(requestedRoute) ? requestedRoute : "inicio";
  }
  const allowed = ROLE_ALLOWED_ROUTES[activeRole] || [];
  if (allowed.includes(requestedRoute)) {
    return requestedRoute;
  }
  return ROLE_DEFAULT_ROUTE[activeRole] || "inicio";
}

export function createRouter({ navElement, getActiveRole, setActiveRole, onRouteChange }) {
  function syncNavLinks(activeRoute, activeRole) {
    const links = navElement.querySelectorAll("[data-route]");
    const allowed = activeRole ? ROLE_ALLOWED_ROUTES[activeRole] || [] : [];

    for (const link of links) {
      const route = link.getAttribute("data-route");
      const isVisible = activeRoute !== "inicio" && allowed.includes(route);
      link.hidden = !isVisible;

      const isCurrent = isVisible && route === activeRoute;
      if (isCurrent) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function handleNavigation() {
    const requested = normalizeRoute(window.location.hash);
    let role = getActiveRole();

    if (requested === "inicio") {
      if (role !== null) {
        setActiveRole(null);
        role = null;
      }
      syncNavLinks("inicio", null);
      onRouteChange("inicio", null);
      return;
    }

    if (!role) {
      const inferred = inferRoleForRoute(requested);
      if (inferred) {
        setActiveRole(inferred);
        role = inferred;
      }
    }

    const resolved = resolveRouteForRole(requested, role);
    if (resolved !== requested) {
      window.location.hash = `#${resolved}`;
      return;
    }

    syncNavLinks(resolved, role);
    onRouteChange(resolved, role);
  }

  function navigateTo(route) {
    window.location.hash = `#${route}`;
  }

  function start() {
    window.addEventListener("hashchange", handleNavigation);
    handleNavigation();
  }

  return { start, navigateTo };
}
