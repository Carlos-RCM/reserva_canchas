import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import {
  GRID_SLOT_STATE,
  getWeekdayFromIsoDate,
  isValidIsoDate,
  parseTimeToMinutes,
  validateCatalogSnapshot
} from "../../src/domain/schema.js";
import { buildCourtSeedTimeline } from "../../src/domain/seed-preview.js";

async function loadSeedFixture() {
  const raw = await readFile(new URL("../../data/datos.json", import.meta.url), "utf8");
  return JSON.parse(raw);
}

test("utilidades de fecha y hora validan formato e intervalos correctamente", () => {
  assert.equal(parseTimeToMinutes("07:30"), 450);
  assert.equal(parseTimeToMinutes("24:00"), null);
  assert.equal(parseTimeToMinutes("7:30"), null);

  assert.equal(isValidIsoDate("2026-12-08"), true);
  assert.equal(isValidIsoDate("2026-02-30"), false);
  assert.equal(getWeekdayFromIsoDate("2026-12-08"), 2); // Martes
});

test("validateCatalogSnapshot acepta data/datos.json válido", async () => {
  const seed = await loadSeedFixture();
  const result = validateCatalogSnapshot(seed);
  assert.equal(result.valid, true, `Errores inesperados: ${result.errors.join("; ")}`);
  assert.equal(result.errors.length, 0);
});

test("validateCatalogSnapshot rechaza IDs duplicados y referencias inválidas", async () => {
  const seed = await loadSeedFixture();
  seed.courts.push({ ...seed.courts[0] });
  seed.reservations[0].sportId = "deporte-inexistente";

  const result = validateCatalogSnapshot(seed);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("id duplicado")));
  assert.ok(result.errors.some((e) => e.includes("sportId")));
});

test("validateCatalogSnapshot rechaza cancha polifuncional sin modalidades y horario invertido", async () => {
  const seed = await loadSeedFixture();
  seed.courts[0].sportIds = [];
  seed.reservations[0].startTime = "20:00";
  seed.reservations[0].endTime = "19:00";

  const result = validateCatalogSnapshot(seed);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("sportIds")));
  assert.ok(result.errors.some((e) => e.includes("debe ser anterior a endTime")));
});

test("validateCatalogSnapshot rechaza montos negativos o pago mayor al total", async () => {
  const seed = await loadSeedFixture();
  seed.pricingRules[0].priceMinor = -100;
  seed.reservations[0].paidMinor = seed.reservations[0].totalMinor + 1000;

  const result = validateCatalogSnapshot(seed);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("priceMinor")));
  assert.ok(result.errors.some((e) => e.includes("paidMinor")));
});

test("buildCourtSeedTimeline refleja estados Libre, Reservado, Bloqueado y Fijo", async () => {
  const seed = await loadSeedFixture();
  const court1 = seed.courts.find((c) => c.id === "cancha-1");
  const court2 = seed.courts.find((c) => c.id === "cancha-2");
  const court3 = seed.courts.find((c) => c.id === "cancha-3");

  const timeline1 = buildCourtSeedTimeline(seed, court1, "2026-12-08");
  const slot18 = timeline1.find((s) => s.startTime === "18:00");
  const slot19 = timeline1.find((s) => s.startTime === "19:00");
  const slot10 = timeline1.find((s) => s.startTime === "10:00");
  assert.equal(slot18.state, GRID_SLOT_STATE.RESERVED);
  assert.equal(slot19.state, GRID_SLOT_STATE.RESERVED);
  assert.equal(slot10.state, GRID_SLOT_STATE.FREE);

  const timeline2 = buildCourtSeedTimeline(seed, court2, "2026-12-08");
  const slot20 = timeline2.find((s) => s.startTime === "20:00");
  assert.equal(slot20.state, GRID_SLOT_STATE.FIXED);

  const timeline3 = buildCourtSeedTimeline(seed, court3, "2026-12-08");
  const slot15 = timeline3.find((s) => s.startTime === "15:00");
  assert.equal(slot15.state, GRID_SLOT_STATE.BLOCKED);
});
