/**
 * Panel Administrativo de Fase 1: menú visual con tarjetas-botón y formularios en Modal Popup.
 */

import { BLOCK_REASON, PRICING_TYPE } from "../../domain/schema.js";
import { formatCurrencyBob, getTodayIsoInLaPaz, parseBobToMinor } from "../../infrastructure/clock.js";
import {
  BLOCK_REASON_LABELS,
  PRICING_TYPE_LABELS,
  createFieldGroup,
  createMessageBanner,
  el,
  findEntityName
} from "../components/status-legend.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgIcon(paths) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

const ADMIN_ICONS = {
  venue: [
    "M12 1v22",
    "M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"
  ],
  courts: [
    "M3 5h18v14H3z",
    "M12 5v14",
    "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z"
  ],
  pricing: [
    "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z",
    "M7 7h.01"
  ],
  rules: [
    "M9 11l3 3L22 4",
    "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"
  ],
  blocks: [
    "M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z",
    "M8 22v-2",
    "M12 22v-2",
    "M16 22v-2"
  ],
  backup: [
    "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
    "M7 10l5 5 5-5",
    "M12 15V3"
  ]
};

function createAdminTile({ iconPaths, badgeText, title, description, onClick }) {
  const btn = el("button", "admin-tile");
  btn.type = "button";

  const iconBox = el("span", "admin-tile__icon");
  iconBox.appendChild(createSvgIcon(iconPaths));

  btn.appendChild(iconBox);
  btn.appendChild(el("span", "admin-tile__badge num-tabular", badgeText));
  btn.appendChild(el("h2", "admin-tile__title", title));
  btn.appendChild(el("p", "admin-tile__desc", description));
  btn.appendChild(el("span", "admin-tile__cta", "Abrir configuración →"));
  btn.addEventListener("click", onClick);
  return btn;
}

function openVenueConfigModal(store, modal) {
  modal.open({
    title: "Políticas, Anticipo y Promociones",
    subtitle: "Define seña requerida, precedencia promocional y política de reprogramación por clima.",
    renderContent(body, { close }) {
      const { catalog } = store.getState();
      const feedback = el("div", "");
      const form = el("form", "");
      const grid = el("div", "form-grid");

      const advInput = el("input", "field-control");
      advInput.type = "number";
      advInput.min = "0";
      advInput.max = "100";
      advInput.required = true;
      advInput.value = String(catalog.venue.advancePercentage);

      const prioSelect = el("select", "field-control");
      for (const [val, label] of [
        ["PROMOTIONAL_FIRST", "Promocional primero (si coincide horario)"],
        ["HIGHEST_SPECIFICITY", "Mayor especificidad de modalidad primero"]
      ]) {
        const opt = el("option", "", label);
        opt.value = val;
        prioSelect.appendChild(opt);
      }
      prioSelect.value = catalog.venue.promotionPriority || "PROMOTIONAL_FIRST";

      const weatherSelect = el("select", "field-control");
      for (const [val, label] of [
        ["RECALCULATE_RATE", "Recalcular tarifa según la nueva franja"],
        ["KEEP_ORIGINAL_PRICE", "Conservar tarifa original ante contingencia climática"]
      ]) {
        const opt = el("option", "", label);
        opt.value = val;
        weatherSelect.appendChild(opt);
      }
      weatherSelect.value = catalog.venue.weatherReschedulePolicy || "RECALCULATE_RATE";

      const holdInput = el("input", "field-control");
      holdInput.type = "number";
      holdInput.min = "0";
      holdInput.max = "1440";
      holdInput.required = true;
      holdInput.value = String(catalog.venue.holdMinutes ?? 30);

      const maxPendInput = el("input", "field-control");
      maxPendInput.type = "number";
      maxPendInput.min = "0";
      maxPendInput.max = "20";
      maxPendInput.required = true;
      maxPendInput.value = String(catalog.venue.maxPendingPerPhone ?? 2);

      grid.appendChild(createFieldGroup("Porcentaje de anticipo (%)", "modal-cfg-adv", advInput));
      grid.appendChild(createFieldGroup("Prioridad de tarifas", "modal-cfg-prio", prioSelect));
      grid.appendChild(createFieldGroup("Reprogramación por clima", "modal-cfg-weather", weatherSelect));
      grid.appendChild(createFieldGroup("Retención pre-reserva (min)", "modal-cfg-hold", holdInput));
      grid.appendChild(createFieldGroup("Máx. pendientes por teléfono", "modal-cfg-maxpend", maxPendInput));

      const reqAdvLabel = el("label", "checkbox-item rules-accept-box");
      const reqAdvCheck = document.createElement("input");
      reqAdvCheck.type = "checkbox";
      reqAdvCheck.checked = catalog.venue.requireAdvanceToConfirm ?? true;
      reqAdvLabel.appendChild(reqAdvCheck);
      reqAdvLabel.appendChild(
        el("span", "", "Exigir anticipo mínimo registrado antes de confirmar una reserva")
      );

      const actions = el("div", "form-actions");
      const closeBtn = el("button", "btn", "Cerrar");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", close);
      const saveBtn = el("button", "btn btn--primary", "Guardar configuración");
      saveBtn.type = "submit";
      actions.appendChild(closeBtn);
      actions.appendChild(saveBtn);

      form.appendChild(feedback);
      form.appendChild(grid);
      form.appendChild(reqAdvLabel);
      form.appendChild(actions);

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const out = store.saveVenueSettings({
          advancePercentage: Number(advInput.value),
          promotionPriority: prioSelect.value,
          weatherReschedulePolicy: weatherSelect.value,
          requireAdvanceToConfirm: reqAdvCheck.checked,
          holdMinutes: Number(holdInput.value),
          maxPendingPerPhone: Number(maxPendInput.value)
        });
        feedback.replaceChildren(
          out.ok
            ? createMessageBanner("success", "Configuración actualizada.", [])
            : createMessageBanner("error", "Error:", out.errors)
        );
      });

      body.appendChild(form);
    }
  });
}

