/**
 * Exportación e importación de respaldo JSON con validación de esquema y conflictos.
 */

import { findSlotConflicts, intervalsOverlap } from "../domain/availability.js";
import { RESERVATION_STATUS, parseTimeToMinutes } from "../domain/schema.js";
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

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function minorToBob(amountMinor) {
  return (Number(amountMinor) || 0) / 100;
}

/**
 * Exporta el reporte filtrado como CSV compatible con Excel.
 */
export function exportReportCsv(report, filters = {}) {
  const rows = [["seccion", "codigo", "nombre", "cantidad", "franjas", "porcentaje", "bs_facturado", "bs_cobrados", "bs_pendientes"]];
  rows.push(["Resumen", "total_reservas", "Reservas totales", report.totalReservationsCount, "", "", "", "", ""]);
  rows.push(["Resumen", "reservas_activas", "Reservas activas", report.activeReservationsCount, "", "", "", "", ""]);
  rows.push(["Resumen", "reservas_canceladas", "Reservas canceladas", report.cancelledReservationsCount, "", "", "", "", ""]);
  rows.push(["Resumen", "facturado", "Total facturado", "", "", "", minorToBob(report.totalBilledMinor), "", ""]);
  rows.push(["Resumen", "cobrado", "Ingresos cobrados", "", "", "", "", minorToBob(report.totalCollectedMinor), ""]);
  rows.push(["Resumen", "pendiente", "Saldos por cobrar", "", "", "", "", "", minorToBob(report.totalPendingBalanceMinor)]);

  for (const [status, count] of Object.entries(report.statusCounts || {})) {
    rows.push(["Estado", status, status, count, "", "", "", "", ""]);
  }

  for (const row of report.bySport || []) {
    rows.push([
      "Modalidad",
      row.sportId,
      row.sportId,
      row.reservationCount,
      row.reservedSlots,
      "",
      "",
      minorToBob(row.collectedMinor),
      minorToBob(row.pendingMinor)
    ]);
  }

  for (const row of report.occupancyByCourt || []) {
    rows.push([
      "Cancha",
      row.courtId,
      row.courtName,
      row.reservationCount,
      row.reservedSlots,
      row.occupancyPct,
      "",
      minorToBob(row.collectedMinor),
      minorToBob(row.pendingMinor)
    ]);
  }

  for (const [method, amountMinor] of Object.entries(report.byMethodMinor || {})) {
    rows.push(["Cobro", method, method, "", "", "", "", minorToBob(amountMinor), ""]);
  }

  const metadata = [
    ["Filtro", "desde", filters.dateFrom || ""],
    ["Filtro", "hasta", filters.dateTo || ""],
    ["Filtro", "cancha", filters.courtId || "ALL"]
  ];

  return "\uFEFF" + [...metadata, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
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

  for (let i = 0; i < (candidate.recurringBookings || []).length; i += 1) {
    const left = candidate.recurringBookings[i];
    if (!left.active) continue;
    const leftStart = parseTimeToMinutes(left.startTime);
    const leftEnd = parseTimeToMinutes(left.endTime);

    for (let j = i + 1; j < candidate.recurringBookings.length; j += 1) {
      const right = candidate.recurringBookings[j];
      if (!right.active) continue;
      if (left.courtId !== right.courtId || left.weekday !== right.weekday) continue;
      if (left.validUntil < right.validFrom || right.validUntil < left.validFrom) continue;

      const rightStart = parseTimeToMinutes(right.startTime);
      const rightEnd = parseTimeToMinutes(right.endTime);
      if (
        leftStart !== null && leftEnd !== null && rightStart !== null && rightEnd !== null &&
        intervalsOverlap(leftStart, leftEnd, rightStart, rightEnd)
      ) {
        conflictErrors.push(
          `Conflicto entre turnos fijos ${left.id} y ${right.id}: se solapan en cancha ${left.courtId}, día ${left.weekday}, horario ${left.startTime}–${left.endTime} / ${right.startTime}–${right.endTime}.`
        );
      }
    }
  }

  const paymentTotals = new Map();
  for (const payment of candidate.payments || []) {
    paymentTotals.set(
      payment.reservationId,
      (paymentTotals.get(payment.reservationId) || 0) + payment.amountMinor
    );
  }
  for (const reservation of candidate.reservations || []) {
    const paymentsTotal = paymentTotals.get(reservation.id) || 0;
    if (paymentsTotal !== reservation.paidMinor) {
      conflictErrors.push(
        `Los pagos de la reserva ${reservation.id} suman ${paymentsTotal} centavos, pero paidMinor registra ${reservation.paidMinor}.`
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
