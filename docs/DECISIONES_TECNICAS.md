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

## Valores demo configurables usados en Fase 0
- Anticipo demo: `30%` (`venue.advancePercentage: 30`), duración de bloque: `60` minutos, prioridad de tarifas: `PROMOTIONAL_FIRST`.
- Tarifas diurnas, nocturnas y promocionales de ejemplo en `data/datos.json` expresadas en `BOB` (centavos).

## Pendientes que no deben inventarse
Porcentaje real de anticipo; horarios y duración de bloques; tarifas exactas; prioridad de promociones; reglas específicas por superficie/modalidad; cancelación/devolución; prioridad entre turno fijo y reserva puntual; anticipación y tiempo de retención; política de reprogramación por clima.

Mientras no se confirmen, usar datos seed demostrativos, configurables y claramente identificados. Registrar responsable, fecha y motivo de cada decisión.
