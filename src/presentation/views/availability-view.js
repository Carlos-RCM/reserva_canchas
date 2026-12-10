/**
 * Vista rediseñada de Disponibilidad, Calendario Semanal y Modal de Reserva Puntual.
 */

import { addDaysIso } from "../../domain/recurring-booking.js";
import { GRID_SLOT_STATE, RESERVATION_STATUS } from "../../domain/schema.js";
import { formatCurrencyBob, getTodayIsoInLaPaz } from "../../infrastructure/clock.js";
import {
  PRICING_TYPE_LABELS,
  SLOT_STATE_META,
  createFieldGroup,
  createMessageBanner,
  createStatusLegend,
  el,
  findEntityName
} from "../components/status-legend.js";

const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function getRulesForCourt(catalog, court) {
  return (catalog.usageRules || []).filter(
    (rule) =>
      (rule.courtId === null || rule.courtId === court.id) &&
      (!rule.surface || rule.surface === court.surface) &&
      (!rule.sportId || court.sportIds.includes(rule.sportId))
  );
}

function openCourtDetailsModal({ catalog, court, modal, onStartBooking }) {
  const symbol = catalog.venue.currencySymbol || "Bs";
  const pricing = (catalog.pricingRules || []).filter((p) => p.active && p.courtId === court.id);
  const rules = getRulesForCourt(catalog, court);

  modal.open({
    title: court.name,
    subtitle: `${court.surface} · ${court.active ? "Cancha activa" : "Cancha inactiva"}`,
    size: "md",
    renderContent(body, { close, setFooter }) {
      const infoBlock = el("div", "modal-block");
      infoBlock.appendChild(el("h3", "modal-block__title", "Información general y modalidades"));
      infoBlock.appendChild(
        el(
          "p",
          "slot-detail num-tabular",
          `Aforo base: ${court.capacity} personas · Horario operativo: ${court.openingHours.start}–${court.openingHours.end}`
        )
      );
      if (court.description) {
        infoBlock.appendChild(el("p", "", court.description));
      }
      const tagList = el("ul", "tag-list");
      for (const sid of court.sportIds) {
        tagList.appendChild(el("li", "tag", findEntityName(catalog.sports, sid)));
      }
      infoBlock.appendChild(tagList);
      body.appendChild(infoBlock);

      const priceBlock = el("div", "modal-block");
      priceBlock.appendChild(el("h3", "modal-block__title", "Tarifas activas"));
      if (pricing.length === 0) {
        priceBlock.appendChild(el("p", "slot-detail", "Sin tarifas activas configuradas."));
      } else {
        const priceList = el("ul", "meta-list num-tabular");
        for (const p of pricing) {
          const label = PRICING_TYPE_LABELS[p.type] || p.type;
          const amount = formatCurrencyBob(p.priceMinor, symbol);
          priceList.appendChild(el("li", "", `${label} (${p.startTime}–${p.endTime}): ${amount}`));
        }
        priceBlock.appendChild(priceList);
      }
      body.appendChild(priceBlock);

      const rulesBlock = el("div", "modal-block");
      rulesBlock.appendChild(el("h3", "modal-block__title", "Normas de uso aplicables"));
      if (rules.length === 0) {
        rulesBlock.appendChild(el("p", "slot-detail", "Sin normas específicas adicionales registradas."));
      } else {
        const rulesList = el("ul", "meta-list");
        for (const r of rules) {
          rulesList.appendChild(
            el(
              "li",
              "",
              `${r.sportId ? findEntityName(catalog.sports, r.sportId) : "General"}: ${r.allowedFootwear} Máx. ${r.maxCapacity} personas. Balón: ${r.ballType}.${r.notes ? ` ${r.notes}` : ""}`
            )
          );
        }
        rulesBlock.appendChild(rulesList);
      }
      body.appendChild(rulesBlock);

      const footerButtons = [];
      const closeBtn = el("button", "btn", "Cerrar");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", close);
      footerButtons.push(closeBtn);

      if (court.active && typeof onStartBooking === "function") {
        const bookBtn = el("button", "btn btn--primary", "Reservar esta cancha");
        bookBtn.type = "button";
        bookBtn.addEventListener("click", () => {
          close();
          onStartBooking(court);
        });
        footerButtons.push(bookBtn);
      }
      setFooter(footerButtons);
    }
  });
}