function openCourtsModal(store, modal) {
  let editingCourtId = null;
  let modalMsg = null;

  modal.open({
    title: "Canchas Polifuncionales",
    subtitle: "Alta, edición y activación/desactivación de canchas y modalidades.",
    size: "lg",
    renderContent(body, { close }) {
      function paint() {
        body.replaceChildren();
        const { catalog } = store.getState();
        const editingCourt =
          (catalog.courts || []).find((c) => c.id === editingCourtId) || null;

        if (modalMsg) {
          body.appendChild(
            createMessageBanner(modalMsg.type, modalMsg.title, modalMsg.messages)
          );
        }

        const form = el("form", "");
        const grid = el("div", "form-grid");

        const cName = el("input", "field-control");
        cName.required = true;
        cName.value = editingCourt ? editingCourt.name : "";
        cName.placeholder = "Ej. Cancha 4 — Polifuncional";

        const cSurface = el("input", "field-control");
        cSurface.required = true;
        cSurface.value = editingCourt ? editingCourt.surface : "Césped sintético";

        const cCap = el("input", "field-control");
        cCap.type = "number";
        cCap.min = "2";
        cCap.required = true;
        cCap.value = editingCourt ? String(editingCourt.capacity) : "14";

        const cOpen = el("input", "field-control");
        cOpen.type = "time";
        cOpen.required = true;
        cOpen.value = editingCourt ? editingCourt.openingHours.start : "07:00";

        const cClose = el("input", "field-control");
        cClose.type = "time";
        cClose.required = true;
        cClose.value = editingCourt ? editingCourt.openingHours.end : "23:00";

        grid.appendChild(createFieldGroup("Nombre", "modal-c-name", cName));
        grid.appendChild(createFieldGroup("Superficie", "modal-c-surface", cSurface));
        grid.appendChild(createFieldGroup("Capacidad", "modal-c-cap", cCap));
        grid.appendChild(createFieldGroup("Apertura", "modal-c-open", cOpen));
        grid.appendChild(createFieldGroup("Cierre", "modal-c-close", cClose));
        form.appendChild(grid);

        form.appendChild(el("p", "field-label", "Modalidades habilitadas:"));
        const checksWrap = el("div", "checkbox-group");
        const sportCheckboxes = [];
        for (const sp of catalog.sports || []) {
          const lbl = el("label", "checkbox-item");
          const chk = document.createElement("input");
          chk.type = "checkbox";
          chk.value = sp.id;
          chk.checked = editingCourt ? editingCourt.sportIds.includes(sp.id) : false;
          sportCheckboxes.push(chk);
          lbl.appendChild(chk);
          lbl.appendChild(el("span", "", sp.name));
          checksWrap.appendChild(lbl);
        }
        form.appendChild(checksWrap);

        const actions = el("div", "form-actions");
        if (editingCourt) {
          const cancelEdit = el("button", "btn", "Cancelar edición");
          cancelEdit.type = "button";
          cancelEdit.addEventListener("click", () => {
            editingCourtId = null;
            modalMsg = null;
            paint();
          });
          actions.appendChild(cancelEdit);
        }
        const closeBtn = el("button", "btn", "Cerrar");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        const submitBtn = el(
          "button",
          "btn btn--primary",
          editingCourt ? "Actualizar cancha" : "Agregar cancha"
        );
        submitBtn.type = "submit";
        actions.appendChild(closeBtn);
        actions.appendChild(submitBtn);
        form.appendChild(actions);

        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const selectedSports = sportCheckboxes.filter((c) => c.checked).map((c) => c.value);
          const out = store.saveCourt({
            id: editingCourt?.id,
            name: cName.value,
            surface: cSurface.value,
            capacity: Number(cCap.value),
            openingStart: cOpen.value,
            openingEnd: cClose.value,
            sportIds: selectedSports,
            active: editingCourt ? editingCourt.active : true
          });
          if (out.ok) editingCourtId = null;
          modalMsg = out.ok
            ? { type: "success", title: "Cancha guardada correctamente.", messages: [] }
            : { type: "error", title: "Error al guardar cancha:", messages: out.errors };
          paint();
        });

        body.appendChild(form);
        body.appendChild(el("hr", "modal-divider"));
        body.appendChild(el("h3", "", "Canchas registradas"));

        const tableWrap = el("div", "table-scroll");
        const table = el("table", "data-table");
        const thead = document.createElement("thead");
        const hr = document.createElement("tr");
        for (const h of ["Cancha", "Modalidades", "Horario", "Estado", "Acciones"]) {
          hr.appendChild(el("th", "cell-nowrap", h));
        }
        thead.appendChild(hr);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");
        for (const c of catalog.courts || []) {
          const tr = document.createElement("tr");
          tr.appendChild(el("td", "", `${c.name} (${c.surface})`));
          tr.appendChild(
            el("td", "", c.sportIds.map((sid) => findEntityName(catalog.sports, sid)).join(", "))
          );
          tr.appendChild(el("td", "cell-nowrap", `${c.openingHours.start}–${c.openingHours.end}`));
          tr.appendChild(el("td", "cell-nowrap", c.active ? "Activa" : "Inactiva"));

          const actTd = el("td", "cell-nowrap");
          const row = el("div", "actions-inline");
          const editBtn = el("button", "btn btn--sm", "Editar");
          editBtn.type = "button";
          editBtn.addEventListener("click", () => {
            editingCourtId = c.id;
            modalMsg = null;
            paint();
          });
          const toggleBtn = el(
            "button",
            `btn btn--sm ${c.active ? "btn--danger" : "btn--primary"}`,
            c.active ? "Desactivar" : "Activar"
          );
          toggleBtn.type = "button";
          toggleBtn.addEventListener("click", () => {
            const out = store.toggleCourtActive(c.id, !c.active);
            modalMsg = out.ok
              ? { type: "success", title: `Cancha ${c.active ? "desactivada" : "activada"}.`, messages: [] }
              : { type: "error", title: "Error:", messages: out.errors };
            paint();
          });
          row.appendChild(editBtn);
          row.appendChild(toggleBtn);
          actTd.appendChild(row);
          tr.appendChild(actTd);
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        body.appendChild(tableWrap);
      }

      paint();
    }
  });
}

