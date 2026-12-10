/**
 * Coordinador de casos de uso de Fase 1 sobre el estado del predio.
 */

import { buildAvailabilityGrid, checkAvailability } from "../domain/availability.js";
import {
  createBlock,
  findImpactedByBlock,
  removeBlock,
  setCourtActive,
  updateVenueConfig,
  upsertCourt,
  upsertPricingRule,
  upsertUsageRule
} from "../domain/court.js";
import { registerManualPayment } from "../domain/payment.js";
import {
  calculateAdvanceRequiredMinor,
  getApplicableUsageRules,
  resolvePricingForInterval
} from "../domain/pricing.js";
import {
  addRecurringException,
  buildWeeklyAvailability,
  createRecurringBooking,
  expandRecurringOccurrences,
  removeRecurringException,
  toggleRecurringActive
} from "../domain/recurring-booking.js";
import { buildBasicReports } from "../domain/reports.js";
import {
  changeReservationStatus,
  createPunctualReservation,
  filterReservations,
  rescheduleReservation
} from "../domain/reservation.js";
import { validateCatalogSnapshot } from "../domain/schema.js";
import {
  exportCatalogBackup,
  exportReportCsv,
  validateBackupImport
} from "../infrastructure/backup.js";

export function createCatalogStore({ repository, clock }) {
  const initial = repository.load();
  let state = {
    catalog: initial.catalog,
    source: initial.source,
    warning: initial.warning
  };
  const listeners = new Set();

  function notify() {
    for (const listener of listeners) {
      listener(getState());
    }
  }

  function getState() {
    return state;
  }

  function commitCatalog(nextCatalog, source = "localStorage") {
    const saved = repository.save(nextCatalog);
    if (!saved.ok) {
      return { ok: false, errors: saved.errors };
    }
    state = {
      catalog: nextCatalog,
      source: saved.persisted ? source : "memory",
      warning: null
    };
    notify();
    return { ok: true, errors: [] };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function getGridForDate(court, date) {
    return buildAvailabilityGrid(state.catalog, court, date, { nowIso: clock.nowIso() });
  }

  function getWeeklyGrid(court, startDate) {
    return buildWeeklyAvailability(state.catalog, court, startDate, 7, { nowIso: clock.nowIso() });
  }

  function quoteReservation({ courtId, sportId, date, startTime, endTime }) {
    const availability = checkAvailability(
      state.catalog,
      {
        courtId,
        sportId,
        date,
        startTime,
        endTime
      },
      { nowIso: clock.nowIso() }
    );
    const rules = getApplicableUsageRules(state.catalog, { courtId, sportId });
    const pricing = resolvePricingForInterval(state.catalog, {
      courtId,
      sportId,
      date,
      startTime,
      endTime
    });
    const advanceMinor = pricing.ok
      ? calculateAdvanceRequiredMinor(pricing.totalMinor, state.catalog.venue.advancePercentage)
      : 0;

    return {
      available: availability.available,
      availabilityReasons: availability.reasons,
      rules,
      pricing,
      advanceMinor
    };
  }

  function createReservation(input) {
    const nowIso = clock.nowIso();
    const res = createPunctualReservation(state.catalog, input, nowIso);
    if (!res.ok) return { ok: false, errors: res.errors, reservation: null };

    const persisted = commitCatalog(res.catalog);
    if (!persisted.ok) return { ok: false, errors: persisted.errors, reservation: null };
    return { ok: true, errors: [], reservation: res.reservation };
  }

  function setReservationStatus(reservationId, nextStatus, options = {}) {
    const result = changeReservationStatus(
      state.catalog,
      reservationId,
      nextStatus,
      clock.nowIso(),
      options
    );
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function reschedule(reservationId, targetInput) {
    const result = rescheduleReservation(state.catalog, reservationId, targetInput, clock.nowIso());
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function createRecurring(input) {
    const result = createRecurringBooking(state.catalog, input);
    if (!result.ok) return { ok: false, errors: result.errors, recurring: null };
    const persisted = commitCatalog(result.catalog);
    return persisted.ok ? { ok: true, errors: [], recurring: result.recurring } : persisted;
  }

  function setRecurringActive(recurringId, active) {
    const result = toggleRecurringActive(state.catalog, recurringId, active);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function addExceptionToRecurring(recurringId, isoDate) {
    const result = addRecurringException(state.catalog, recurringId, isoDate);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function removeExceptionFromRecurring(recurringId, isoDate) {
    const result = removeRecurringException(state.catalog, recurringId, isoDate);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function listRecurringOccurrences(recurring, rangeFrom, rangeTo) {
    return expandRecurringOccurrences(recurring, rangeFrom, rangeTo);
  }

  function previewBlockImpact(input) {
    return findImpactedByBlock(state.catalog, input);
  }

  function addManualPayment(input) {
    const result = registerManualPayment(state.catalog, input, clock.nowIso());
    if (!result.ok) return { ok: false, errors: result.errors };
    const persisted = commitCatalog(result.catalog);
    return persisted.ok
      ? { ok: true, errors: [], payment: result.payment, autoConfirmed: result.autoConfirmed }
      : persisted;
  }

  function listReservations(filters) {
    return filterReservations(state.catalog, filters);
  }

  function saveCourt(input) {
    const result = upsertCourt(state.catalog, input);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function toggleCourtActive(courtId, active) {
    const result = setCourtActive(state.catalog, courtId, active);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function saveVenueSettings(input) {
    const result = updateVenueConfig(state.catalog, input);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function savePricingRule(input) {
    const result = upsertPricingRule(state.catalog, input);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function saveUsageRule(input) {
    const result = upsertUsageRule(state.catalog, input);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function addBlock(input) {
    const result = createBlock(state.catalog, input, clock.nowIso());
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function deleteBlock(blockId) {
    const result = removeBlock(state.catalog, blockId);
    if (!result.ok) return result;
    return commitCatalog(result.catalog);
  }

  function getReports(filters) {
    return buildBasicReports(state.catalog, filters);
  }

  function exportJson() {
    return exportCatalogBackup(state.catalog, clock.nowIso());
  }

  function exportReportCsvForFilters(filters) {
    return exportReportCsv(buildBasicReports(state.catalog, filters), filters);
  }

  function previewImportJson(rawText) {
    return validateBackupImport(rawText, validateCatalogSnapshot);
  }

  function applyImportedCatalog(validatedCatalog) {
    return commitCatalog(validatedCatalog, "imported");
  }

  function resetToSeed() {
    const res = repository.resetToSeed();
    if (!res.ok) return { ok: false, errors: res.errors };
    state = { catalog: res.catalog, source: "seed", warning: null };
    notify();
    return { ok: true, errors: [] };
  }

  return {
    getState,
    subscribe,
    getGridForDate,
    getWeeklyGrid,
    quoteReservation,
    createReservation,
    setReservationStatus,
    reschedule,
    createRecurring,
    setRecurringActive,
    addExceptionToRecurring,
    removeExceptionFromRecurring,
    listRecurringOccurrences,
    previewBlockImpact,
    addManualPayment,
    listReservations,
    saveCourt,
    toggleCourtActive,
    saveVenueSettings,
    savePricingRule,
    saveUsageRule,
    addBlock,
    deleteBlock,
    getReports,
    exportJson,
    exportReportCsvForFilters,
    previewImportJson,
    applyImportedCatalog,
    resetToSeed
  };
}