function openBookingModal({ store, uiState, modal, onBooked }) {
  const { catalog } = store.getState();
  const symbol = catalog.venue.currencySymbol || "Bs";
  const activeCourts = (catalog.courts || []).filter((c) => c.active);

  if (activeCourts.length === 0) {
    modal.open({
      title: "Sin canchas activas",
      renderContent(body, { close, setFooter }) {
        body.appendChild(
          createMessageBanner("warn", "No hay canchas disponibles:", [
            "Activa al menos una cancha desde el panel de Administración para registrar reservas."
          ])
        );
        const closeBtn = el("button", "btn", "Cerrar");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        setFooter([closeBtn]);
      }
    });
    return;
  }

  const draft = {
    courtId:
      activeCourts.find((c) => c.id === uiState.formCourtId)?.id || activeCourts[0].id,
    sportId: uiState.formSportId || "",
    date: uiState.formDate || uiState.gridDate || getTodayIsoInLaPaz(),
    startTime: uiState.formStart || "18:00",
    endTime: uiState.formEnd || "19:00",
    acceptedRules: false
  };

  modal.open({
    title: "Solicitar reserva puntual",
    subtitle: "Completa los bloques, revisa la disponibilidad y acepta las normas para confirmar.",
    size: "lg",
    renderContent(body, { close, setFooter }) {
      const errorBox = el("div", "");
      const form = el("form", "");
      form.id = "booking-modal-form";

      const chosenCourt =
        activeCourts.find((c) => c.id === draft.courtId) || activeCourts[0];
      draft.courtId = chosenCourt.id;
      if (!chosenCourt.sportIds.includes(draft.sportId)) {
        draft.sportId = chosenCourt.sportIds[0] || "";
      }

      /* Bloque A: Selección de cancha, modalidad y horario */
      const blockA = el("div", "modal-block");
      blockA.appendChild(el("h3", "modal-block__title", "1. Cancha, modalidad y horario"));
      const row1 = el("div", "form-grid");

      const fCourt = el("select", "field-control");
      for (const c of activeCourts) {
        const opt = el("option", "", c.name);
        opt.value = c.id;
        fCourt.appendChild(opt);
      }
      fCourt.value = draft.courtId;

      const fSport = el("select", "field-control");
      function refreshSportsOptions() {
        const currentCourt =
          activeCourts.find((c) => c.id === fCourt.value) || activeCourts[0];
        fSport.replaceChildren();
        for (const sid of currentCourt.sportIds) {
          const opt = el("option", "", findEntityName(catalog.sports, sid));
          opt.value = sid;
          fSport.appendChild(opt);
        }
        if (currentCourt.sportIds.includes(draft.sportId)) {
          fSport.value = draft.sportId;
        } else {
          draft.sportId = currentCourt.sportIds[0] || "";
          fSport.value = draft.sportId;
        }
      }
      refreshSportsOptions();

      const fDate = el("input", "field-control");
      fDate.type = "date";
      fDate.required = true;
      fDate.min = getTodayIsoInLaPaz();
      fDate.value = draft.date;

      const fStart = el("input", "field-control");
      fStart.type = "time";
      fStart.required = true;
      fStart.step = "1800";
      fStart.value = draft.startTime;

      const fEnd = el("input", "field-control");
      fEnd.type = "time";
      fEnd.required = true;
      fEnd.step = "1800";
      fEnd.value = draft.endTime;

      row1.appendChild(createFieldGroup("Cancha", "modal-res-court", fCourt));
      row1.appendChild(createFieldGroup("Modalidad deportiva", "modal-res-sport", fSport));
      row1.appendChild(createFieldGroup("Fecha", "modal-res-date", fDate));
      row1.appendChild(createFieldGroup("Hora inicio", "modal-res-start", fStart));
      row1.appendChild(createFieldGroup("Hora fin", "modal-res-end", fEnd));
      blockA.appendChild(row1);

      /* Bloque B: Estado de disponibilidad y tarifa */
      const blockB = el("div", "modal-block");
      blockB.appendChild(el("h3", "modal-block__title", "2. Disponibilidad y resumen de tarifa"));
      const quoteContainer = el("div", "");
      blockB.appendChild(quoteContainer);

      /* Bloque C: Normas de uso y aceptación explícita */
      const blockC = el("div", "modal-block");
      blockC.appendChild(el("h3", "modal-block__title", "3. Normas de uso aplicables"));
      const rulesContainer = el("div", "");
      blockC.appendChild(rulesContainer);

      let currentQuote = null;

      function refreshQuoteAndRules() {
        draft.courtId = fCourt.value;
        draft.sportId = fSport.value;
        draft.date = fDate.value;
        draft.startTime = fStart.value;
        draft.endTime = fEnd.value;

        currentQuote = store.quoteReservation({
          courtId: draft.courtId,
          sportId: draft.sportId,
          date: draft.date,
          startTime: draft.startTime,
          endTime: draft.endTime
        });

        quoteContainer.replaceChildren();
        if (!currentQuote.available) {
          quoteContainer.appendChild(
            createMessageBanner("error", "Horario no disponible:", currentQuote.availabilityReasons)
          );
        } else if (!currentQuote.pricing.ok) {
          quoteContainer.appendChild(
            createMessageBanner("warn", "Sin tarifa aplicable:", [currentQuote.pricing.error])
          );
        } else {
          const box = el("div", "quote-box num-tabular");
          box.appendChild(
            el(
              "strong",
              "",
              `Horario libre · Total: ${formatCurrencyBob(currentQuote.pricing.totalMinor, symbol)} · Anticipo (${catalog.venue.advancePercentage}%): ${formatCurrencyBob(currentQuote.advanceMinor, symbol)}`
            )
          );
          const breakdownList = el("ul", "meta-list");
          for (const item of currentQuote.pricing.breakdown) {
            breakdownList.appendChild(
              el(
                "li",
                "",
                `${item.label} (${PRICING_TYPE_LABELS[item.type] || item.type}, ${item.durationMinutes} min): ${formatCurrencyBob(item.subtotalMinor, symbol)}`
              )
            );
          }
          box.appendChild(breakdownList);
          quoteContainer.appendChild(box);
        }

        rulesContainer.replaceChildren();
        const rulesBox = el("div", "rules-box");
        if (currentQuote.rules.length === 0) {
          rulesBox.appendChild(el("p", "slot-detail", "Sin normas específicas adicionales registradas."));
        } else {
          const ul = el("ul", "meta-list");
          for (const r of currentQuote.rules) {
            ul.appendChild(
              el(
                "li",
                "",
                `Calzado: ${r.allowedFootwear} | Aforo máx.: ${r.maxCapacity} | Balón: ${r.ballType}${r.notes ? ` | ${r.notes}` : ""}`
              )
            );
          }
          rulesBox.appendChild(ul);
        }

        const acceptWrap = el("div", "rules-accept-box");
        const acceptLabel = el("label", "checkbox-item");
        const acceptCheck = document.createElement("input");
        acceptCheck.type = "checkbox";
        acceptCheck.id = "modal-res-accept";
        acceptCheck.checked = draft.acceptedRules;
        acceptCheck.addEventListener("change", () => {
          draft.acceptedRules = acceptCheck.checked;
        });
        acceptLabel.appendChild(acceptCheck);
        acceptLabel.appendChild(
          el("span", "", "He leído y acepto explícitamente las normas de uso aplicables.")
        );
        acceptWrap.appendChild(acceptLabel);
        rulesBox.appendChild(acceptWrap);
        rulesContainer.appendChild(rulesBox);
      }

      fCourt.addEventListener("change", () => {
        refreshSportsOptions();
        refreshQuoteAndRules();
      });
      for (const ctrl of [fSport, fDate, fStart, fEnd]) {
        ctrl.addEventListener("change", refreshQuoteAndRules);
      }

      /* Bloque D: Datos del solicitante */
      const blockD = el("div", "modal-block");
      blockD.appendChild(el("h3", "modal-block__title", "4. Datos del solicitante"));
      const row2 = el("div", "form-grid");
      const fName = el("input", "field-control");
      fName.type = "text";
      fName.required = true;
      fName.placeholder = "Ej. Club Villa Adela";

      const fPhone = el("input", "field-control");
      fPhone.type = "tel";
      fPhone.required = true;
      fPhone.placeholder = "Ej. 70000001";

      const fNotes = el("input", "field-control");
      fNotes.type = "text";
      fNotes.placeholder = "Observación opcional";

      row2.appendChild(createFieldGroup("Nombre / Equipo", "modal-res-name", fName));
      row2.appendChild(createFieldGroup("Teléfono / WhatsApp", "modal-res-phone", fPhone));
      row2.appendChild(createFieldGroup("Notas", "modal-res-notes", fNotes));
      blockD.appendChild(row2);

      /* Bloque E: Anticipo y declaración de pago */
      const blockE = el("div", "modal-block");
      blockE.appendChild(el("h3", "modal-block__title", "5. Anticipo y declaración de pago"));
      const holdMin = catalog.venue.holdMinutes ?? 30;
      blockE.appendChild(
        el(
          "p",
          "slot-detail",
          holdMin > 0
            ? `Tu solicitud ingresará como Pendiente con retención de ${holdMin} minutos hasta que el administrador verifique y registre el anticipo.`
            : "Tu solicitud ingresará como Pendiente hasta que el administrador verifique y registre el anticipo."
        )
      );

      const claimGrid = el("div", "form-grid");
      const fClaimMethod = el("select", "field-control");
      for (const [val, label] of [
        ["CASH_AT_VENUE", "Pagaré el anticipo en recepción"],
        ["QR", "Ya pagué por QR (verificación manual)"],
        ["TRANSFER", "Ya realicé transferencia (verificación manual)"]
      ]) {
        const opt = el("option", "", label);
        opt.value = val;
        fClaimMethod.appendChild(opt);
      }

      const fClaimRef = el("input", "field-control");
      fClaimRef.type = "text";
      fClaimRef.placeholder = "Ej. Comprobante #123456";
      const refGroup = createFieldGroup("Nro. de comprobante o referencia", "modal-res-claim-ref", fClaimRef);
      refGroup.hidden = true;

      fClaimMethod.addEventListener("change", () => {
        const needsRef = fClaimMethod.value === "QR" || fClaimMethod.value === "TRANSFER";
        refGroup.hidden = !needsRef;
        fClaimRef.required = needsRef;
      });

      claimGrid.appendChild(createFieldGroup("Modalidad de anticipo", "modal-res-claim-method", fClaimMethod));
      claimGrid.appendChild(refGroup);
      blockE.appendChild(claimGrid);

      form.appendChild(errorBox);
      form.appendChild(blockA);
      form.appendChild(blockB);
      form.appendChild(blockC);
      form.appendChild(blockD);
      form.appendChild(blockE);

      refreshQuoteAndRules();

      const cancelBtn = el("button", "btn", "Cancelar");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", close);

      const submitBtn = el("button", "btn btn--primary", "Solicitar pre-reserva");
      submitBtn.type = "submit";
      submitBtn.setAttribute("form", "booking-modal-form");
      setFooter([cancelBtn, submitBtn]);

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const result = store.createReservation({
          courtId: fCourt.value,
          sportId: fSport.value,
          date: fDate.value,
          startTime: fStart.value,
          endTime: fEnd.value,
          customerName: fName.value,
          customerPhone: fPhone.value,
          notes: fNotes.value,
          acceptedRules: Boolean(draft.acceptedRules),
          acceptedRuleIds: (currentQuote?.rules || []).map((r) => r.id),
          paymentClaim: {
            declaredMethod: fClaimMethod.value,
            reference: fClaimRef.value
          }
        });

        if (!result.ok) {
          errorBox.replaceChildren(
            createMessageBanner("error", "No se pudo registrar la solicitud:", result.errors)
          );
          body.scrollTop = 0;
          return;
        }

        close();
        onBooked(result.reservation);
      });

      body.appendChild(form);
    }
  });
}

