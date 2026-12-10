# Decisiones y pendientes

| ID | Decisión | Estado |
|---|---|---|
| DT-01 | Frontend HTML5/CSS3/JS ES6+ | Confirmada por documento |
| DT-02 | Catálogo `data/datos.json` | Confirmada |
| DT-03 | Persistencia localStorage y backup JSON | Confirmada |
| DT-04 | Sin backend ni concurrencia de red | Confirmada |
| DT-05 | Arquitectura por capas | Propuesta |
| DT-06 | Canchas polifuncionales | Requerimiento |
| DT-07 | Intervalos `[inicio, fin)` | Propuesta técnica |
| DT-08 | Zona America/La_Paz y moneda BOB | Configuración propuesta |
| DT-09 | Montos en centavos enteros (`*Minor`) para evitar errores de coma flotante | Adoptada en Fase 0 (`schema.js`, `datos.json`) |
| DT-10 | Versionado de esquema (`schemaVersion: "1.0.0"`) en catálogo JSON | Adoptada en Fase 0 (`schema.js`, `datos.json`) |
| DT-11 | Runner nativo `node --test` (ES Modules, cero dependencias externas) | Adoptada en Fase 0 (`package.json`) |
| DT-12 | Tarifa prorrateada por `defaultSlotDuration` cuando una reserva cruza franjas | Adoptada en Fase 1 (`pricing.js`) |
| DT-13 | Redondeo de anticipo con `Math.round((total * %) / 100)` en centavos | Adoptada en Fase 1 (`pricing.js`) |
| DT-14 | Estado operativo de reserva independiente del estado de pago | Adoptada en Fase 1 (`reservation.js`, `payment.js`) |
| DT-15 | Clave localStorage `reserva_canchas_el_alto_v1` con recuperación segura ante corrupción | Adoptada en Fase 1 (`storage-repository.js`) |
| DT-16 | Conflictos al crear turno fijo: rechazar por defecto o permitir marcar fechas ocupadas como `exceptions[]` (`skipConflictingDates`) | Adoptada en Fase 2 (`recurring-booking.js`) |
| DT-17 | Política configurable de reprogramación por clima (`RECALCULATE_RATE` por defecto o `KEEP_ORIGINAL_PRICE`) con historial en `rescheduleHistory[]` | Adoptada en Fase 2 (`reservation.js`, `datos.json`) |
| DT-18 | Pantalla inicial de selección de perfil (`Cliente`: `#disponibilidad`; `Administrador`: `#reservas`, `#admin`, `#reportes`) sin sesiones ni autenticación falsa hasta integrar backend | Adoptada en `feature/mejora_organizacion` (`landing-view.js`, `router.js`, `main.js`) |
| DT-19 | Validación de anticipo mínimo antes de confirmar (`requireAdvanceToConfirm: true`), excepción auditada y confirmación en 1 paso al registrar pago manual | Adoptada (`reservation.js`, `payment.js`, `reservations-view.js`) |
| DT-20 | Pre-reserva `Pendiente` diferenciada en grilla con retención configurable (`holdMinutes: 30` demo) y límite por teléfono (`maxPendingPerPhone: 2` demo) | Adoptada (`datos.json`, `reservation.js`, `availability-view.js`) |
| DT-21 | Declaración manual de comprobante/referencia por parte del cliente (`paymentClaim`) sujeta a revisión humana del administrador (sin simular verificación bancaria) | Adoptada (`reservation.js`, `availability-view.js`, `reservations-view.js`) |

## Valores demo configurables usados en Fase 0
- Anticipo demo: `30%` (`venue.advancePercentage: 30`), duración de bloque: `60` minutos, prioridad de tarifas: `PROMOTIONAL_FIRST`.
- Tarifas diurnas, nocturnas y promocionales de ejemplo en `data/datos.json` expresadas en `BOB` (centavos).

## Pendientes que no deben inventarse
Porcentaje real de anticipo; horarios y duración de bloques; tarifas exactas; prioridad de promociones; reglas específicas por superficie/modalidad; cancelación/devolución; prioridad entre turno fijo y reserva puntual; anticipación y tiempo de retención; política de reprogramación por clima.

Mientras no se confirmen, usar datos seed demostrativos, configurables y claramente identificados. Registrar responsable, fecha y motivo de cada decisión.
