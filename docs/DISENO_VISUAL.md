# Identidad Visual y Rediseño UI/UX

Documentación del sistema visual deportivo-moderno implementado sobre la rama `feature/cr-mejoras-visuales`, manteniendo intacta la lógica de negocio, validaciones, `localStorage` e intercambio `.json`.

## 1. Sistema de diseño (`css/tokens.css`, `css/base.css`, `css/layout.css`)
- **Concepto:** Tablero/marcador deportivo limpio adaptado a El Alto (`America/La_Paz`, `BOB / Bs`).
- **Variables CSS (`:root`):**
  - Marca y superficies: `--color-bg`, `--color-surface`, `--color-surface-elevated`, `--color-primary`, `--color-accent-dark`.
  - Estados de grilla: `--color-free-*`, `--color-reserved-*`, `--color-blocked-*`, `--color-fixed-*`, `--color-offhours-*`.
  - Estados de pago: `--color-paid-*`, `--color-partial-*`, `--color-unpaid-*`.
- **Tipografía tabular:** `font-variant-numeric: tabular-nums` aplicado a horarios, tarifas, cifras en `Bs`, KPIs y tablas (`.num-tabular`).
- **Cabecera y barra de alcance compacta (`index.html`):** Se reemplazaron los banners verticales extensos por una barra superior discreta (`.scope-bar` con `<details class="scope-details">`) y un chip compacto (`.demo-chip`) para dar protagonismo inmediato al contenido operativo.

## 2. Mejoras por pantalla y componente (`css/components.css`, `src/presentation/`)
- **Modal Popup (`src/presentation/components/modal.js`):** Cabecera fija, cuerpo desplazable en pantallas pequeñas y pie fijo (`.app-modal__footer`) mediante `setFooter(...)`.
- **Disponibilidad y Modal de Reserva (`availability-view.js`):**
  - Barra unificada de controles (`.toolbar`) y leyenda compacta (`.legend-bar`).
  - Galería superior interactiva (`.court-gallery__card--interactive`): al hacer clic sobre la fotografía/título de una cancha se abre un Modal Popup con su información general, tarifas activas, normas de uso aplicables y acceso directo a reserva (eliminando las tarjetas repetidas del pie de página).
  - Celdas `Libre` con tarifa referencial en `Bs`, borde de acento lateral y estado `:hover` elevado; franjas anteriores a la hora actual marcadas como `Horario pasado` (no reservables); celdas `Reservado`, `Bloqueado`, `Fijo` y `Fuera de horario` diferenciadas semánticamente.
  - Modal de reserva organizado en 4 bloques (`.modal-block`): cancha/horario, disponibilidad y tarifa (con alerta SVG en conflictos), normas aplicables con aceptación explícita y datos del solicitante.
- **Reservas, Historial y Pagos (`reservations-view.js`):**
  - Columna **Finanzas** con badge semántico de pago y cifras tabulares alineadas (`Total`, `Pagado`, `Saldo`).
  - Columnas de **Código/Fecha** y **Cliente** compactadas en dos líneas, y botones de acción apilados verticalmente (`.actions-stack` + `.btn--action`) con ancho uniforme e icono SVG descriptivo para evitar desbordamiento horizontal.
- **Administración (`admin-view.js`):**
  - Cuadrícula fluida (`repeat(auto-fit, minmax(240px, 1fr))`) de 6 tarjetas-botón (`.admin-tile`) con iconos SVG enmarcados, insignia numérica, descripción inferior y CTA visual de apertura modal.
- **Reportes (`reports-view.js`):**
  - KPIs con énfasis numérico en `Bs`, barra proporcional **Cobrado vs. Pendiente** (`.progress-track`) y tarjetas con barra proporcional por método manual (`Efectivo`, `Transferencia`, `QR`, `Otro`).
- **Separación de espacios Cliente / Administrador (`landing-view.js`, `router.js`, `main.js`):**
  - Pantalla de presentación inicial (`#inicio`) con dos tarjetas-botón prominentes: **Cliente** y **Administrador**.
  - En modo **Cliente** la navegación expone únicamente **Disponibilidad y Canchas** (más comprobante si aplica y **Cambiar perfil**).
  - En modo **Administrador** la navegación expone **Reservas y Turnos**, **Administración** y **Reportes** (más comprobante y **Cambiar perfil**). No simula sesiones ni contraseñas; la autenticación real queda diferida a la futura etapa con backend.