function renderSlotCell({
  slot,
  court,
  date,
  startTime,
  endTime,
  symbol,
  store,
  uiState,
  modal,
  setLastReceipt
}) {
  const td = document.createElement("td");
  if (!slot) {
    td.appendChild(el("div", "slot-cell--offhours", "Fuera de horario"));
    return td;
  }

  if (slot.state === GRID_SLOT_STATE.FREE && slot.isPast) {
    td.appendChild(el("div", "slot-cell--offhours num-tabular", "Horario pasado"));
    return td;
  }

  if (slot.state === GRID_SLOT_STATE.FREE && court.active) {
    const quote = store.quoteReservation({
      courtId: court.id,
      sportId: court.sportIds[0] || "",
      date,
      startTime,
      endTime
    });
    const priceText = quote.pricing.ok
      ? formatCurrencyBob(quote.pricing.totalMinor, symbol)
      : "Ver tarifa";

    const btn = el("button", "slot-pick-btn");
    btn.type = "button";

    const topRow = el("div", "slot-pick-btn__top");
    topRow.appendChild(el("span", "badge badge--free", "Libre"));
    topRow.appendChild(el("span", "slot-pick-btn__price num-tabular", priceText));

    btn.appendChild(topRow);
    btn.appendChild(el("span", "slot-detail num-tabular", `${startTime}–${endTime} · Reservar`));
    btn.addEventListener("click", () => {
      uiState.formCourtId = court.id;
      uiState.formSportId = court.sportIds[0] || "";
      uiState.formDate = date;
      uiState.formStart = startTime;
      uiState.formEnd = endTime;
      openBookingModal({
        store,
        uiState,
        modal,
        onBooked(reservation) {
          uiState.gridDate = reservation.date;
          uiState.gridFeedback = {
            type: "success",
            title: "Reserva registrada:",
            messages: [
              `Código ${reservation.id} (${reservation.date} ${reservation.startTime}–${reservation.endTime}). Presiona "Último comprobante" en la cabecera para verlo o imprimirlo.`
            ]
          };
          setLastReceipt(reservation);
        }
      });
    });
    td.appendChild(btn);
    return td;
  }

  const isPendingHold =
    slot.state === GRID_SLOT_STATE.RESERVED &&
    slot.conflict?.status === RESERVATION_STATUS.PENDING;

  if (isPendingHold) {
    const cell = el("div", "slot-cell slot-cell--pending-hold");
    cell.appendChild(el("span", "badge badge--pending-hold", "Pre-reservado"));
    const holdLimit = slot.conflict?.holdExpiresAt
      ? ` · Hasta ${slot.conflict.holdExpiresAt.slice(11, 16)}`
      : "";
    cell.appendChild(el("span", "slot-detail", `${slot.detail}${holdLimit}`));
    td.appendChild(cell);
    return td;
  }

  const stateClass =
    slot.state === GRID_SLOT_STATE.RESERVED
      ? "slot-cell--reserved"
      : slot.state === GRID_SLOT_STATE.FIXED
        ? "slot-cell--fixed"
        : "slot-cell--blocked";
  const meta = SLOT_STATE_META[slot.state] || SLOT_STATE_META.BLOCKED;
  const cell = el("div", `slot-cell ${stateClass}`);
  cell.appendChild(el("span", `badge ${meta.badgeClass}`, meta.label));
  cell.appendChild(el("span", "slot-detail", slot.detail));
  td.appendChild(cell);
  return td;
}

