/**
 * Exportación e importación de respaldo JSON con validación de esquema y conflictos.
 */

import { findSlotConflicts } from "../domain/availability.js";
import { RESERVATION_STATUS } from "../domain/schema.js";
import { parseSeedJson } from "./seed-loader.js";

/**
 * Serializa un snapshot válido como JSON legible para respaldo.
 */
export function exportCatalogBackup(catalog, exportedAt) {
  const payload = {
    ...catalog,
    exportedAt
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Valida un JSON importado antes de reemplazar el estado vigente.
 * Comprueba sintaxis, esquema, IDs, referencias, horarios y solapamientos.
 */
export function validateBackupImport(rawText, validateSnapshot) {
  const parsed = parseSeedJson(rawText);
  if (!parsed.ok) {
    return { ok: false, errors: [parsed.error], catalog: null, summary: null };
  }

  const candidate = parsed.data;
  const schemaResult = validateSnapshot(candidate);
  if (!schemaResult.valid) {
    return { ok: false, errors: schemaResult.errors, catalog: null, summary: null };
  }

  const conflictErrors = [];
  for (const res of candidate.reservations || []) {
    if (res.status === RESERVATION_STATUS.CANCELLED) continue;
    const conflicts = findSlotConflicts(candidate, {
      courtId: res.courtId,
      date: res.date,
      startTime: res.startTime,
      endTime: res.endTime,
      excludeReservationId: res.id
    });
    for (const conflict of conflicts) {
      conflictErrors.push(
        `Conflicto en reserva ${res.id} (${res.date} ${res.startTime}–${res.endTime}): solapa con ${conflict.kind} ${conflict.id}.`
      );
    }
  }

  if (conflictErrors.length > 0) {
    return { ok: false, errors: conflictErrors, catalog: null, summary: null };
  }

  return {
    ok: true,
    errors: [],
    catalog: candidate,
    summary: {
      venueName: candidate.venue.name,
      courtsCount: (candidate.courts || []).length,
      reservationsCount: (candidate.reservations || []).length,
      blocksCount: (candidate.blocks || []).length,
      paymentsCount: (candidate.payments || []).length
    }
  };
}
