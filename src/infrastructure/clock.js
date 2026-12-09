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
 * Formatea un monto en centavos (minor units) como "Bs 140.00".
 */
export function formatCurrencyBob(amountMinor, symbol = "Bs") {
  const safeMinor = Number.isInteger(amountMinor) ? amountMinor : 0;
  const units = (safeMinor / 100).toFixed(2);
  return `${symbol} ${units}`;
}
