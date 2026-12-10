/**
 * Vista rediseñada de Reservas, Finanzas Tabulares, Reprogramaciones, Historial y Turnos Fijos.
 */

import { calculateBalanceMinor } from "../../domain/payment.js";
import { PAYMENT_METHOD, PAYMENT_STATUS, RESERVATION_STATUS } from "../../domain/schema.js";
import {
  formatCurrencyBob,
  getNowIsoInLaPaz,
  getTodayIsoInLaPaz,
  parseBobToMinor
} from "../../infrastructure/clock.js";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  createFieldGroup,
  createMessageBanner,
  el,
  findEntityName
} from "../components/status-legend.js";

const WEEKDAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const SVG_NS = "http://www.w3.org/2000/svg";

const ACTION_ICONS = {
  confirm: ["M20 6 9 17l-5-5"],
  complete: ["M22 11.08V12a10 10 0 1 1-5.93-9.14", "M22 4 12 14.01l-3-3"],
  noShow: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 8v4", "M12 16h.01"],
  reschedule: ["M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5", "M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16", "M16 16h5v5"],
  cancel: ["M18 6 6 18", "M6 6l12 12"],
  pay: ["M12 1v22", "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"],
  receipt: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M16 13H8", "M16 17H8"],
  history: ["M12 8v4l3 3", "M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5"],
  pause: ["M10 4H6v16h4z", "M18 4h-4v16h4z"],
  play: ["M5 3l14 9-14 9V3z"],
  calendar: ["M3 4h18v18H3z", "M16 2v4", "M8 2v4", "M3 10h18"]
};

function createActionButton({ label, iconPaths, variantClass = "", onClick }) {
  const btn = el("button", `btn btn--sm btn--action ${variantClass}`.trim());
  btn.type = "button";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("class", "btn__icon");
  svg.setAttribute("aria-hidden", "true");
  for (const d of iconPaths || []) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  btn.appendChild(svg);
  btn.appendChild(el("span", "", label));
  btn.addEventListener("click", onClick);
  return btn;
}

function getPaymentBadgeClass(paymentStatus) {
  if (paymentStatus === PAYMENT_STATUS.PAID) return "badge--paid";
  if (paymentStatus === PAYMENT_STATUS.ADVANCE_PARTIAL) return "badge--partial";
  return "badge--unpaid";
}

function openManualPaymentModal({ store, modal, reservation, symbol, onPaid }) {
  const balanceMinor = calculateBalanceMinor(reservation);
  const missingAdvanceMinor = Math.max(0, reservation.advanceRequiredMinor - reservation.paidMinor);

  modal.open({
    title: `Registrar pago manual · ${reservation.id}`,
    subtitle: `Saldo pendiente: ${formatCurrencyBob(balanceMinor, symbol)}`,
    renderContent(body, { close, setFooter }) {
      const errorBox = el("div", "");
      body.appendChild(errorBox);
      body.appendChild(
        createMessageBanner("info", "Registro manual:", [
          "Los pagos por transferencia o QR se registran manualmente en caja y no realizan verificación bancaria automática."
        ])
      );

      if (reservation.paymentClaim && reservation.paymentClaim.declaredMethod !== "NONE") {
        const methodText =
          reservation.paymentClaim.declaredMethod === "QR"
            ? "QR"
            : reservation.paymentClaim.declaredMethod === "TRANSFER"
              ? "Transferencia"
              : "Efectivo en recepción";
        body.appendChild(
          createMessageBanner("warn", "Declaración del cliente para verificar:", [
            `${methodText}${reservation.paymentClaim.reference ? ` · Comprobante/Ref: ${reservation.paymentClaim.reference}` : ""}`
          ])
        );
      }

      const form = el("form", "modal-block");
      form.id = "manual-payment-form";
      const grid = el("div", "form-grid");

      const amountInput = el("input", "field-control");
      amountInput.type = "number";
      amountInput.step = "0.01";
      amountInput.min = "0.01";
      amountInput.required = true;
      amountInput.value = (
        (missingAdvanceMinor > 0 ? missingAdvanceMinor : balanceMinor) / 100
      ).toFixed(2);

      const methodSelect = el("select", "field-control");
      for (const m of Object.values(PAYMENT_METHOD)) {
        const opt = el("option", "", PAYMENT_METHOD_LABELS[m] || m);
        opt.value = m;
        methodSelect.appendChild(opt);
      }
      if (reservation.paymentClaim?.declaredMethod === "QR") methodSelect.value = PAYMENT_METHOD.QR;
      if (reservation.paymentClaim?.declaredMethod === "TRANSFER") {
        methodSelect.value = PAYMENT_METHOD.TRANSFER;
      }

      const noteInput = el("input", "field-control");
      noteInput.type = "text";
      noteInput.placeholder = "Ej. Nro. comprobante manual o caja";
      if (reservation.paymentClaim?.reference) {
        noteInput.value = `Ref. cliente: ${reservation.paymentClaim.reference}`;
      }

      grid.appendChild(createFieldGroup(`Monto (${symbol})`, "modal-pay-amt", amountInput));
      grid.appendChild(createFieldGroup("Método de pago", "modal-pay-method", methodSelect));
      grid.appendChild(createFieldGroup("Observación", "modal-pay-note", noteInput));
      form.appendChild(grid);

      let confirmCheck = null;
      if (reservation.status === RESERVATION_STATUS.PENDING) {
        const confirmLabel = el("label", "checkbox-item rules-accept-box");
        confirmCheck = document.createElement("input");
        confirmCheck.type = "checkbox";
        confirmCheck.checked = true;
        confirmLabel.appendChild(confirmCheck);
        confirmLabel.appendChild(
          el(
            "span",
            "",
            `Confirmar reserva automáticamente al guardar si cubre el anticipo requerido (${formatCurrencyBob(reservation.advanceRequiredMinor, symbol)}).`
          )
        );
        form.appendChild(confirmLabel);
      }

      const cancelBtn = el("button", "btn", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", close);

      const submitBtn = el("button", "btn btn--primary", "Guardar pago manual");
      submitBtn.type = "submit";
      submitBtn.setAttribute("form", "manual-payment-form");
      setFooter([cancelBtn, submitBtn]);

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const amountMinor = parseBobToMinor(amountInput.value);
        if (amountMinor === null) {
          errorBox.replaceChildren(
            createMessageBanner("error", "Monto inválido:", [
              "Ingresa un monto válido en Bs con hasta 2 decimales."
            ])
          );
          return;
        }
        const out = store.addManualPayment({
          reservationId: reservation.id,
          amountMinor,
          method: methodSelect.value,
          note: noteInput.value,
          confirmIfAdvanceCovered: Boolean(confirmCheck?.checked)
        });
        if (!out.ok) {
          errorBox.replaceChildren(createMessageBanner("error", "Error en pago:", out.errors));
          return;
        }
        close();
        onPaid(amountMinor, Boolean(out.autoConfirmed));
      });

      body.appendChild(form);
    }
  });
}