function openPricingModal(store, modal) {
  let modalMsg = null;
  modal.open({
    title: "Tarifas por Cancha y Franja",
    subtitle: "Configura tarifas diurnas, nocturnas y promocionales.",
    size: "lg",
    renderContent(body, { close }) {
      function paint() {
        body.replaceChildren();
        const { catalog } = store.getState();
        const symbol = catalog.venue.currencySymbol || "Bs";

        if (modalMsg) {
          body.appendChild(
            createMessageBanner(modalMsg.type, modalMsg.title, modalMsg.messages)
          );
        }

        const form = el("form", "");
        const grid = el("div", "form-grid");

        const pCourt = el("select", "field-control");
        for (const c of catalog.courts || []) {
          const opt = el("option", "", c.name);
          opt.value = c.id;
          pCourt.appendChild(opt);
        }
        const pSport = el("select", "field-control");
        const pSportAll = el("option", "", "Todas las modalidades");
        pSportAll.value = "";
        pSport.appendChild(pSportAll);
        for (const s of catalog.sports || []) {
          const opt = el("option", "", s.name);
          opt.value = s.id;
          pSport.appendChild(opt);
        }
        const pType = el("select", "field-control");
        for (const t of Object.values(PRICING_TYPE)) {
          const opt = el("option", "", PRICING_TYPE_LABELS[t] || t);
          opt.value = t;
          pType.appendChild(opt);
        }
        const pLabel = el("input", "field-control");
        pLabel.placeholder = "Ej. Tarifa nocturna";
        const pStart = el("input", "field-control");
        pStart.type = "time";
        pStart.value = "18:00";
        const pEnd = el("input", "field-control");
        pEnd.type = "time";
        pEnd.value = "23:00";
        const pPrice = el("input", "field-control");
        pPrice.type = "number";
        pPrice.step = "0.01";
        pPrice.min = "0";
        pPrice.value = "120.00";

        grid.appendChild(createFieldGroup("Cancha", "modal-p-court", pCourt));
        grid.appendChild(createFieldGroup("Modalidad", "modal-p-sport", pSport));
        grid.appendChild(createFieldGroup("Tipo", "modal-p-type", pType));
        grid.appendChild(createFieldGroup("Etiqueta", "modal-p-label", pLabel));
        grid.appendChild(createFieldGroup("Desde", "modal-p-start", pStart));
        grid.appendChild(createFieldGroup("Hasta", "modal-p-end", pEnd));
        grid.appendChild(createFieldGroup(`Monto/hora (${symbol})`, "modal-p-price", pPrice));

        const actions = el("div", "form-actions");
        const closeBtn = el("button", "btn", "Cerrar");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        const submitBtn = el("button", "btn btn--primary", "Agregar tarifa");
        submitBtn.type = "submit";
        actions.appendChild(closeBtn);
        actions.appendChild(submitBtn);

        form.appendChild(grid);
        form.appendChild(actions);

        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const priceMinor = parseBobToMinor(pPrice.value);
          if (priceMinor === null) {
            modalMsg = { type: "error", title: "Monto inválido.", messages: [] };
            paint();
            return;
          }
          const out = store.savePricingRule({
            courtId: pCourt.value,
            sportId: pSport.value || null,
            type: pType.value,
            label: pLabel.value || PRICING_TYPE_LABELS[pType.value],
            startTime: pStart.value,
            endTime: pEnd.value,
            priceMinor,
            validFrom: "2026-01-01",
            validUntil: "2027-12-31",
            active: true
          });
          modalMsg = out.ok
            ? { type: "success", title: "Tarifa registrada.", messages: [] }
            : { type: "error", title: "Error en tarifa:", messages: out.errors };
          paint();
        });

        body.appendChild(form);
        body.appendChild(el("hr", "modal-divider"));
        body.appendChild(el("h3", "", "Tarifas vigentes"));

        const list = el("ul", "meta-list");
        for (const pr of catalog.pricingRules || []) {
          list.appendChild(
            el(
              "li",
              "",
              `${findEntityName(catalog.courts, pr.courtId)} · ${pr.sportId ? findEntityName(catalog.sports, pr.sportId) : "Todas"} · ${PRICING_TYPE_LABELS[pr.type] || pr.type} (${pr.startTime}–${pr.endTime}): ${formatCurrencyBob(pr.priceMinor, symbol)}`
            )
          );
        }
        body.appendChild(list);
      }

      paint();
    }
  });
}

