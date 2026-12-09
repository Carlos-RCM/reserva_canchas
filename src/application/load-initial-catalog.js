/**
 * Caso de uso de Fase 0: cargar el catálogo semilla y validar su esquema.
 */

export async function loadInitialCatalog({ loadSeed, validateSnapshot }) {
  const loaded = await loadSeed();
  if (!loaded.ok) {
    return {
      ok: false,
      catalog: null,
      errors: [loaded.error],
      warnings: []
    };
  }

  const validation = validateSnapshot(loaded.data);
  if (!validation.valid) {
    return {
      ok: false,
      catalog: null,
      errors: validation.errors,
      warnings: validation.warnings
    };
  }

  return {
    ok: true,
    catalog: loaded.data,
    errors: [],
    warnings: validation.warnings
  };
}