function openConfirmAdvanceBlockedModal({
  store,
  modal,
  reservation,
  symbol,
  errors,
  onPayRequested,
  onExceptionConfirmed
}) {
  modal.open({
    title: `Anticipo requerido · ${reservation.id}`,
    subtitle: "Validación previa a la confirmación de reserva",
    renderContent(body, { close, setFooter }) {
      const errBox = el("div", "");
      errBox.appendChild(createMessageBanner("warn", "No se confirmó automáticamente:", errors));
      body.appendChild(errBox);

      const form = el("form", "modal-block");
      form.id = "exception-confirm-form";
      form.appendChild(el("h3", "modal-block__title", "Confirmación excepcional (opcional)"));
      form.appendChild(
        el(
          "p",
          "slot-detail",
          "Si el cliente es habitual y pagará al llegar, registra un motivo para auditar la excepción o usa el botón Registrar pago manual."
        )
      );
      const excInput = el("input", "field-control");
      excInput.type = "text";
      excInput.required = true;
      excInput.placeholder = "Ej. Cliente habitual autorizado por administración";
      form.appendChild(createFieldGroup("Motivo de excepción", "modal-exc-note", excInput));
      body.appendChild(form);

      const closeBtn = el("button", "btn", "Cerrar");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", close);

      const payBtn = el("button", "btn btn--primary", "Registrar pago manual");
      payBtn.type = "button";
      payBtn.addEventListener("click", () => {
        close();
        onPayRequested();
      });

      const excBtn = el("button", "btn", "Confirmar con excepción");
      excBtn.type = "submit";
      excBtn.setAttribute("form", "exception-confirm-form");
      setFooter([closeBtn, excBtn, payBtn]);

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const out = store.setReservationStatus(reservation.id, RESERVATION_STATUS.CONFIRMED, {
          bypassAdvanceCheck: true,
          exceptionNote: excInput.value
        });
        if (!out.ok) {
          errBox.replaceChildren(createMessageBanner("error", "Error:", out.errors));
          return;
        }
        close();
        onExceptionConfirmed();
      });
    }
  });
}

