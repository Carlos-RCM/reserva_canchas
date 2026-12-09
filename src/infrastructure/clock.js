/**
 * Utilidades de fecha, hora y moneda para America/La_Paz y BOB/Bs.
 */

export const VENUE_TIMEZONE = "America/La_Paz";

/**
 * Obtiene la fecha actual YYYY-MM-DD en la zona horaria America/La_Paz.
 */
export function getTodayIsoInLaPaz(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: VENUE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatter.format(now);
}

/**
 * Genera timestamp ISO con desplazamiento local -04:00 (America/La_Paz).
 */
export function getNowIsoInLaPaz(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: VENUE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(now);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}:${map.second}-04:00`;
}

/**
 * Formatea un monto en centavos (minor units) como "Bs 140.00".
 */
export function formatCurrencyBob(amountMinor, symbol = "Bs") {
  const safeMinor = Number.isInteger(amountMinor) ? amountMinor : 0;
  const units = (safeMinor / 100).toFixed(2);
  return `${symbol} ${units}`;
}

/**
 * Convierte un monto en Bs (ej. "120.50") a centavos enteros o null si es inválido.
 */
export function parseBobToMinor(rawValue) {
  if (rawValue === "" || rawValue === null || rawValue === undefined) {
    return null;
  }
  const normalized = String(rawValue).trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  return Math.round(Number(normalized) * 100);
}
