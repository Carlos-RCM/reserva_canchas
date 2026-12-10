/**
 * Pantalla de presentación inicial con selección de perfil (Cliente / Administrador).
 * Nota: no implementa autenticación ni sesiones; la seguridad real se integrará con backend futuro.
 */

import { el } from "../components/status-legend.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createRoleSvg(paths) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

const ROLE_ICONS = {
  client: [
    "M3 5h18v14H3z",
    "M12 5v14",
    "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z"
  ],
  admin: [
    "M12 2 3 6v6c0 5.25 3.84 10.16 9 11 5.16-.84 9-5.75 9-11V6l-9-4z",
    "M9 12l2 2 4-4"
  ]
};

export function renderLandingView(container, catalog, { onSelectRole }) {
  container.replaceChildren();

  const section = el("section", "landing-screen");

  const hero = el("div", "landing-hero card");
  hero.appendChild(el("span", "badge badge--free", `${catalog.venue.city || "El Alto"} · Sistema de Reservas`));
  hero.appendChild(el("h1", "landing-hero__title", catalog.venue.name));
  hero.appendChild(
    el(
      "p",
      "landing-hero__subtitle",
      "Selecciona el espacio de trabajo que deseas utilizar. Las sesiones con autenticación se integrarán en una futura etapa con backend."
    )
  );

  const grid = el("div", "role-grid");

  const clientBtn = el("button", "role-card role-card--client");
  clientBtn.type = "button";
  const clientIcon = el("span", "role-card__icon");
  clientIcon.appendChild(createRoleSvg(ROLE_ICONS.client));
  clientBtn.appendChild(clientIcon);
  clientBtn.appendChild(el("span", "role-card__title", "Cliente"));
  clientBtn.appendChild(
    el(
      "span",
      "role-card__desc",
      "Consulta disponibilidad diaria o semanal, revisa las canchas polifuncionales, normas y tarifas, y solicita tu reserva puntual."
    )
  );
  clientBtn.appendChild(el("span", "role-card__cta", "Ingresar como Cliente →"));
  clientBtn.addEventListener("click", () => onSelectRole("client"));

  const adminBtn = el("button", "role-card role-card--admin");
  adminBtn.type = "button";
  const adminIcon = el("span", "role-card__icon role-card__icon--admin");
  adminIcon.appendChild(createRoleSvg(ROLE_ICONS.admin));
  adminBtn.appendChild(adminIcon);
  adminBtn.appendChild(el("span", "role-card__title", "Administrador"));
  adminBtn.appendChild(
    el(
      "span",
      "role-card__desc",
      "Gestiona reservas, historial, turnos fijos, pagos manuales, canchas, tarifas, bloqueos climáticos, respaldos JSON y reportes."
    )
  );
  adminBtn.appendChild(el("span", "role-card__cta", "Ingresar como Administrador →"));
  adminBtn.addEventListener("click", () => onSelectRole("admin"));

  grid.appendChild(clientBtn);
  grid.appendChild(adminBtn);

  hero.appendChild(grid);
  hero.appendChild(
    el(
      "p",
      "landing-hero__note",
      "Acceso directo sin contraseña en esta versión frontend local (sin backend)."
    )
  );

  section.appendChild(hero);
  container.appendChild(section);
}