function openRescheduleModal({ store, modal, reservation, symbol, onRescheduled }) {
  const { catalog } = store.getState();
  const activeCourts = (catalog.courts || []).filter((c) => c.active);
  const policy = catalog.venue.weatherReschedulePolicy || "RECALCULATE_RATE";

  modal.open({
    title: `Reprogramar reserva · ${reservation.id}`,
    subtitle: `Actual: ${findEntityName(catalog.courts, reservation.courtId)} · ${reservation.date} ${reservation.startTime}–${reservation.endTime}`,
    size: "lg",
    renderContent(body, { close, setFooter }) {
      const errorBox = el("div", "");
      const form = el("form", "");
      form.id = "reschedule-modal-form";

      const block = el("div", "modal-block");
      block.appendChild(el("h3", "modal-block__title", "Nuevo horario y motivo"));
      const grid = el("div", "form-grid");

      const rCourt = el("select", "field-control");
      for (const c of activeCourts) {
        const opt = el("option", "", `${c.name} (${c.surface})`);
        opt.value = c.id;
        rCourt.appendChild(opt);
      }
      rCourt.value =
        activeCourts.find((c) => c.id === reservation.courtId)?.id || activeCourts[0]?.id || "";

      const rSport = el("select", "field-control");
      function refreshSports() {
        const court = activeCourts.find((c) => c.id === rCourt.value);
        rSport.replaceChildren();
        for (const sid of court?.sportIds || []) {
          const opt = el("option", "", findEntityName(catalog.sports, sid));
          opt.value = sid;
          rSport.appendChild(opt);
        }
        if (court?.sportIds.includes(reservation.sportId)) {
          rSport.value = reservation.sportId;
        }
      }
      refreshSports();

      const rDate = el("input", "field-control");
      rDate.type = "date";
      rDate.required = true;
      rDate.min = getTodayIsoInLaPaz();
      rDate.value = reservation.date;

      const rStart = el("input", "field-control");
      rStart.type = "time";
      rStart.required = true;
      rStart.value = reservation.startTime;

      const rEnd = el("input", "field-control");
      rEnd.type = "time";
      rEnd.required = true;
      rEnd.value = reservation.endTime;

      const rReason = el("input", "field-control");
      rReason.type = "text";
      rReason.required = true;
      rReason.placeholder = "Ej. Granizo: traslado a cancha techada";

      grid.appendChild(createFieldGroup("Nueva cancha", "rsc-court", rCourt));
      grid.appendChild(createFieldGroup("Modalidad", "rsc-sport", rSport));
      grid.appendChild(createFieldGroup("Nueva fecha", "rsc-date", rDate));
      grid.appendChild(createFieldGroup("Inicio", "rsc-start", rStart));
      grid.appendChild(createFieldGroup("Fin", "rsc-end", rEnd));
      grid.appendChild(createFieldGroup("Motivo", "rsc-reason", rReason));
      block.appendChild(grid);

      const weatherLabel = el("label", "checkbox-item rules-accept-box");
      const weatherCheck = document.createElement("input");
      weatherCheck.type = "checkbox";
      weatherLabel.appendChild(weatherCheck);
      weatherLabel.appendChild(
        el(
          "span",
          "",
          `Contingencia climática / bloqueo (Política vigente: ${policy === "KEEP_ORIGINAL_PRICE" ? "Conservar tarifa original" : "Recalcular tarifa del nuevo horario"})`
        )
      );
      block.appendChild(weatherLabel);

      const previewBox = el("div", "");
      function refreshPreview() {
        const quote = store.quoteReservation({
          courtId: rCourt.value,
          sportId: rSport.value,
          date: rDate.value,
          startTime: rStart.value,
          endTime: rEnd.value
        });
        previewBox.replaceChildren();
        if (!quote.pricing.ok) {
          previewBox.appendChild(createMessageBanner("warn", "Tarifa:", [quote.pricing.error]));
          return;
        }
        const keep = weatherCheck.checked && policy === "KEEP_ORIGINAL_PRICE";
        const newTotal = keep ? reservation.totalMinor : quote.pricing.totalMinor;
        previewBox.appendChild(
          createMessageBanner("info", "Vista previa financiera:", [
            `Total actual: ${formatCurrencyBob(reservation.totalMinor, symbol)} → Nuevo total: ${formatCurrencyBob(newTotal, symbol)} (Pagado: ${formatCurrencyBob(reservation.paidMinor, symbol)}).`
          ])
        );
      }

      rCourt.addEventListener("change", () => {
        refreshSports();
        refreshPreview();
      });
      for (const ctrl of [rSport, rDate, rStart, rEnd, weatherCheck]) {
        ctrl.addEventListener("change", refreshPreview);
      }

      const cancelBtn = el("button", "btn", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", close);
      const saveBtn = el("button", "btn btn--primary", "Confirmar reprogramación");
      saveBtn.type = "submit";
      saveBtn.setAttribute("form", "reschedule-modal-form");
      setFooter([cancelBtn, saveBtn]);

      form.appendChild(errorBox);
      form.appendChild(block);
      form.appendChild(previewBox);
      refreshPreview();

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const out = store.reschedule(reservation.id, {
          courtId: rCourt.value,
          sportId: rSport.value,
          date: rDate.value,
          startTime: rStart.value,
          endTime: rEnd.value,
          reason: rReason.value,
          isWeatherContingency: weatherCheck.checked
        });
        if (!out.ok) {
          errorBox.replaceChildren(
            createMessageBanner("error", "No se pudo reprogramar:", out.errors)
          );
          return;
        }
        close();
        onRescheduled(reservation.id);
      });

      body.appendChild(form);
    }
  });
}

function openHistoryModal({ store, modal, reservation, symbol }) {
  const { catalog } = store.getState();
  const payments = (catalog.payments || []).filter((p) => p.reservationId === reservation.id);
  const reschedules = reservation.rescheduleHistory || [];

  modal.open({
    title: `Historial de reserva · ${reservation.id}`,
    subtitle: `${reservation.customer.name} · ${findEntityName(catalog.courts, reservation.courtId)}`,
    size: "lg",
    renderContent(body, { close, setFooter }) {
      const infoBlock = el("div", "modal-block");
      infoBlock.appendChild(el("h3", "modal-block__title", "Trazabilidad general"));
      const info = el("ul", "meta-list num-tabular");
      info.appendChild(el("li", "", `Creada: ${reservation.createdAt}`));
      info.appendChild(el("li", "", `Última actualización: ${reservation.updatedAt}`));
      info.appendChild(
        el("li", "", `Normas aceptadas: ${(reservation.acceptedRuleIds || []).join(", ")} (${reservation.acceptedAt || "-"})`)
      );
      info.appendChild(
        el("li", "", `Estado actual: ${RESERVATION_STATUS_LABELS[reservation.status] || reservation.status}`)
      );
      infoBlock.appendChild(info);
      body.appendChild(infoBlock);

      const resBlock = el("div", "modal-block");
      resBlock.appendChild(el("h3", "modal-block__title", "Reprogramaciones"));
      if (reschedules.length === 0) {
        resBlock.appendChild(el("p", "slot-detail", "Sin reprogramaciones registradas."));
      } else {
        const rList = el("ul", "meta-list num-tabular");
        for (const h of reschedules) {
          rList.appendChild(
            el(
              "li",
              "",
              `${h.rescheduledAt}: De ${findEntityName(catalog.courts, h.from.courtId)} (${h.from.date} ${h.from.startTime}–${h.from.endTime}) → ${findEntityName(catalog.courts, h.to.courtId)} (${h.to.date} ${h.to.startTime}–${h.to.endTime}) | Motivo: ${h.reason} (${h.policyApplied})`
            )
          );
        }
        resBlock.appendChild(rList);
      }
      body.appendChild(resBlock);

      const payBlock = el("div", "modal-block");
      payBlock.appendChild(el("h3", "modal-block__title", "Pagos manuales registrados"));
      if (payments.length === 0) {
        payBlock.appendChild(el("p", "slot-detail", "Sin pagos registrados."));
      } else {
        const pList = el("ul", "meta-list num-tabular");
        for (const p of payments) {
          pList.appendChild(
            el(
              "li",
              "",
              `${p.paidAt} · ${PAYMENT_METHOD_LABELS[p.method] || p.method}: ${formatCurrencyBob(p.amountMinor, symbol)}${p.note ? ` (${p.note})` : ""}`
            )
          );
        }
        payBlock.appendChild(pList);
      }
      body.appendChild(payBlock);

      const closeBtn = el("button", "btn", "Cerrar");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", close);
      setFooter([closeBtn]);
    }
  });
}

