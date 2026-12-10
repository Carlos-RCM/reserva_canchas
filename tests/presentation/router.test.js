import assert from "node:assert/strict";
import test from "node:test";
import {
  ROLE_ALLOWED_ROUTES,
  ROLE_DEFAULT_ROUTE,
  inferRoleForRoute,
  normalizeRoute,
  resolveRouteForRole
} from "../../src/presentation/router.js";

test("router inicia por defecto en pantalla de bienvenida #inicio", () => {
  assert.equal(normalizeRoute(""), "inicio");
  assert.equal(normalizeRoute("#/desconocida"), "inicio");
  assert.equal(normalizeRoute("#/reportes"), "reportes");
});

test("router separa rutas permitidas entre Cliente y Administrador", () => {
  assert.deepEqual(ROLE_ALLOWED_ROUTES.client, ["disponibilidad"]);
  assert.deepEqual(ROLE_ALLOWED_ROUTES.admin, ["reservas", "admin", "reportes"]);
  assert.equal(ROLE_DEFAULT_ROUTE.client, "disponibilidad");
  assert.equal(ROLE_DEFAULT_ROUTE.admin, "admin");

  assert.equal(inferRoleForRoute("disponibilidad"), "client");
  assert.equal(inferRoleForRoute("reservas"), "admin");
  assert.equal(inferRoleForRoute("admin"), "admin");
  assert.equal(inferRoleForRoute("reportes"), "admin");
  assert.equal(inferRoleForRoute("inicio"), null);

  // Cliente no puede acceder a pantallas administrativas
  assert.equal(resolveRouteForRole("disponibilidad", "client"), "disponibilidad");
  assert.equal(resolveRouteForRole("admin", "client"), "disponibilidad");
  assert.equal(resolveRouteForRole("reservas", "client"), "disponibilidad");
  assert.equal(resolveRouteForRole("reportes", "client"), "disponibilidad");

  // Administrador accede solo a pantallas administrativas
  assert.equal(resolveRouteForRole("reservas", "admin"), "reservas");
  assert.equal(resolveRouteForRole("admin", "admin"), "admin");
  assert.equal(resolveRouteForRole("reportes", "admin"), "reportes");
  assert.equal(resolveRouteForRole("disponibilidad", "admin"), "admin");

  // Volver a inicio siempre permitido
  assert.equal(resolveRouteForRole("inicio", "client"), "inicio");
  assert.equal(resolveRouteForRole("inicio", "admin"), "inicio");
});
