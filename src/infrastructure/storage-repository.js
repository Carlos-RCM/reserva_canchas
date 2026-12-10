/**
 * Repositorio localStorage con validación de esquema y recuperación segura ante datos corruptos.
 */

export const STORAGE_KEY = "reserva_canchas_el_alto_v1";

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function createLocalStorageRepository({
  storage = typeof window !== "undefined" ? window.localStorage : null,
  storageKey = STORAGE_KEY,
  fallbackCatalog,
  validateSnapshot
}) {
  function load() {
    if (!storage) {
      return {
        catalog: deepClone(fallbackCatalog),
        source: "seed",
        warning: "localStorage no disponible en este entorno; los cambios no persistirán al recargar."
      };
    }

    let raw = null;
    try {
      raw = storage.getItem(storageKey);
    } catch {
      return {
        catalog: deepClone(fallbackCatalog),
        source: "seed",
        warning: "No se pudo acceder a localStorage; usando datos semilla en memoria."
      };
    }

    if (!raw) {
      const initial = deepClone(fallbackCatalog);
      save(initial);
      return { catalog: initial, source: "seed", warning: null };
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        catalog: deepClone(fallbackCatalog),
        source: "seed-recovered",
        warning: "Los datos locales almacenados estaban corruptos; se cargó la semilla sin perder estabilidad."
      };
    }

    const validation = validateSnapshot(parsed);
    if (!validation.valid) {
      return {
        catalog: deepClone(fallbackCatalog),
        source: "seed-recovered",
        warning: `Los datos locales no cumplieron el esquema (${validation.errors[0]}); se restauró vista base.`
      };
    }

    return { catalog: parsed, source: "localStorage", warning: null };
  }

  function save(catalog) {
    const validation = validateSnapshot(catalog);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }
    if (!storage) {
      return { ok: true, errors: [], persisted: false };
    }
    try {
      storage.setItem(storageKey, JSON.stringify(catalog));
      return { ok: true, errors: [], persisted: true };
    } catch (err) {
      return {
        ok: false,
        errors: [
          `No se pudo guardar en localStorage: ${err instanceof Error ? err.message : String(err)}`
        ]
      };
    }
  }

  function resetToSeed() {
    const fresh = deepClone(fallbackCatalog);
    const saved = save(fresh);
    return { ok: saved.ok, catalog: fresh, errors: saved.errors || [] };
  }

  return { load, save, resetToSeed };
}
