# Plan por fases

## Fase 0 — Base
Inspección, estructura modular, documentación, GitHub, shell visual, navegación, diseño responsive, JSON seed y pruebas iniciales. Resultado: app ejecutable/navegable sin fingir funciones no implementadas.

## Fase 1 — MVP funcional
Canchas polifuncionales, modalidades, reglas, tarifas, bloqueos, grilla, reserva puntual, aceptación de normas, prevención de solapamientos, total/anticipo/saldo, estados, localStorage, backup JSON, panel y reportes básicos. Flujo demo: configurar → consultar → reservar → registrar pago → revisar agenda/reporte.

## Fase 2 — Operación avanzada
Turnos fijos completos, excepciones, bloqueos climáticos/mantenimiento, reprogramaciones según política acordada, filtros ampliados e historial.

## Fase 3 — Reportes y calidad
Métricas completas, exportaciones, pruebas de regresión, accesibilidad, responsive y robustez de importación.

## Fase 4 — Opcionales y Evaluación de Backend Futuro
Agenda semanal avanzada, impresión, CSV, mejoras UX y evaluación documentada de backend futuro. No construir backend sin autorización.

### Mejoras planificadas al incorporar Backend (Post-MVP)
1. **Autenticación y sesiones reales:** separar el acceso Cliente y Administrador mediante cuentas, roles y tokens en servidor.
2. **Pasarela de pago QR dinámico y Webhooks bancarios:** generar QR único por reserva con monto exacto y confirmar automáticamente solo cuando el banco/proveedor notifique el abono mediante webhook verificado (reemplazando la revisión manual actual de `paymentClaim`).
3. **Expiración automática en servidor (TTL / Cron):** liberar automáticamente horarios `Pendiente` cuyo plazo de retención (`holdMinutes`) expire sin acreditación de anticipo, aun cuando no haya navegadores abiertos.
4. **Concurrencia transaccional y reputación de clientes:** bloqueo atómico en base de datos para evitar reservas simultáneas desde múltiples dispositivos y políticas diferenciadas por historial del jugador.

## Definition of Done
Criterios aceptados, pruebas pasan, docs actualizados, PR revisado/mergeado, demo y registro de contribuciones. No cerrar fase con fallos críticos.
