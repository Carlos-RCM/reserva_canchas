# PROMPT MAESTRO PARA ANTIGRAVITY
## Sistema Web de Reserva de Canchas Deportivas — El Alto

Actúa como arquitecto de software, analista funcional y desarrollador frontend senior. Trabajarás en el repositorio GitHub compartido por dos integrantes. El documento rector es `Proyecto Reserva de canchas deportivas_Final.pdf`. Lee `GEMINI.md`, `.agent/rules/proyecto.md` y toda la documentación de `docs/`.

## 1. Inspección obligatoria
Antes de modificar: revisa `git status`, rama, historial, archivos, scripts y pruebas. Identifica código existente y no lo sobrescribas sin justificación. Contrasta implementación con requerimientos. Presenta diagnóstico, brechas, plan de archivos y riesgos. Revisa cambios del compañero. No inventes reglas comerciales ausentes; usa valores demo editables y registra pendientes.

## 2. Objetivo
Construir una aplicación web para predios deportivos privados de El Alto con tres actores: Dueño/Administrador, Clientes/Jugadores y Sistema. Debe administrar canchas polifuncionales, modalidades, superficies, reglas, tarifas, bloqueos, reservas puntuales, turnos fijos, anticipos, saldos, estados y reportes.

## 3. Restricciones
- Solo frontend: HTML5 semántico, CSS3 responsive y JavaScript ES6+ modular.
- Catálogo inicial `data/datos.json`; persistencia `localStorage`; importación/exportación JSON.
- Sin backend, base remota, concurrencia en red, pasarelas de pago, facturación fiscal, notificaciones externas ni domótica.
- No afirmar sincronización entre dispositivos.
- No añadir framework/dependencias sin justificar.
- Español, Bs/BOB y zona `America/La_Paz`.

## 4. Funcionalidad
### Administración
Alta/edición/desactivación de canchas; permitir varias modalidades por cancha; superficie; reglas por cancha/modalidad (calzado, aforo, balón); tarifas diurnas/nocturnas/promocionales; porcentaje de anticipo configurable; bloqueos por mantenimiento, lluvia, granizo, frío u otros.

### Cliente y reservas
Consultar cancha/modalidad, fecha, horarios, tarifa y normas. Grilla Libre/Reservado/Bloqueado/Fijo. Reserva puntual y turno fijo semanal. Mostrar reglas aplicables antes de confirmar y exigir aceptación explícita. Registrar contacto mínimo. Mostrar total, anticipo requerido, pagos y saldo. Confirmación imprimible.

### Administración financiera
Estados de reserva Pendiente, Confirmada, Completada, Cancelada, No show. Estados de pago separados: Pendiente, Anticipo parcial, Pagado. Registrar efectivo, transferencia o QR manualmente, sin simular verificación bancaria. Filtros por fecha, cancha y cliente. Reportes de ocupación, ingresos cobrados y saldos por cobrar.

## 5. Arquitectura
Separar `domain`, `application`, `infrastructure`, `presentation` y composición en `src/main.js`. Reglas de disponibilidad, tarifas, anticipos, recurrencia y reportes fuera de eventos DOM. Dominio sin DOM ni localStorage. Módulos pequeños y pruebas.

## 6. Reglas críticas
- Intervalos semiabiertos `[inicio, fin)`.
- Solapamiento si `a.start < b.end && b.start < a.end`.
- 19:00–20:00 y 20:00–21:00 son consecutivos válidos.
- Validar misma cancha/fecha contra reservas activas, turnos fijos y bloqueos.
- Canchas distintas pueden tener reservas simultáneas.
- Revalidar antes de confirmar.
- Cancelada libera horario; conservar historial.
- No reservar cancha inactiva ni fuera de horario.
- No confirmar sin aceptación de normas aplicables.
- Calcular tarifa por cancha/modalidad/fecha/franja; documentar prioridad de promociones.
- Anticipo configurable; no hardcodear porcentaje no especificado.
- Saldo = total menos pagos registrados.
- Turnos semanales con vigencia y excepciones.
- Importar JSON solo tras validar esquema, IDs, referencias, horarios y conflictos.

## 7. UX
Interfaz profesional, clara y responsive para móvil y recepción. Priorizar selector de fecha, grilla legible, leyenda de estados, flujo guiado, desglose de pagos, agenda administrativa y mensajes de error/éxito. Confirmar acciones destructivas. Accesibilidad por teclado, foco y contraste. No usar datos personales reales ni presentar admin local como autenticación segura.

## 8. Fases
Fase 0: inspección, estructura, documentación, GitHub, shell visual, navegación, diseño base, JSON seed y pruebas iniciales.
Fase 1: canchas polifuncionales, modalidades, reglas, tarifas, bloqueos, grilla, reserva puntual, aceptación, prevención de cruces, anticipos/saldos, estados, localStorage, backup JSON, panel y reportes básicos.
Fase 2: turnos fijos completos, excepciones, bloqueos climáticos, reprogramaciones según política acordada, filtros e historial.
Fase 3: métricas, exportaciones, accesibilidad, responsive, regresión y robustez de importación.
Fase 4: agenda avanzada, impresión, CSV, mejoras UX y evaluación documentada de backend futuro. No implementar backend sin autorización.

No desarrolles todas las fases en una ejecución. Cierra y documenta cada fase antes de avanzar.

## 9. Dos integrantes y GitHub
A: dominio, modelo, validaciones, disponibilidad, pagos, persistencia y pruebas.
B: HTML/CSS, navegación, grilla, formularios, paneles, filtros y accesibilidad.
Ambos revisan PR, integran y prueban; pueden rotar áreas.

Cada integrante debe realizar mínimo tres commits propios, significativos y verificables:
A: esquema/validaciones; disponibilidad/solapamientos; persistencia/backup.
B: shell/navegación; grilla; flujo reserva/panel.
Usar ramas `feature/<iniciales>-<tema>`, Issues y PR revisados. No crear commits por los integrantes, no falsear autoría, no generar commits vacíos. Actualizar `docs/REGISTRO_TRABAJO.md` con datos reales.

## 10. Pruebas
Cruces parciales/totales, consecutivas, canchas distintas, turnos fijos/excepciones, bloqueos, reglas por modalidad, aceptación de normas, tarifas/promos, anticipo/saldo, estados, persistencia, JSON corrupto sin pérdida, flujo UI y accesibilidad.

## 11. Documentación
Mantener README, GEMINI, reglas, requerimientos, arquitectura, modelo, reglas de negocio, fases, GitHub, pruebas, decisiones y registro sincronizados con el código.

## 12. Ejecución inicial
En esta primera ejecución realiza SOLO FASE 0:
1. Diagnostica repositorio y documentación.
2. Propón estructura y tareas separadas A/B.
3. Crea/ajusta documentación y estructura sin destruir contenido útil.
4. Implementa shell visual y navegación responsive básica.
5. Prepara JSON seed ficticio y esquema inicial si corresponde.
6. Prepara scripts/pruebas base y plantilla PR.
7. Propón Issues para ambos integrantes.
8. No avances a Fase 1.

Al finalizar informa archivos creados/modificados, cómo ejecutar, pruebas y resultados reales, limitaciones, Issues asignables y siguiente paso exacto.

**Trabaja directamente en el repositorio abierto. No te limites a proponer ejemplos. No realices commits en nombre de los integrantes.**