function openUsageRulesModal(store, modal) {
  let modalMsg = null;
  modal.open({
    title: "Normas de Uso",
    subtitle: "Define calzado permitido, aforo máximo y balón por cancha, modalidad o superficie.",
    size: "lg",
    renderContent(body, { close }) {
      function paint() {
        body.replaceChildren();
        const { catalog } = store.getState();

        if (modalMsg) {
          body.appendChild(
            createMessageBanner(modalMsg.type, modalMsg.title, modalMsg.messages)
          );
        }

        const form = el("form", "");
        const grid = el("div", "form-grid");

        const rCourt = el("select", "field-control");
        const rCourtAll = el("option", "", "Cualquier cancha");
        rCourtAll.value = "";
        rCourt.appendChild(rCourtAll);
        for (const c of catalog.courts || []) {
          const opt = el("option", "", c.name);
          opt.value = c.id;
          rCourt.appendChild(opt);
        }

        const rSport = el("select", "field-control");
        const rSportAll = el("option", "", "Cualquier modalidad");
        rSportAll.value = "";
        rSport.appendChild(rSportAll);
        for (const s of catalog.sports || []) {
          const opt = el("option", "", s.name);
          opt.value = s.id;
          rSport.appendChild(opt);
        }

        const rSurface = el("input", "field-control");
        rSurface.placeholder = "Ej. Césped sintético (opcional)";
        const rFootwear = el("input", "field-control");
        rFootwear.required = true;
        rFootwear.placeholder = "Ej. Tenis turf / suela lisa";
        const rCap = el("input", "field-control");
        rCap.type = "number";
        rCap.min = "1";
        rCap.required = true;
        rCap.value = "14";
        const rBall = el("input", "field-control");
        rBall.required = true;
        rBall.placeholder = "Ej. Balón N° 4 futsal";
        const rNotes = el("input", "field-control");
        rNotes.placeholder = "Observación adicional";

        grid.appendChild(createFieldGroup("Cancha", "modal-r-court", rCourt));
        grid.appendChild(createFieldGroup("Modalidad", "modal-r-sport", rSport));
        grid.appendChild(createFieldGroup("Superficie", "modal-r-surface", rSurface));
        grid.appendChild(createFieldGroup("Calzado permitido", "modal-r-footwear", rFootwear));
        grid.appendChild(createFieldGroup("Aforo máximo", "modal-r-cap", rCap));
        grid.appendChild(createFieldGroup("Balón", "modal-r-ball", rBall));
        grid.appendChild(createFieldGroup("Notas", "modal-r-notes", rNotes));

        const actions = el("div", "form-actions");
        const closeBtn = el("button", "btn", "Cerrar");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        const submitBtn = el("button", "btn btn--primary", "Agregar norma");
        submitBtn.type = "submit";
        actions.appendChild(closeBtn);
        actions.appendChild(submitBtn);

        form.appendChild(grid);
        form.appendChild(actions);

        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const out = store.saveUsageRule({
            courtId: rCourt.value || null,
            sportId: rSport.value || null,
            surface: rSurface.value || null,
            allowedFootwear: rFootwear.value,
            maxCapacity: Number(rCap.value),
            ballType: rBall.value,
            notes: rNotes.value,
            mandatoryAcceptance: true
          });
          modalMsg = out.ok
            ? { type: "success", title: "Norma de uso registrada.", messages: [] }
            : { type: "error", title: "Error en norma:", messages: out.errors };
          paint();
        });

        body.appendChild(form);
        body.appendChild(el("hr", "modal-divider"));
        body.appendChild(el("h3", "", "Normas configuradas"));

        const list = el("ul", "meta-list");
        for (const ur of catalog.usageRules || []) {
          list.appendChild(
            el(
              "li",
              "",
              `${ur.courtId ? findEntityName(catalog.courts, ur.courtId) : "General"} · ${ur.sportId ? findEntityName(catalog.sports, ur.sportId) : "Todas"} · ${ur.surface || "Cualquier superficie"}: ${ur.allowedFootwear} (Máx. ${ur.maxCapacity}, ${ur.ballType})`
            )
          );
        }
        body.appendChild(list);
      }

      paint();
    }
  });
}

