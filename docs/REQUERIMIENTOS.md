# Requerimientos

## Funcionales
| ID | Requerimiento | Prioridad |
|---|---|---|
| RF-01 | Alta, edición y desactivación de canchas por superficie y deporte habilitado | MVP |
| RF-02 | Canchas polifuncionales con varias modalidades | MVP |
| RF-03 | Tarifas diurnas, nocturnas y promocionales | MVP |
| RF-04 | Reglas de calzado, aforo y balón | MVP |
| RF-05 | Configurar porcentaje de anticipo | MVP |
| RF-06 | Bloqueos manuales por mantenimiento o clima | MVP |
| RF-07 | Grilla libre, reservado, bloqueado y fijo | MVP |
| RF-08 | Validación de disponibilidad y solapamientos | MVP |
| RF-09 | Reservas puntuales y turnos fijos semanales | MVP |
| RF-10 | Aceptación obligatoria de normas antes de confirmar | MVP |
| RF-11 | Cálculo de total, anticipo y saldo | MVP |
| RF-12 | Registro manual de efectivo, transferencia o QR | MVP |
| RF-13 | Estados Pendiente, Confirmada, Completada, Cancelada y No show | MVP |
| RF-14 | Reportes de ocupación, ingresos cobrados y saldos | MVP básico |
| RF-15 | Filtros por fecha, cancha y cliente | MVP |
| RF-16 | localStorage e importación/exportación JSON | MVP |

## No funcionales
HTML5 semántico, CSS3 responsive, JS ES6+ modular; datos iniciales JSON; persistencia local; backup JSON validado; accesibilidad por teclado, foco visible y contraste; mensajes claros ante errores.

## Aceptación
- Cancha admite una o varias modalidades.
- Grilla refleja reservas, turnos fijos y bloqueos.
- No se confirman solapamientos en misma cancha/fecha.
- Reservas consecutivas 19–20 y 20–21 son válidas.
- No se confirma sin aceptar reglas aplicables.
- Total, anticipo configurable y saldo se calculan correctamente.
- Turnos fijos semanales aparecen en fechas aplicables.
- Estados, filtros y reportes reflejan datos.
- JSON corrupto no destruye estado vigente.
- Cambios persisten al recargar el mismo navegador.
- Se informa que no existe sincronización multiusuario.
