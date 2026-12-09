# Fases y reparto GitHub para dos integrantes

## Responsabilidades iniciales
- Integrante A: dominio, modelo, validaciones, disponibilidad, pagos, persistencia y pruebas.
- Integrante B: HTML/CSS, navegación, grilla, formularios, paneles, filtros y accesibilidad.
- Ambos: revisión cruzada, integración y pruebas; pueden rotar áreas en fases posteriores.

## Fase 0
A: esquema JSON de predio/canchas polifuncionales/modalidades/reglas/tarifas; validaciones base; pruebas del modelo.
B: shell HTML y navegación; tokens CSS y layout responsive; componentes/estados visuales y grilla semilla.

## Fase 1
A: reglas de disponibilidad/solapamiento; casos de uso de reserva/tarifas/anticipo/saldo; localStorage y backup validado.
B: administración de canchas; grilla interactiva y flujo con aceptación de normas; agenda/panel y reportes básicos.

## Fase 2
A: motor de turnos fijos, excepciones, bloqueos y pruebas de recurrencia.
B: calendario semanal, UI de bloqueos/turnos y filtros.

## Fase 3
A: agregaciones, integridad de importación y regresión.
B: dashboard, accesibilidad, responsive y UX.

## Tres commits mínimos por persona
| Hito | Integrante A | Integrante B |
|---|---|---|
| 1 | `feat: define esquema y validaciones` | `feat: crea shell y navegación responsive` |
| 2 | `feat: implementa disponibilidad y solapamientos` | `feat: implementa grilla horaria` |
| 3 | `feat: agrega persistencia y backup JSON` | `feat: implementa flujo de reserva y panel` |

Mensajes ilustrativos, no commits a fabricar. Cada integrante configura su identidad Git y realiza al menos tres commits propios, significativos y verificables. No commits vacíos ni autoría falsa.

## Flujo
Issue asignada → rama `feature/<iniciales>-<tema>` → commits → PR → revisión del compañero → pruebas → merge → actualizar `REGISTRO_TRABAJO.md`.

Evidencias: Issues, PR, commits individuales, comentarios de revisión, capturas y registro de trabajo. Nunca inventar fechas, autores o hashes.

## Issues sugeridos para arrancar (Fase 0 / transición a Fase 1)
- **Issue #1 (Integrante A)**: Validar y ajustar `data/datos.json` y `src/domain/schema.js` según reglas reales del predio (rama `feature/a-esquema-validaciones`).
- **Issue #2 (Integrante B)**: Revisar shell HTML5, contraste, navegación responsive por teclado y grilla semilla en `index.html`, `css/` y `src/presentation/` (rama `feature/b-shell-navegacion`).
- **Issue #3 (Integrante A — Fase 1)**: Implementar motor de disponibilidad, intervalos `[inicio, fin)` y prevención de solapamientos con pruebas unitarias (rama `feature/a-disponibilidad`).
- **Issue #4 (Integrante B — Fase 1)**: Implementar grilla horaria interactiva y flujo de reserva puntual con aceptación obligatoria de normas (rama `feature/b-grilla-reserva`).
- **Issue #5 (Integrante A — Fase 1)**: Implementar persistencia en `localStorage`, exportación e importación JSON validada (rama `feature/a-persistencia-backup`).
- **Issue #6 (Integrante B — Fase 1)**: Implementar panel administrativo de canchas/tarifas/pagos manuales y reportes básicos (rama `feature/b-panel-admin`).