function openBlocksModal(store, modal) {
  let modalMsg = null;
  modal.open({
    title: "Bloqueos Manuales (Clima / Mantenimiento)",
    subtitle: "Inhabilita franjas horarias puntuales por mantenimiento o eventos climáticos.",
    size: "lg",
    renderContent(body, { close }) {
      function paint() {
        body.replaceChildren();
        const { catalog } = store.getState();

        if (modalMsg) {
          body.appendChild(
            createMessageBanner(modalMsg.type, modalMsg.title, modalMsg.messages)
          );
        }

        const form = el("form", "");
        const grid = el("div", "form-grid");

        const bCourt = el("select", "field-control");
        for (const c of catalog.courts || []) {
          const opt = el("option", "", c.name);
          opt.value = c.id;
          bCourt.appendChild(opt);
        }
        const bDate = el("input", "field-control");
        bDate.type = "date";
        bDate.required = true;
        bDate.value = getTodayIsoInLaPaz();

        const bStart = el("input", "field-control");
        bStart.type = "time";
        bStart.value = "14:00";

        const bEnd = el("input", "field-control");
        bEnd.type = "time";
        bEnd.value = "16:00";

        const bReason = el("select", "field-control");
        for (const r of Object.values(BLOCK_REASON)) {
          const opt = el("option", "", BLOCK_REASON_LABELS[r] || r);
          opt.value = r;
          bReason.appendChild(opt);
        }
        const bDesc = el("input", "field-control");
        bDesc.placeholder = "Detalle del bloqueo";

        grid.appendChild(createFieldGroup("Cancha", "modal-b-court", bCourt));
        grid.appendChild(createFieldGroup("Fecha", "modal-b-date", bDate));
        grid.appendChild(createFieldGroup("Desde", "modal-b-start", bStart));
        grid.appendChild(createFieldGroup("Hasta", "modal-b-end", bEnd));
        grid.appendChild(createFieldGroup("Motivo", "modal-b-reason", bReason));
        grid.appendChild(createFieldGroup("Descripción", "modal-b-desc", bDesc));

        const impactBox = el("div", "");
        function updateImpactPreview() {
          const impact = store.previewBlockImpact({
            courtId: bCourt.value,
            date: bDate.value,
            startTime: bStart.value,
            endTime: bEnd.value
          });
          impactBox.replaceChildren();
          const affected = [];
          for (const r of impact.reservations) {
            affected.push(`Reserva ${r.id} (${r.customer?.name}, ${r.startTime}–${r.endTime})`);
          }
          for (const rb of impact.recurringBookings) {
            affected.push(`Turno fijo ${rb.id} (${rb.customer?.name}, ${rb.startTime}–${rb.endTime})`);
          }
          if (affected.length > 0) {
            impactBox.appendChild(
              createMessageBanner(
                "warn",
                "Impacto detectado en esta franja (reprograma o agrega excepción desde Reservas):",
                affected
              )
            );
          }
        }
        for (const ctrl of [bCourt, bDate, bStart, bEnd]) {
          ctrl.addEventListener("change", updateImpactPreview);
        }

        const actions = el("div", "form-actions");
        const closeBtn = el("button", "btn", "Cerrar");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        const submitBtn = el("button", "btn btn--primary", "Crear bloqueo");
        submitBtn.type = "submit";
        actions.appendChild(closeBtn);
        actions.appendChild(submitBtn);

        form.appendChild(grid);
        form.appendChild(impactBox);
        form.appendChild(actions);
        updateImpactPreview();

        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const impact = store.previewBlockImpact({
            courtId: bCourt.value,
            date: bDate.value,
            startTime: bStart.value,
            endTime: bEnd.value
          });
          const out = store.addBlock({
            courtId: bCourt.value,
            date: bDate.value,
            startTime: bStart.value,
            endTime: bEnd.value,
            reason: bReason.value,
            description: bDesc.value
          });
          if (!out.ok) {
            modalMsg = { type: "error", title: "Error al crear bloqueo:", messages: out.errors };
          } else if (impact.reservations.length > 0 || impact.recurringBookings.length > 0) {
            modalMsg = {
              type: "warn",
              title: "Bloqueo registrado con elementos impactados:",
              messages: [
                `${impact.reservations.length} reserva(s) y ${impact.recurringBookings.length} turno(s) fijo(s) coinciden con la franja. Gestiona su reprogramación o excepción desde "Reservas y Turnos".`
              ]
            };
          } else {
            modalMsg = { type: "success", title: "Bloqueo registrado.", messages: [] };
          }
          paint();
        });

        body.appendChild(form);
        body.appendChild(el("hr", "modal-divider"));
        body.appendChild(el("h3", "", "Bloqueos activos"));

        if ((catalog.blocks || []).length === 0) {
          body.appendChild(el("p", "slot-detail", "No hay bloqueos registrados."));
        } else {
          const tableWrap = el("div", "table-scroll");
          const table = el("table", "data-table");
          const thead = document.createElement("thead");
          const hr = document.createElement("tr");
          for (const h of ["Fecha y hora", "Cancha", "Motivo", "Detalle", "Acción"]) {
            hr.appendChild(el("th", "cell-nowrap", h));
          }
          thead.appendChild(hr);
          table.appendChild(thead);

          const tbody = document.createElement("tbody");
          for (const bl of catalog.blocks || []) {
            const tr = document.createElement("tr");
            tr.appendChild(el("td", "cell-nowrap", `${bl.date} ${bl.startTime}–${bl.endTime}`));
            tr.appendChild(el("td", "", findEntityName(catalog.courts, bl.courtId)));
            tr.appendChild(el("td", "cell-nowrap", BLOCK_REASON_LABELS[bl.reason] || bl.reason));
            tr.appendChild(el("td", "", bl.description || "-"));
            const actTd = el("td", "cell-nowrap");
            const delBtn = el("button", "btn btn--sm btn--danger", "Quitar");
            delBtn.type = "button";
            delBtn.addEventListener("click", () => {
              if (!window.confirm(`¿Eliminar bloqueo ${bl.id}?`)) return;
              store.deleteBlock(bl.id);
              modalMsg = { type: "success", title: "Bloqueo eliminado.", messages: [] };
              paint();
            });
            actTd.appendChild(delBtn);
            tr.appendChild(actTd);
            tbody.appendChild(tr);
          }
          table.appendChild(tbody);
          tableWrap.appendChild(table);
          body.appendChild(tableWrap);
        }
      }

      paint();
    }
  });
}

