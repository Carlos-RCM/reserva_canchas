import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { loadInitialCatalog } from "../../src/application/load-initial-catalog.js";
import { validateCatalogSnapshot } from "../../src/domain/schema.js";
import { formatCurrencyBob, getTodayIsoInLaPaz } from "../../src/infrastructure/clock.js";
import { parseSeedJson } from "../../src/infrastructure/seed-loader.js";

test("parseSeedJson detecta JSON corrupto sin lanzar excepciones", () => {
  const parsed = parseSeedJson("{ json corrupto");
  assert.equal(parsed.ok, false);
  assert.equal(parsed.data, null);
  assert.ok(parsed.error.includes("JSON inválido"));
});

test("loadInitialCatalog carga y valida data/datos.json correctamente", async () => {
  const raw = await readFile(new URL("../../data/datos.json", import.meta.url), "utf8");
  const result = await loadInitialCatalog({
    loadSeed: async () => parseSeedJson(raw),
    validateSnapshot: validateCatalogSnapshot
  });

  assert.equal(result.ok, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.catalog.venue.timezone, "America/La_Paz");
  assert.equal(result.catalog.venue.currency, "BOB");
});

test("clock formatea moneda BOB y fecha ISO en America/La_Paz", () => {
  assert.equal(formatCurrencyBob(14000, "Bs"), "Bs 140.00");
  assert.equal(formatCurrencyBob(4200), "Bs 42.00");

  const iso = getTodayIsoInLaPaz(new Date("2026-12-08T23:55:00Z"));
  assert.equal(iso, "2026-12-08");
});