function openRecurringModal({ store, modal, onCreated }) {
  const { catalog } = store.getState();
  const activeCourts = (catalog.courts || []).filter((c) => c.active);

  modal.open({
    title: "Nuevo turno fijo semanal",
    subtitle: "Reserva un horario semanal recurrente dentro de un rango de vigencia.",
    size: "lg",
    renderContent(body, { close, setFooter }) {
      const errorBox = el("div", "");
      if (activeCourts.length === 0) {
        body.appendChild(
          createMessageBanner("warn", "Sin canchas activas:", [
            "Activa al menos una cancha desde Administración."
          ])
        );
        return;
      }

      const form = el("form", "");
      form.id = "recurring-modal-form";
      const block = el("div", "modal-block");
      block.appendChild(el("h3", "modal-block__title", "Configuración de serie semanal"));
      const grid = el("div", "form-grid");

      const fCourt = el("select", "field-control");
      for (const c of activeCourts) {
        const opt = el("option", "", c.name);
        opt.value = c.id;
        fCourt.appendChild(opt);
      }

      const fSport = el("select", "field-control");
      function refreshSports() {
        const court = activeCourts.find((c) => c.id === fCourt.value) || activeCourts[0];
        fSport.replaceChildren();
        for (const sid of court.sportIds) {
          const opt = el("option", "", findEntityName(catalog.sports, sid));
          opt.value = sid;
          fSport.appendChild(opt);
        }
      }
      refreshSports();
      fCourt.addEventListener("change", refreshSports);

      const fWeekday = el("select", "field-control");
      WEEKDAY_NAMES.forEach((name, idx) => {
        const opt = el("option", "", name);
        opt.value = String(idx);
        fWeekday.appendChild(opt);
      });
      fWeekday.value = "2";

      const fStart = el("input", "field-control");
      fStart.type = "time";
      fStart.required = true;
      fStart.value = "20:00";

      const fEnd = el("input", "field-control");
      fEnd.type = "time";
      fEnd.required = true;
      fEnd.value = "21:00";

      const today = getTodayIsoInLaPaz();
      const fFrom = el("input", "field-control");
      fFrom.type = "date";
      fFrom.required = true;
      fFrom.value = today;

      const fUntil = el("input", "field-control");
      fUntil.type = "date";
      fUntil.required = true;
      fUntil.value = "2027-02-28";

      const fName = el("input", "field-control");
      fName.type = "text";
      fName.required = true;
      fName.placeholder = "Ej. Club San Roque";

      const fPhone = el("input", "field-control");
      fPhone.type = "tel";
      fPhone.required = true;
      fPhone.placeholder = "Ej. 70000010";

      grid.appendChild(createFieldGroup("Cancha", "rec-court", fCourt));
      grid.appendChild(createFieldGroup("Modalidad", "rec-sport", fSport));
      grid.appendChild(createFieldGroup("Día semanal", "rec-weekday", fWeekday));
      grid.appendChild(createFieldGroup("Hora inicio", "rec-start", fStart));
      grid.appendChild(createFieldGroup("Hora fin", "rec-end", fEnd));
      grid.appendChild(createFieldGroup("Vigente desde", "rec-from", fFrom));
      grid.appendChild(createFieldGroup("Vigente hasta", "rec-until", fUntil));
      grid.appendChild(createFieldGroup("Cliente / Equipo", "rec-name", fName));
      grid.appendChild(createFieldGroup("Teléfono", "rec-phone", fPhone));
      block.appendChild(grid);

      const skipLabel = el("label", "checkbox-item rules-accept-box");
      const skipCheck = document.createElement("input");
      skipCheck.type = "checkbox";
      skipLabel.appendChild(skipCheck);
      skipLabel.appendChild(
        el("span", "", "Omitir automáticamente fechas puntuales ya ocupadas agregándolas como excepciones.")
      );
      block.appendChild(skipLabel);

      const cancelBtn = el("button", "btn", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", close);
      const saveBtn = el("button", "btn btn--primary", "Registrar turno fijo");
      saveBtn.type = "submit";
      saveBtn.setAttribute("form", "recurring-modal-form");
      setFooter([cancelBtn, saveBtn]);

      form.appendChild(errorBox);
      form.appendChild(block);

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const out = store.createRecurring({
          courtId: fCourt.value,
          sportId: fSport.value,
          weekday: Number(fWeekday.value),
          startTime: fStart.value,
          endTime: fEnd.value,
          validFrom: fFrom.value,
          validUntil: fUntil.value,
          customerName: fName.value,
          customerPhone: fPhone.value,
          skipConflictingDates: skipCheck.checked
        });
        if (!out.ok) {
          errorBox.replaceChildren(
            createMessageBanner("error", "No se pudo crear el turno fijo:", out.errors)
          );
          return;
        }
        close();
        onCreated(out.recurring);
      });

      body.appendChild(form);
    }
  });
}

