/**
 * Proyección pura de solo lectura para la grilla semilla (delegada al motor de disponibilidad).
 */

import { buildAvailabilityGrid } from "./availability.js";

export function buildCourtSeedTimeline(catalog, court, isoDate) {
  return buildAvailabilityGrid(catalog, court, isoDate);
}