function createCourtGallery(catalog, { onSelectCourt }) {
  const gallery = el("section", "court-gallery");
  gallery.setAttribute("aria-label", "Galería de canchas deportivas");

  const imageByCourt = {
    "cancha-1": "./assets/canchas/cancha-norte.jpg",
    "cancha-2": "./assets/canchas/cancha-techada.jpg",
    "cancha-3": "./assets/canchas/cancha-sur.jpg"
  };

  for (const court of catalog.courts || []) {
    const card = el("button", "court-gallery__card court-gallery__card--interactive");
    card.type = "button";
    card.setAttribute("aria-label", `Ver información, tarifas y normas de ${court.name}`);

    const image = document.createElement("img");
    image.src = imageByCourt[court.id] || imageByCourt["cancha-1"];
    image.alt = `Fotografía ilustrativa de ${court.name}`;
    image.loading = "eager";
    card.appendChild(image);

    const overlay = el("div", "court-gallery__overlay");
    overlay.appendChild(el("span", "court-gallery__surface", court.surface));
    overlay.appendChild(el("h2", "court-gallery__title", court.name));
    overlay.appendChild(
      el(
        "p",
        "court-gallery__meta",
        `${(court.sportIds || []).join(" · ")} · ${court.openingHours.start}–${court.openingHours.end}`
      )
    );
    overlay.appendChild(el("span", "court-gallery__hint", "Clic para ver normas y tarifas →"));
    card.appendChild(overlay);

    card.addEventListener("click", () => onSelectCourt(court));
    gallery.appendChild(card);
  }

  return gallery;
}