function openExceptionsModal({ store, modal, recurringId }) {
  let modalMsg = null;

  modal.open({
    title: `Excepciones del turno fijo · ${recurringId}`,
    subtitle: "Libera fechas puntuales (feriados, lluvia o suspensión) sin cancelar toda la serie.",
    size: "lg",
    renderContent(body, { close, setFooter }) {
      const closeBtn = el("button", "btn", "Cerrar");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", close);
      setFooter([closeBtn]);

      function paint() {
        body.replaceChildren();
        const { catalog } = store.getState();
        const rec = (catalog.recurringBookings || []).find((r) => r.id === recurringId);
        if (!rec) {
          body.appendChild(el("p", "empty-state", "Turno fijo no encontrado."));
          return;
        }

        if (modalMsg) {
          body.appendChild(
            createMessageBanner(modalMsg.type, modalMsg.title, modalMsg.messages)
          );
        }

        body.appendChild(
          el(
            "p",
            "section-lead num-tabular",
            `${findEntityName(catalog.courts, rec.courtId)} · ${WEEKDAY_NAMES[rec.weekday]} ${rec.startTime}–${rec.endTime} · Vigencia ${rec.validFrom} al ${rec.validUntil}`
          )
        );

        const addForm = el("form", "toolbar");
        const exDate = el("input", "field-control");
        exDate.type = "date";
        exDate.required = true;
        exDate.min = rec.validFrom;
        exDate.max = rec.validUntil;
        const addBtn = el("button", "btn btn--primary", "Agregar excepción");
        addBtn.type = "submit";
        addForm.appendChild(createFieldGroup("Fecha a liberar", "exc-date", exDate));
        addForm.appendChild(addBtn);

        addForm.addEventListener("submit", (e) => {
          e.preventDefault();
          const out = store.addExceptionToRecurring(rec.id, exDate.value);
          modalMsg = out.ok
            ? { type: "success", title: `Excepción agregada: ${exDate.value}`, messages: [] }
            : { type: "error", title: "Error:", messages: out.errors };
          paint();
        });
        body.appendChild(addForm);

        body.appendChild(el("h3", "", "Excepciones registradas"));
        if ((rec.exceptions || []).length === 0) {
          body.appendChild(el("p", "slot-detail", "No hay fechas liberadas como excepción."));
        } else {
          const ul = el("ul", "meta-list num-tabular");
          for (const dateStr of rec.exceptions) {
            const li = el("li", "");
            li.textContent = `${dateStr} `;
            const rmBtn = el("button", "btn btn--sm btn--danger", "Quitar");
            rmBtn.type = "button";
            rmBtn.addEventListener("click", () => {
              const out = store.removeExceptionFromRecurring(rec.id, dateStr);
              modalMsg = out.ok
                ? { type: "success", title: `Excepción retirada: ${dateStr}`, messages: [] }
                : { type: "error", title: "No se pudo quitar:", messages: out.errors };
              paint();
            });
            li.appendChild(rmBtn);
            ul.appendChild(li);
          }
          body.appendChild(ul);
        }

        body.appendChild(el("hr", "modal-divider"));
        body.appendChild(el("h3", "", "Próximas ocurrencias (hasta 8 fechas)"));
        const occs = store.listRecurringOccurrences(rec, getTodayIsoInLaPaz(), rec.validUntil).slice(0, 8);
        if (occs.length === 0) {
          body.appendChild(el("p", "slot-detail", "Sin ocurrencias futuras en vigencia."));
        } else {
          const occList = el("ul", "meta-list num-tabular");
          for (const occ of occs) {
            occList.appendChild(
              el("li", "", `${occ.date} · ${occ.isException ? "Excepción (Libre)" : "Turno fijo activo"}`)
            );
          }
          body.appendChild(occList);
        }
      }

      paint();
    }
  });
}

