/**
 * Componente Modal accesible basado en <dialog> con cabecera y pie fijos (rediseño UI).
 */

import { el } from "./status-legend.js";

export function createModalManager(dialogElement) {
  let activeCloseHandler = null;

  function close() {
    if (!dialogElement) return;
    if (dialogElement.open) {
      dialogElement.close();
    }
    dialogElement.replaceChildren();
    if (typeof activeCloseHandler === "function") {
      const cb = activeCloseHandler;
      activeCloseHandler = null;
      cb();
    }
  }

  function open({ title, subtitle = "", size = "md", onClose = null, renderContent }) {
    if (!dialogElement) return;
    activeCloseHandler = onClose;
    dialogElement.className = `app-modal app-modal--${size}`;
    dialogElement.replaceChildren();

    const header = el("div", "app-modal__header no-print");
    const titleWrap = el("div", "app-modal__titles");
    titleWrap.appendChild(el("h2", "app-modal__title", title));
    if (subtitle) {
      titleWrap.appendChild(el("p", "app-modal__subtitle", subtitle));
    }

    const closeBtn = el("button", "btn btn--sm app-modal__close", "Cerrar");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Cerrar ventana");
    closeBtn.addEventListener("click", close);

    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    const body = el("div", "app-modal__body");
    const footer = el("div", "app-modal__footer no-print");
    footer.hidden = true;

    function setFooter(nodes) {
      footer.replaceChildren();
      const list = Array.isArray(nodes) ? nodes : [nodes];
      const valid = list.filter(Boolean);
      if (valid.length === 0) {
        footer.hidden = true;
        return;
      }
      for (const n of valid) footer.appendChild(n);
      footer.hidden = false;
    }

    renderContent(body, { close, setFooter });

    dialogElement.appendChild(header);
    dialogElement.appendChild(body);
    dialogElement.appendChild(footer);

    if (!dialogElement.open) {
      dialogElement.showModal();
    }
  }

  if (dialogElement) {
    dialogElement.addEventListener("click", (event) => {
      if (event.target === dialogElement) {
        close();
      }
    });
    dialogElement.addEventListener("cancel", (event) => {
      event.preventDefault();
      close();
    });
  }

  return { open, close };
}
