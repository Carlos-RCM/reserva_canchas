import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createCatalogStore } from "../../src/application/catalog-store.js";
import { validateCatalogSnapshot } from "../../src/domain/schema.js";
import {
  exportCatalogBackup,
  exportReportCsv,
  validateBackupImport
} from "../../src/infrastructure/backup.js";
import { createLocalStorageRepository } from "../../src/infrastructure/storage-repository.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    }
  };
}

async function loadSeed() {
  const raw = await readFile(new URL("../../data/datos.json", import.meta.url), "utf8");
  return JSON.parse(raw);
}

test("localStorage persiste cambios al recargar y se recupera de datos corruptos", async () => {
  const seed = await loadSeed();
  const storage = createMemoryStorage();

  const repo1 = createLocalStorageRepository({
    storage,
    fallbackCatalog: seed,
    validateSnapshot: validateCatalogSnapshot
  });
  const store1 = createCatalogStore({
    repository: repo1,
    clock: { nowIso: () => "2026-12-09T10:00:00-04:00" }
  });

  const quote = store1.quoteReservation({
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-09",
    startTime: "18:00",
    endTime: "19:00"
  });
  const created = store1.createReservation({
    id: "res-persist-1",
    courtId: "cancha-1",
    sportId: "futbol-7",
    date: "2026-12-09",
    startTime: "18:00",
    endTime: "19:00",
    customerName: "Cliente Persistente",
    customerPhone: "72222222",
    acceptedRules: true,
    acceptedRuleIds: quote.rules.map((r) => r.id)
  });
  assert.equal(created.ok, true);

  // Simular recarga con el mismo storage
  const repo2 = createLocalStorageRepository({
    storage,
    fallbackCatalog: seed,
    validateSnapshot: validateCatalogSnapshot
  });
  const loaded2 = repo2.load();
  assert.equal(loaded2.source, "localStorage");
  assert.ok(loaded2.catalog.reservations.some((r) => r.id === "res-persist-1"));

  // Corromper storage manualmente y verificar recuperación sin excepción
  storage.setItem("reserva_canchas_el_alto_v1", "{ corrupto");
  const recovered = repo2.load();
  assert.equal(recovered.source, "seed-recovered");
  assert.ok(recovered.warning.includes("corruptos"));
});

test("backup JSON rechaza archivo corrupto o con solapamientos sin perder estado vigente", async () => {
  const seed = await loadSeed();
  const storage = createMemoryStorage();
  const repo = createLocalStorageRepository({
    storage,
    fallbackCatalog: seed,
    validateSnapshot: validateCatalogSnapshot
  });
  const store = createCatalogStore({
    repository: repo,
    clock: { nowIso: () => "2026-12-09T10:00:00-04:00" }
  });

  const validJson = exportCatalogBackup(store.getState().catalog, "2026-12-09T10:00:00-04:00");
  const validPreview = validateBackupImport(validJson, validateCatalogSnapshot);
  assert.equal(validPreview.ok, true);
  assert.equal(validPreview.summary.courtsCount, 3);

  // Archivo corrupto rechazado
  const corruptPreview = store.previewImportJson("{ roto");
  assert.equal(corruptPreview.ok, false);

  // Archivo con solapamiento interno rechazado
  const conflicting = JSON.parse(validJson);
  conflicting.reservations.push({
    ...conflicting.reservations[0],
    id: "res-conflicto-dup"
  });
  const conflictPreview = store.previewImportJson(JSON.stringify(conflicting));
  assert.equal(conflictPreview.ok, false);
  assert.ok(conflictPreview.errors.some((e) => e.includes("Conflicto")));

  // Versión incompatible rechazada
  const wrongVersion = JSON.parse(validJson);
  wrongVersion.schemaVersion = "0.9.0";
  const versionPreview = store.previewImportJson(JSON.stringify(wrongVersion));
  assert.equal(versionPreview.ok, false);
  assert.ok(versionPreview.errors.some((e) => e.includes("schemaVersion")));

  // El catálogo vigente permanece intacto
  assert.equal(store.getState().catalog.reservations.length, 3);
});

test("importación rechaza excepciones recurrentes fuera de vigencia o día", async () => {
  const seed = await loadSeed();
  const storage = createMemoryStorage();
  const repo = createLocalStorageRepository({
    storage,
    fallbackCatalog: seed,
    validateSnapshot: validateCatalogSnapshot
  });
  const store = createCatalogStore({ repository: repo, clock: { nowIso: () => "2026-12-09T10:00:00-04:00" } });
  const candidate = structuredClone(store.getState().catalog);
  candidate.recurringBookings[0].exceptions = ["2026-12-09"];

  const preview = store.previewImportJson(JSON.stringify(candidate));
  assert.equal(preview.ok, false);
  assert.ok(preview.errors.some((e) => e.includes("excepción") || e.includes("excepciones")));
});

test("importación rechaza recurrencias solapadas y pagos inconsistentes", async () => {
  const seed = await loadSeed();
  const storage = createMemoryStorage();
  const repo = createLocalStorageRepository({
    storage,
    fallbackCatalog: seed,
    validateSnapshot: validateCatalogSnapshot
  });
  const store = createCatalogStore({ repository: repo, clock: { nowIso: () => "2026-12-09T10:00:00-04:00" } });

  const overlapping = structuredClone(store.getState().catalog);
  overlapping.recurringBookings.push({
    ...structuredClone(overlapping.recurringBookings[0]),
    id: "fijo-conflicto",
    customer: { name: "Otro turno", phone: "70000000" }
  });
  const recurringPreview = store.previewImportJson(JSON.stringify(overlapping));
  assert.equal(recurringPreview.ok, false);
  assert.ok(recurringPreview.errors.some((e) => e.includes("turnos fijos") || e.includes("turno fijo") || e.includes("RECURRING")));

  const inconsistentPayments = structuredClone(store.getState().catalog);
  inconsistentPayments.payments.push({
    id: "pago-inconsistente",
    reservationId: "res-demo-002",
    amountMinor: 1000,
    method: "CASH",
    registeredAt: "2026-12-09T10:00:00-04:00",
    note: "Prueba de integridad"
  });
  const paymentPreview = store.previewImportJson(JSON.stringify(inconsistentPayments));
  assert.equal(paymentPreview.ok, false);
  assert.ok(paymentPreview.errors.some((e) => e.includes("pagado") || e.includes("pagos")));
});

test("exportación CSV genera un archivo UTF-8 con filtros y métricas", async () => {
  const seed = await loadSeed();
  const storage = createMemoryStorage();
  const repo = createLocalStorageRepository({
    storage,
    fallbackCatalog: seed,
    validateSnapshot: validateCatalogSnapshot
  });
  const store = createCatalogStore({
    repository: repo,
    clock: { nowIso: () => "2026-12-09T10:00:00-04:00" }
  });

  const filters = { dateFrom: "2026-12-08", dateTo: "2026-12-08", courtId: "ALL" };
  const report = store.getReports(filters);
  const csv = exportReportCsv(report, filters);
  const csvFromStore = store.exportReportCsvForFilters(filters);

  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("Filtro"));
  assert.ok(csv.includes("2026-12-08"));
  assert.ok(csv.includes("Cancha"));
  assert.ok(csv.includes("Modalidad"));
  assert.ok(csv.includes("400"));
  assert.equal(csvFromStore, csv);
});