export function renderAvailabilityView(container, store, context) {
  const { uiState, modal, setLastReceipt } = context;
  const { catalog } = store.getState();
  const symbol = catalog.venue.currencySymbol || "Bs";
  const selectedDate = uiState.gridDate || getTodayIsoInLaPaz();
  const selectedCourtFilter = uiState.gridCourtFilter || "ALL";
  const viewMode = uiState.gridViewMode || "daily";

  container.replaceChildren();

  const gridSection = el("section", "section-block");
  gridSection.appendChild(
    createCourtGallery(catalog, {
      onSelectCourt(court) {
        openCourtDetailsModal({
          catalog,
          court,
          modal,
          onStartBooking(selectedCourt) {
            uiState.formCourtId = selectedCourt.id;
            uiState.formSportId = selectedCourt.sportIds[0] || "";
            uiState.formDate = selectedDate;
            openBookingModal({
              store,
              uiState,
              modal,
              onBooked(reservation) {
                uiState.gridDate = reservation.date;
                uiState.gridFeedback = {
                  type: "success",
                  title: "Reserva confirmada:",
                  messages: [
                    `Código ${reservation.id} (${reservation.date} ${reservation.startTime}–${reservation.endTime}). Presiona "Último comprobante" en la cabecera para verlo o imprimirlo.`
                  ]
                };
                setLastReceipt(reservation);
              }
            });
          }
        });
      }
    })
  );

  const headerBar = el("div", "section-header");
  const titles = el("div", "section-header__titles");
  titles.appendChild(el("h1", "section-title", "Disponibilidad y Canchas"));
  titles.appendChild(
    el(
      "p",
      "section-lead",
      "Selecciona una franja Libre en la grilla diaria o calendario semanal para reservar al instante."
    )
  );
  headerBar.appendChild(titles);

  if (catalog.isDemoData) {
    headerBar.appendChild(
      el(
        "span",
        "demo-chip num-tabular",
        `Datos demo editables · Anticipo ${catalog.venue.advancePercentage}%`
      )
    );
  }
  gridSection.appendChild(headerBar);

  if (uiState.gridFeedback) {
    gridSection.appendChild(
      createMessageBanner(
        uiState.gridFeedback.type,
        uiState.gridFeedback.title,
        uiState.gridFeedback.messages
      )
    );
  }

  const toolbar = el("div", "toolbar");

  const modeSelect = el("select", "field-control");
  for (const [val, label] of [
    ["daily", "Vista diaria (todas las canchas)"],
    ["weekly", "Calendario semanal (7 días)"]
  ]) {
    const opt = el("option", "", label);
    opt.value = val;
    modeSelect.appendChild(opt);
  }
  modeSelect.value = viewMode;

  const dateInput = el("input", "field-control");
  dateInput.type = "date";
  dateInput.value = selectedDate;

  const courtFilter = el("select", "field-control");
  if (viewMode === "daily") {
    const optAll = el("option", "", "Todas las canchas");
    optAll.value = "ALL";
    courtFilter.appendChild(optAll);
  }
  for (const court of catalog.courts || []) {
    const opt = el("option", "", court.name);
    opt.value = court.id;
    courtFilter.appendChild(opt);
  }
  if (viewMode === "weekly" && selectedCourtFilter === "ALL" && (catalog.courts || []).length > 0) {
    uiState.gridCourtFilter = catalog.courts[0].id;
  }
  courtFilter.value = uiState.gridCourtFilter || (viewMode === "weekly" ? catalog.courts?.[0]?.id : "ALL");

  const todayBtn = el("button", "btn", "Hoy (La Paz)");
  todayBtn.type = "button";
  todayBtn.addEventListener("click", () => {
    uiState.gridDate = getTodayIsoInLaPaz();
    renderAvailabilityView(container, store, context);
  });

  const newResBtn = el("button", "btn btn--primary", "+ Nueva reserva puntual");
  newResBtn.type = "button";
  newResBtn.addEventListener("click", () => {
    uiState.formDate = selectedDate;
    openBookingModal({
      store,
      uiState,
      modal,
      onBooked(reservation) {
        uiState.gridDate = reservation.date;
        uiState.gridFeedback = {
          type: "success",
          title: "Reserva confirmada:",
          messages: [
            `Código ${reservation.id} (${reservation.date} ${reservation.startTime}–${reservation.endTime}). Presiona "Último comprobante" en la cabecera para verlo o imprimirlo.`
          ]
        };
        setLastReceipt(reservation);
      }
    });
  });

  toolbar.appendChild(createFieldGroup("Vista", "grid-mode", modeSelect));
  toolbar.appendChild(
    createFieldGroup(viewMode === "weekly" ? "Inicio de semana" : "Fecha de consulta", "grid-date", dateInput)
  );
  toolbar.appendChild(createFieldGroup("Cancha", "grid-court", courtFilter));
  toolbar.appendChild(todayBtn);
  if (viewMode === "weekly") {
    const prevWeek = el("button", "btn", "← 7 días");
    prevWeek.type = "button";
    prevWeek.addEventListener("click", () => {
      uiState.gridDate = addDaysIso(selectedDate, -7) || selectedDate;
      renderAvailabilityView(container, store, context);
    });
    const nextWeek = el("button", "btn", "7 días →");
    nextWeek.type = "button";
    nextWeek.addEventListener("click", () => {
      uiState.gridDate = addDaysIso(selectedDate, 7) || selectedDate;
      renderAvailabilityView(container, store, context);
    });
    toolbar.appendChild(prevWeek);
    toolbar.appendChild(nextWeek);
  }
  toolbar.appendChild(newResBtn);
  gridSection.appendChild(toolbar);

  const legendBar = el("div", "legend-bar");
  legendBar.appendChild(createStatusLegend());
  legendBar.appendChild(el("span", "slot-detail", "Tarifas mostradas según horario y modalidad base"));
  gridSection.appendChild(legendBar);

  const tableMount = el("div", "table-scroll");
  if (viewMode === "weekly") {
    const chosenCourt =
      (catalog.courts || []).find((c) => c.id === courtFilter.value) || catalog.courts?.[0];
    if (!chosenCourt) {
      tableMount.appendChild(el("p", "empty-state", "No existen canchas registradas."));
    } else {
      const days = store.getWeeklyGrid(chosenCourt, selectedDate);
      const slotRanges = Array.from(
        new Set(days.flatMap((d) => d.slots.map((s) => `${s.startTime}–${s.endTime}`)))
      ).sort();

      const table = el("table", "data-table data-table--wide");
      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      headRow.appendChild(el("th", "cell-nowrap", `Franja (${chosenCourt.name})`));
      for (const day of days) {
        headRow.appendChild(el("th", "cell-nowrap", `${WEEKDAY_SHORT[day.weekday]} ${day.date}`));
      }
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      for (const range of slotRanges) {
        const [startTime, endTime] = range.split("–");
        const row = document.createElement("tr");
        row.appendChild(el("th", "cell-nowrap", range));
        for (const day of days) {
          const slot = day.slots.find((s) => s.startTime === startTime && s.endTime === endTime);
          row.appendChild(
            renderSlotCell({
              slot,
              court: chosenCourt,
              date: day.date,
              startTime,
              endTime,
              symbol,
              store,
              uiState,
              modal,
              setLastReceipt
            })
          );
        }
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      tableMount.appendChild(table);
    }
  } else {
    const visibleCourts = (catalog.courts || []).filter(
      (c) => (courtFilter.value || "ALL") === "ALL" || c.id === courtFilter.value
    );

    if (visibleCourts.length === 0) {
      tableMount.appendChild(el("p", "empty-state", "No existen canchas registradas."));
    } else {
      const timelines = visibleCourts.map((court) => ({
        court,
        slots: store.getGridForDate(court, selectedDate)
      }));
      const slotRanges = Array.from(
        new Set(timelines.flatMap((t) => t.slots.map((s) => `${s.startTime}–${s.endTime}`)))
      ).sort();

      const table = el("table", "data-table");
      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      headRow.appendChild(el("th", "cell-nowrap", "Franja horaria"));
      for (const entry of timelines) {
        headRow.appendChild(el("th", "", entry.court.name));
      }
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      for (const range of slotRanges) {
        const [startTime, endTime] = range.split("–");
        const row = document.createElement("tr");
        row.appendChild(el("th", "cell-nowrap", range));

        for (const entry of timelines) {
          const slot = entry.slots.find((s) => s.startTime === startTime && s.endTime === endTime);
          row.appendChild(
            renderSlotCell({
              slot,
              court: entry.court,
              date: selectedDate,
              startTime,
              endTime,
              symbol,
              store,
              uiState,
              modal,
              setLastReceipt
            })
          );
        }
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      tableMount.appendChild(table);
    }
  }
  gridSection.appendChild(tableMount);
  container.appendChild(gridSection);

  modeSelect.addEventListener("change", () => {
    uiState.gridViewMode = modeSelect.value;
    if (uiState.gridViewMode === "daily") {
      uiState.gridCourtFilter = "ALL";
    } else if (uiState.gridCourtFilter === "ALL") {
      uiState.gridCourtFilter = catalog.courts?.[0]?.id || "ALL";
    }
    renderAvailabilityView(container, store, context);
  });
  dateInput.addEventListener("change", () => {
    uiState.gridDate = dateInput.value || selectedDate;
    renderAvailabilityView(container, store, context);
  });
  courtFilter.addEventListener("change", () => {
    uiState.gridCourtFilter = courtFilter.value;
    renderAvailabilityView(container, store, context);
  });
}
