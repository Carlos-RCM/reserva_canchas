# Plan de pruebas

## Dominio
- Solapamiento parcial/total y reservas consecutivas.
- Misma franja en canchas distintas.
- Conflictos con turno fijo, excepción y bloqueo.
- Cancha inactiva/fuera de horario.
- Aceptación obligatoria de normas.
- Reglas por modalidad/superficie.
- Tarifas diurnas/nocturnas/promocionales y prioridad.
- Anticipo, redondeo, pagos parciales, saldo y pago completo.
- Cancelación libera horario; No show conserva historial.

## Infraestructura
- Carga JSON seed.
- Persistencia tras recarga.
- localStorage corrupto/no disponible.
- Exportación válida.
- Importación corrupta, IDs duplicados o referencias inválidas no reemplazan datos actuales.
- Versionado/migración de esquema.

## UI
- Cancha → fecha → horario → normas/aceptación → datos → confirmación.
- Admin: cancha, tarifa, reglas, bloqueo, reserva y pago.
- Filtros fecha/cancha/cliente.
- Teclado Tab/Enter/Espacio, foco visible y contraste.
- Responsive móvil/tablet/escritorio.
- Mensajes claros de error, éxito y ausencia de disponibilidad.

## Auditoría manual de Fase 3
- Escritorio: 1440 × 900 px, sin desbordamiento horizontal en la página.
- Móvil: 390 × 844 px, sin desbordamiento horizontal de la página; los contenidos de tablas pueden desplazarse dentro de `table-scroll`.
- Navegación móvil: el menú abre/cierra y actualiza `aria-expanded` y `aria-label`.
- Teclado: el primer elemento enfocable es el enlace "Saltar al contenido principal".
- Reportes: ruta `#/reportes` carga el título, KPIs, tablas y controles sin errores visuales ni JavaScript detectables.

No presentar pruebas en una sola pestaña como garantía de concurrencia entre dispositivos.

## Estado actual (Fase 3 + Separación Cliente/Administrador)
Ejecutables vía `npm test` (`node --test tests/**/*.test.js`, 27 pruebas automatizadas):
- `tests/domain/schema.test.js`: validación de fechas/horas, aceptación de `data/datos.json`, rechazo de IDs duplicados, referencias rotas, canchas polifuncionales sin modalidades, horarios invertidos, montos inválidos y proyección de los 4 estados (`Libre`, `Reservado`, `Bloqueado`, `Fijo`) en `buildCourtSeedTimeline`.
- `tests/domain/phase1-business.test.js`: intervalos semiabiertos `[inicio, fin)`, reservas consecutivas válidas vs. cruces parciales/totales, canchas distintas simultáneas, bloqueos, turnos fijos y excepciones, cancha inactiva, fuera de horario y rechazo de fechas/horarios pasados respecto a `nowIso`, prioridad promocional y franjas mixtas, aceptación obligatoria de normas, pagos parciales/totales sin exceder saldo, validación de anticipo mínimo antes de confirmar, excepción auditada, confirmación en 1 paso al pagar anticipo, retención (`holdExpiresAt`), declaración `paymentClaim`, límite `maxPendingPerPhone`, cancelación liberando horario con historial, administración de canchas y reportes básicos.
- `tests/domain/phase2-operations.test.js`: expansión de ocurrencias de turnos fijos, detección de conflictos y omisión opcional de fechas ocupadas como excepciones, alta/retiro de excepciones validado, pausa/reactivación de series, detección de impacto de bloqueos climáticos, reprogramación bajo políticas `KEEP_ORIGINAL_PRICE` y `RECALCULATE_RATE` con historial, calendario semanal de 7 días y filtros ampliados.
- `tests/application/catalog-store.test.js`: persistencia y recarga en `localStorage`, recuperación ante JSON corrupto almacenado, exportación/importación JSON rechazando archivos corruptos, versiones incompatibles, recurrencias inválidas o solapadas, pagos inconsistentes y conflictos sin perder el estado vigente, además de exportación CSV UTF-8 de reportes con filtros aplicados.
- `tests/infrastructure/seed-data.test.js`: manejo seguro de JSON corrupto en `parseSeedJson`, carga integral vía `loadInitialCatalog` y formato `BOB`/`America/La_Paz` en `clock.js`.
- `tests/presentation/router.test.js`: ruta inicial por defecto `#inicio` y aislamiento de rutas permitidas entre perfil `Cliente` (`disponibilidad`) y perfil `Administrador` (`reservas`, `admin`, `reportes`).
