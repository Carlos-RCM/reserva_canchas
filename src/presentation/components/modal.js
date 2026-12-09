/**
 * Componente Modal accesible basado en <dialog> reutilizado por todas las vistas.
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
    renderContent(body, { close });

    dialogElement.appendChild(header);
    dialogElement.appendChild(body);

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
