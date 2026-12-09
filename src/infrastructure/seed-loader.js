/**
 * Cargador de semilla JSON inicial (Fase 0).
 */

/**
 * Parsea texto JSON sin lanzar excepciones no controladas.
 */
export function parseSeedJson(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    return { ok: true, data: parsed, error: null };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `JSON inválido: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

/**
 * Carga el archivo data/datos.json desde una URL HTTP local.
 */
export async function fetchSeedJson(url = "./data/datos.json") {
  let response;
  try {
    response = await fetch(url, { cache: "no-store" });
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `No se pudo leer ${url}. Verifica que la aplicación se sirva mediante un servidor HTTP local (${err instanceof Error ? err.message : String(err)}).`
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      data: null,
      error: `Error HTTP ${response.status} al cargar ${url}.`
    };
  }

  const rawText = await response.text();
  return parseSeedJson(rawText);
}