function openBackupModal(store, modal) {
  let importPreview = null;
  let modalMsg = null;

  modal.open({
    title: "Respaldo e Intercambio JSON",
    subtitle: "Exporta copias locales, valida archivos antes de importar o restaura la semilla.",
    renderContent(body, { close }) {
      function paint() {
        body.replaceChildren();

        if (modalMsg) {
          body.appendChild(
            createMessageBanner(modalMsg.type, modalMsg.title, modalMsg.messages)
          );
        }

        body.appendChild(
          createMessageBanner("info", "Protección de datos:", [
            "Un archivo corrupto o con solapamientos será rechazado y nunca destruirá el estado vigente."
          ])
        );

        const controls = el("div", "actions-row");
        const exportBtn = el("button", "btn btn--primary", "Exportar JSON");
        exportBtn.type = "button";
        exportBtn.addEventListener("click", () => {
          const jsonText = store.exportJson();
          const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `reserva_canchas_backup_${getTodayIsoInLaPaz()}.json`;
          a.click();
          URL.revokeObjectURL(url);
        });

        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = "application/json,.json";
        fileInput.setAttribute("aria-label", "Seleccionar archivo JSON para importar");
        fileInput.addEventListener("change", async () => {
          const file = fileInput.files?.[0];
          if (!file) return;
          const text = await file.text();
          importPreview = store.previewImportJson(text);
          modalMsg = null;
          paint();
        });

        const resetBtn = el("button", "btn btn--danger", "Restaurar datos semilla");
        resetBtn.type = "button";
        resetBtn.addEventListener("click", () => {
          if (!window.confirm("¿Restaurar la semilla inicial? Se perderán cambios locales no exportados.")) {
            return;
          }
          const out = store.resetToSeed();
          importPreview = null;
          modalMsg = out.ok
            ? { type: "success", title: "Semilla restaurada.", messages: [] }
            : { type: "error", title: "Error:", messages: out.errors };
          paint();
        });

        controls.appendChild(exportBtn);
        controls.appendChild(fileInput);
        controls.appendChild(resetBtn);
        body.appendChild(controls);

        if (importPreview) {
          if (!importPreview.ok) {
            body.appendChild(
              createMessageBanner(
                "error",
                "Importación rechazada (datos vigentes intactos):",
                importPreview.errors
              )
            );
          } else {
            const s = importPreview.summary;
            const box = el("div", "quote-box");
            box.appendChild(
              el(
                "p",
                "",
                `Archivo válido: ${s.venueName} · ${s.courtsCount} canchas · ${s.reservationsCount} reservas · ${s.blocksCount} bloqueos · ${s.paymentsCount} pagos.`
              )
            );
            const confirmBtn = el("button", "btn btn--primary", "Confirmar reemplazo de datos");
            confirmBtn.type = "button";
            confirmBtn.addEventListener("click", () => {
              const out = store.applyImportedCatalog(importPreview.catalog);
              importPreview = null;
              modalMsg = out.ok
                ? { type: "success", title: "Respaldo JSON importado correctamente.", messages: [] }
                : { type: "error", title: "Error:", messages: out.errors };
              paint();
            });
            box.appendChild(confirmBtn);
            body.appendChild(box);
          }
        }

        const actions = el("div", "form-actions");
        const closeBtn = el("button", "btn", "Cerrar");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        actions.appendChild(closeBtn);
        body.appendChild(actions);
      }

      paint();
    }
  });
}