export function renderReservationsView(container, store, context) {
  const { uiState, modal, openReceiptModal, setLastReceipt } = context;
  const { catalog } = store.getState();
  const symbol = catalog.venue.currencySymbol || "Bs";
  container.replaceChildren();

  const section = el("section", "section-block");
  section.appendChild(el("h1", "section-title", "Reservas, Historial y Pagos"));
  section.appendChild(
    el(
      "p",
      "section-lead",
      "Filtra por rango de fechas, cancha, modalidad o cliente; reprograma horarios por clima, consulta el historial y registra pagos manuales."
    )
  );

  if (uiState.resFeedback) {
    section.appendChild(
      createMessageBanner(
        uiState.resFeedback.type,
        uiState.resFeedback.title,
        uiState.resFeedback.messages
      )
    );
  }

  const filtersToolbar = el("div", "toolbar");
  const fFrom = el("input", "field-control");
  fFrom.type = "date";
  fFrom.value = uiState.filterFrom || "";

  const fTo = el("input", "field-control");
  fTo.type = "date";
  fTo.value = uiState.filterTo || "";

  const fCourt = el("select", "field-control");
  const cAll = el("option", "", "Todas las canchas");
  cAll.value = "ALL";
  fCourt.appendChild(cAll);
  for (const c of catalog.courts || []) {
    const opt = el("option", "", c.name);
    opt.value = c.id;
    fCourt.appendChild(opt);
  }
  fCourt.value = uiState.filterCourt || "ALL";

  const fSport = el("select", "field-control");
  const spAll = el("option", "", "Todas las modalidades");
  spAll.value = "ALL";
  fSport.appendChild(spAll);
  for (const s of catalog.sports || []) {
    const opt = el("option", "", s.name);
    opt.value = s.id;
    fSport.appendChild(opt);
  }
  fSport.value = uiState.filterSport || "ALL";

  const fStatus = el("select", "field-control");
  const sAll = el("option", "", "Todos los estados");
  sAll.value = "ALL";
  fStatus.appendChild(sAll);
  for (const [key, label] of Object.entries(RESERVATION_STATUS_LABELS)) {
    const opt = el("option", "", label);
    opt.value = key;
    fStatus.appendChild(opt);
  }
  fStatus.value = uiState.filterStatus || "ALL";

  const fQuery = el("input", "field-control");
  fQuery.type = "search";
  fQuery.placeholder = "Nombre, teléfono o código";
  fQuery.value = uiState.filterQuery || "";

  const clearBtn = el("button", "btn", "Limpiar filtros");
  clearBtn.type = "button";

  filtersToolbar.appendChild(createFieldGroup("Desde", "flt-from", fFrom));
  filtersToolbar.appendChild(createFieldGroup("Hasta", "flt-to", fTo));
  filtersToolbar.appendChild(createFieldGroup("Cancha", "flt-court", fCourt));
  filtersToolbar.appendChild(createFieldGroup("Modalidad", "flt-sport", fSport));
  filtersToolbar.appendChild(createFieldGroup("Estado", "flt-status", fStatus));
  filtersToolbar.appendChild(createFieldGroup("Cliente / Código", "flt-query", fQuery));
  filtersToolbar.appendChild(clearBtn);
  section.appendChild(filtersToolbar);

  const tableWrap = el("div", "table-scroll");

  function renderReservationsTable() {
    tableWrap.replaceChildren();
    const rows = store.listReservations({
      dateFrom: uiState.filterFrom,
      dateTo: uiState.filterTo,
      courtId: uiState.filterCourt,
      sportId: uiState.filterSport,
      status: uiState.filterStatus,
      customerQuery: uiState.filterQuery
    });

    if (rows.length === 0) {
      tableWrap.appendChild(
        el("p", "empty-state", "No hay reservas que coincidan con los filtros seleccionados.")
      );
      return;
    }

    const table = el("table", "data-table data-table--wide");
    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    for (const h of [
      "Código y fecha",
      "Cancha / Modalidad",
      "Cliente",
      "Estado",
      "Finanzas",
      "Acciones de estado",
      "Pago y trazabilidad"
    ]) {
      hr.appendChild(el("th", "cell-nowrap", h));
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const res of rows) {
      const tr = document.createElement("tr");

      const codeTd = document.createElement("td");
      const codeStack = el("div", "cell-meta-stack");
      codeStack.appendChild(el("span", "cell-code", res.id));
      codeStack.appendChild(el("span", "num-tabular cell-nowrap", `${res.date} · ${res.startTime}–${res.endTime}`));
      codeTd.appendChild(codeStack);
      tr.appendChild(codeTd);

      tr.appendChild(
        el(
          "td",
          "",
          `${findEntityName(catalog.courts, res.courtId)} (${findEntityName(catalog.sports, res.sportId)})`
        )
      );

      const clientTd = document.createElement("td");
      const clientStack = el("div", "cell-meta-stack");
      clientStack.appendChild(el("span", "", res.customer.name));
      clientStack.appendChild(el("span", "slot-detail num-tabular", `Tel: ${res.customer.phone}`));
      clientTd.appendChild(clientStack);
      tr.appendChild(clientTd);

      const statusTd = document.createElement("td");
      statusTd.appendChild(
        el(
          "span",
          `badge ${res.status === RESERVATION_STATUS.CANCELLED ? "badge--blocked" : res.status === RESERVATION_STATUS.CONFIRMED ? "badge--free" : "badge--reserved"}`,
          RESERVATION_STATUS_LABELS[res.status] || res.status
        )
      );
      if (res.status === RESERVATION_STATUS.PENDING && res.holdExpiresAt) {
        const expired = getNowIsoInLaPaz() > res.holdExpiresAt;
        const holdInfo = el(
          "div",
          "slot-detail num-tabular",
          expired
            ? "Retención vencida (sin anticipo)"
            : `Retención hasta ${res.holdExpiresAt.slice(11, 16)}`
        );
        if (expired) holdInfo.style.color = "var(--color-blocked-text)";
        statusTd.appendChild(holdInfo);
      }
      if (res.paymentClaim && res.paymentClaim.declaredMethod !== "NONE") {
        const claimTxt =
          res.paymentClaim.declaredMethod === "QR"
            ? `Declara QR (${res.paymentClaim.reference || "-"})`
            : res.paymentClaim.declaredMethod === "TRANSFER"
              ? `Declara Transf. (${res.paymentClaim.reference || "-"})`
              : "Pago en recepción";
        statusTd.appendChild(el("div", "slot-detail", claimTxt));
      }
      if ((res.rescheduleHistory || []).length > 0) {
        statusTd.appendChild(el("div", "slot-detail", `Reprogramada (${res.rescheduleHistory.length})`));
      }
      tr.appendChild(statusTd);

      /* Columna Finanzas separada visualmente: badge semántico + cifras tabulares alineadas */
      const balanceMinor = calculateBalanceMinor(res);
      const payTd = el("td", "cell-nowrap");
      const finCell = el("div", "finance-cell");
      finCell.appendChild(
        el(
          "span",
          `badge ${getPaymentBadgeClass(res.paymentStatus)}`,
          PAYMENT_STATUS_LABELS[res.paymentStatus] || res.paymentStatus
        )
      );
      const figures = el("div", "finance-figures num-tabular");
      figures.appendChild(el("span", "", "Total:"));
      figures.appendChild(el("strong", "", formatCurrencyBob(res.totalMinor, symbol)));
      figures.appendChild(el("span", "", "Pagado:"));
      figures.appendChild(el("strong", "", formatCurrencyBob(res.paidMinor, symbol)));
      const balLabel = el("span", balanceMinor > 0 ? "finance-balance--due" : "", "Saldo:");
      const balVal = el("strong", "", formatCurrencyBob(balanceMinor, symbol));
      if (balanceMinor > 0) balVal.style.color = "var(--color-blocked-text)";
      figures.appendChild(balLabel);
      figures.appendChild(balVal);
      finCell.appendChild(figures);
      payTd.appendChild(finCell);
      tr.appendChild(payTd);

      const stateActionsTd = document.createElement("td");
      const stateActionsStack = el("div", "actions-stack");

      if (res.status === RESERVATION_STATUS.PENDING) {
        stateActionsStack.appendChild(
          createActionButton({
            label: "Confirmar",
            iconPaths: ACTION_ICONS.confirm,
            variantClass: "btn--primary",
            onClick: () => {
              const out = store.setReservationStatus(res.id, RESERVATION_STATUS.CONFIRMED);
              if (!out.ok && out.requiresAdvance) {
                openConfirmAdvanceBlockedModal({
                  store,
                  modal,
                  reservation: res,
                  symbol,
                  errors: out.errors,
                  onPayRequested: () => {
                    openManualPaymentModal({
                      store,
                      modal,
                      reservation: res,
                      symbol,
                      onPaid(amountMinor, autoConfirmed) {
                        uiState.resFeedback = {
                          type: "success",
                          title: autoConfirmed ? "Pago registrado y reserva confirmada:" : "Pago registrado:",
                          messages: [`${formatCurrencyBob(amountMinor, symbol)} registrado en ${res.id}.`]
                        };
                      }
                    });
                  },
                  onExceptionConfirmed: () => {
                    uiState.resFeedback = {
                      type: "warn",
                      title: "Reserva confirmada por excepción:",
                      messages: [`${res.id} confirmada sin anticipo previo (registrado en auditoría).`]
                    };
                  }
                });
                return;
              }
              uiState.resFeedback = out.ok
                ? { type: "success", title: "Reserva confirmada:", messages: [res.id] }
                : { type: "error", title: "Error:", messages: out.errors };
              renderReservationsView(container, store, context);
            }
          })
        );
      }

      if (res.status === RESERVATION_STATUS.CONFIRMED) {
        stateActionsStack.appendChild(
          createActionButton({
            label: "Completar",
            iconPaths: ACTION_ICONS.complete,
            onClick: () => {
              const out = store.setReservationStatus(res.id, RESERVATION_STATUS.COMPLETED);
              uiState.resFeedback = out.ok
                ? { type: "success", title: "Reserva completada:", messages: [res.id] }
                : { type: "error", title: "Error:", messages: out.errors };
              renderReservationsView(container, store, context);
            }
          })
        );

        stateActionsStack.appendChild(
          createActionButton({
            label: "No show",
            iconPaths: ACTION_ICONS.noShow,
            onClick: () => {
              if (!window.confirm(`¿Marcar ${res.id} como No show?`)) return;
              const out = store.setReservationStatus(res.id, RESERVATION_STATUS.NO_SHOW);
              uiState.resFeedback = out.ok
                ? { type: "warn", title: "Registrado como No show:", messages: [res.id] }
                : { type: "error", title: "Error:", messages: out.errors };
              renderReservationsView(container, store, context);
            }
          })
        );
      }

      if (res.status !== RESERVATION_STATUS.CANCELLED && res.status !== RESERVATION_STATUS.COMPLETED) {
        stateActionsStack.appendChild(
          createActionButton({
            label: "Reprogramar",
            iconPaths: ACTION_ICONS.reschedule,
            onClick: () => {
              openRescheduleModal({
                store,
                modal,
                reservation: res,
                symbol,
                onRescheduled(id) {
                  uiState.resFeedback = {
                    type: "success",
                    title: "Reserva reprogramada:",
                    messages: [`${id} actualizada y registrada en historial.`]
                  };
                }
              });
            }
          })
        );

        stateActionsStack.appendChild(
          createActionButton({
            label: "Cancelar",
            iconPaths: ACTION_ICONS.cancel,
            variantClass: "btn--danger",
            onClick: () => {
              if (
                !window.confirm(
                  `¿Cancelar la reserva ${res.id}? El horario quedará libre manteniendo el historial.`
                )
              ) {
                return;
              }
              const out = store.setReservationStatus(res.id, RESERVATION_STATUS.CANCELLED);
              uiState.resFeedback = out.ok
                ? { type: "success", title: "Reserva cancelada:", messages: [`${res.id} liberó el horario.`] }
                : { type: "error", title: "Error:", messages: out.errors };
              renderReservationsView(container, store, context);
            }
          })
        );
      }

      if (stateActionsStack.childElementCount === 0) {
        stateActionsStack.appendChild(el("span", "slot-detail", "Sin acciones"));
      }
      stateActionsTd.appendChild(stateActionsStack);
      tr.appendChild(stateActionsTd);

      const payActionsTd = document.createElement("td");
      const payActionsStack = el("div", "actions-stack");

      if (res.status !== RESERVATION_STATUS.CANCELLED && balanceMinor > 0) {
        payActionsStack.appendChild(
          createActionButton({
            label: "Registrar pago",
            iconPaths: ACTION_ICONS.pay,
            variantClass: "btn--primary",
            onClick: () => {
              openManualPaymentModal({
                store,
                modal,
                reservation: res,
                symbol,
                onPaid(amountMinor, autoConfirmed) {
                  uiState.resFeedback = {
                    type: "success",
                    title: autoConfirmed
                      ? "Pago registrado y reserva confirmada:"
                      : "Pago registrado:",
                    messages: [`${formatCurrencyBob(amountMinor, symbol)} registrado en ${res.id}.`]
                  };
                }
              });
            }
          })
        );
      }

      payActionsStack.appendChild(
        createActionButton({
          label: "Comprobante",
          iconPaths: ACTION_ICONS.receipt,
          onClick: () => {
            setLastReceipt(res);
            openReceiptModal(res);
          }
        })
      );

      payActionsStack.appendChild(
        createActionButton({
          label: "Historial",
          iconPaths: ACTION_ICONS.history,
          onClick: () => {
            openHistoryModal({ store, modal, reservation: res, symbol });
          }
        })
      );

      payActionsTd.appendChild(payActionsStack);
      tr.appendChild(payActionsTd);
      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    tableWrap.appendChild(table);
  }

  for (const ctrl of [fFrom, fTo, fCourt, fSport, fStatus]) {
    ctrl.addEventListener("change", () => {
      uiState.filterFrom = fFrom.value;
      uiState.filterTo = fTo.value;
      uiState.filterCourt = fCourt.value;
      uiState.filterSport = fSport.value;
      uiState.filterStatus = fStatus.value;
      renderReservationsTable();
    });
  }
  fQuery.addEventListener("input", () => {
    uiState.filterQuery = fQuery.value;
    renderReservationsTable();
  });
  clearBtn.addEventListener("click", () => {
    uiState.filterFrom = "";
    uiState.filterTo = "";
    uiState.filterCourt = "ALL";
    uiState.filterSport = "ALL";
    uiState.filterStatus = "ALL";
    uiState.filterQuery = "";
    fFrom.value = "";
    fTo.value = "";
    fCourt.value = "ALL";
    fSport.value = "ALL";
    fStatus.value = "ALL";
    fQuery.value = "";
    renderReservationsTable();
  });

  renderReservationsTable();
  section.appendChild(tableWrap);
  container.appendChild(section);

  const recSection = el("section", "section-block");
  recSection.appendChild(el("h2", "section-title", "Turnos fijos semanales y excepciones"));
  recSection.appendChild(
    el(
      "p",
      "section-lead",
      "Registra turnos recurrentes semanales, pausa o reactiva series y gestiona excepciones por fecha."
    )
  );

  const recToolbar = el("div", "toolbar");
  const newRecBtn = el("button", "btn btn--primary", "+ Nuevo turno fijo");
  newRecBtn.type = "button";
  newRecBtn.addEventListener("click", () => {
    openRecurringModal({
      store,
      modal,
      onCreated(rec) {
        uiState.resFeedback = {
          type: "success",
          title: "Turno fijo creado:",
          messages: [`${rec.id} (${WEEKDAY_NAMES[rec.weekday]} ${rec.startTime}–${rec.endTime}).`]
        };
      }
    });
  });
  recToolbar.appendChild(newRecBtn);
  recSection.appendChild(recToolbar);

  const recWrap = el("div", "table-scroll");
  if ((catalog.recurringBookings || []).length === 0) {
    recWrap.appendChild(el("p", "empty-state", "No hay turnos fijos registrados."));
  } else {
    const recTable = el("table", "data-table");
    const rHead = document.createElement("thead");
    const rHr = document.createElement("tr");
    for (const h of [
      "Código",
      "Cancha / Modalidad",
      "Día y horario",
      "Vigencia",
      "Cliente",
      "Estado",
      "Acciones"
    ]) {
      rHr.appendChild(el("th", "cell-nowrap", h));
    }
    rHead.appendChild(rHr);
    recTable.appendChild(rHead);

    const rBody = document.createElement("tbody");
    for (const rb of catalog.recurringBookings || []) {
      const tr = document.createElement("tr");
      tr.appendChild(el("td", "cell-nowrap", rb.id));
      tr.appendChild(
        el(
          "td",
          "",
          `${findEntityName(catalog.courts, rb.courtId)} (${findEntityName(catalog.sports, rb.sportId)})`
        )
      );
      tr.appendChild(el("td", "cell-nowrap", `${WEEKDAY_NAMES[rb.weekday]} · ${rb.startTime}–${rb.endTime}`));
      tr.appendChild(el("td", "cell-nowrap", `${rb.validFrom} al ${rb.validUntil}`));
      tr.appendChild(el("td", "", `${rb.customer?.name || "-"} (${rb.customer?.phone || "-"})`));
      tr.appendChild(
        el(
          "td",
          "cell-nowrap",
          `${rb.active ? "Activo" : "Pausado"} · ${(rb.exceptions || []).length} exc.`
        )
      );

      const actTd = document.createElement("td");
      const actStack = el("div", "actions-stack");

      actStack.appendChild(
        createActionButton({
          label: rb.active ? "Pausar" : "Activar",
          iconPaths: rb.active ? ACTION_ICONS.pause : ACTION_ICONS.play,
          variantClass: rb.active ? "" : "btn--primary",
          onClick: () => {
            const out = store.setRecurringActive(rb.id, !rb.active);
            uiState.resFeedback = out.ok
              ? {
                  type: "success",
                  title: `Turno fijo ${rb.active ? "pausado" : "activado"}:`,
                  messages: [rb.id]
                }
              : { type: "error", title: "No se pudo actualizar turno fijo:", messages: out.errors };
            renderReservationsView(container, store, context);
          }
        })
      );

      actStack.appendChild(
        createActionButton({
          label: "Excepciones",
          iconPaths: ACTION_ICONS.calendar,
          onClick: () => {
            openExceptionsModal({ store, modal, recurringId: rb.id });
          }
        })
      );

      actTd.appendChild(actStack);
      tr.appendChild(actTd);
      rBody.appendChild(tr);
    }
    recTable.appendChild(rBody);
    recWrap.appendChild(recTable);
  }
  recSection.appendChild(recWrap);
  container.appendChild(recSection);
}