export function renderAdminView(container, store, context) {
  const { modal } = context;
  const { catalog } = store.getState();
  container.replaceChildren();

  const section = el("section", "section-block");
  const header = el("div", "section-header");
  const titles = el("div", "section-header__titles");
  titles.appendChild(el("h1", "section-title", "Administración del Predio"));
  titles.appendChild(
    el(
      "p",
      "section-lead",
      "Selecciona una tarjeta para abrir su formulario de configuración en una ventana modal."
    )
  );
  header.appendChild(titles);
  header.appendChild(
    el("span", "demo-chip", "Panel local · No equivale a autenticación segura")
  );
  section.appendChild(header);

  const tilesGrid = el("div", "admin-tile-grid");

  tilesGrid.appendChild(
    createAdminTile({
      iconPaths: ADMIN_ICONS.venue,
      badgeText: `Anticipo ${catalog.venue.advancePercentage}%`,
      title: "Políticas y Parámetros",
      description: "Configura anticipo requerido, prioridad promocional y política climática.",
      onClick: () => openVenueConfigModal(store, modal)
    })
  );

  tilesGrid.appendChild(
    createAdminTile({
      iconPaths: ADMIN_ICONS.courts,
      badgeText: `${(catalog.courts || []).length} canchas`,
      title: "Canchas Polifuncionales",
      description: "Crea, edita, activa o desactiva canchas y sus modalidades deportivas.",
      onClick: () => openCourtsModal(store, modal)
    })
  );

  tilesGrid.appendChild(
    createAdminTile({
      iconPaths: ADMIN_ICONS.pricing,
      badgeText: `${(catalog.pricingRules || []).length} tarifas`,
      title: "Tarifas por Franja",
      description: "Registra tarifas diurnas, nocturnas y promocionales en Bs.",
      onClick: () => openPricingModal(store, modal)
    })
  );

  tilesGrid.appendChild(
    createAdminTile({
      iconPaths: ADMIN_ICONS.rules,
      badgeText: `${(catalog.usageRules || []).length} normas`,
      title: "Normas de Uso",
      description: "Define calzado permitido, aforo máximo y balón por cancha o superficie.",
      onClick: () => openUsageRulesModal(store, modal)
    })
  );

  tilesGrid.appendChild(
    createAdminTile({
      iconPaths: ADMIN_ICONS.blocks,
      badgeText: `${(catalog.blocks || []).length} bloqueos`,
      title: "Bloqueos Manuales",
      description: "Registra bloqueos por mantenimiento, lluvia, granizo o frío intenso.",
      onClick: () => openBlocksModal(store, modal)
    })
  );

  tilesGrid.appendChild(
    createAdminTile({
      iconPaths: ADMIN_ICONS.backup,
      badgeText: "JSON local",
      title: "Respaldo e Importación",
      description: "Exporta copias de seguridad, valida archivos JSON o restaura la semilla.",
      onClick: () => openBackupModal(store, modal)
    })
  );

  section.appendChild(tilesGrid);
  container.appendChild(section);
}
