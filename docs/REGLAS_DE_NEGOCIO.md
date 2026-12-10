# Reglas de negocio

## Disponibilidad
- Intervalos semiabiertos `[inicio, fin)`.
- Solapamiento: `a.start < b.end && b.start < a.end`.
- 19:00–20:00 y 20:00–21:00 son consecutivos válidos.
- Validar por misma cancha y fecha contra reservas activas, turnos fijos aplicables y bloqueos.
- Canchas distintas pueden reservarse en la misma franja.
- Revalidar justo antes de confirmar.
- Cancelada libera horario y conserva historial.
- No reservar cancha desactivada ni fuera de horario operativo.
- No permitir reservas ni reprogramaciones en fechas u horarios del pasado respecto a la hora local `America/La_Paz`.

## Turnos fijos
Repetición semanal entre fechas de vigencia, con excepciones. Comprobar conflicto con reservas puntuales y bloqueos. No inventar prioridad entre turno fijo y reserva puntual: registrar decisión.

## Tarifas
Admitir diurna, nocturna y promocional. Resolver por cancha, modalidad, fecha y franja. La prioridad de promociones debe estar documentada y configurable.

## Normas
Mostrar calzado, aforo y balón aplicables antes de confirmar. Exigir aceptación explícita y registrar fecha/hora e identificador/versión de reglas aceptadas.

## Anticipo y saldo
Porcentaje configurable. Documentar redondeo. Saldo = total menos pagos. Estados de pago independientes. QR/transferencia son registros manuales, no verificación bancaria.
- Las solicitudes del cliente nacen en estado `Pendiente` (`Pre-reservado` en la grilla) con retención configurable (`holdMinutes`, demo 30 min) y un límite configurable de solicitudes pendientes sin anticipo por teléfono (`maxPendingPerPhone`, demo 2).
- Si el cliente declara un pago por QR o transferencia debe indicar referencia/comprobante para verificación humana del administrador; esto no acredita pago automáticamente.
- No se puede confirmar una reserva (`Pendiente` → `Confirmada`) sin cubrir el anticipo mínimo (`paidMinor >= advanceRequiredMinor`) cuando `requireAdvanceToConfirm` está activo, salvo excepción administrativa explícita con motivo registrado.
- Al registrar un pago manual que cubre el anticipo, el administrador puede confirmar la reserva en un solo paso (`confirmIfAdvanceCovered`).

## Estados
Reserva: Pendiente, Confirmada, Completada, Cancelada, No show. Cancelada libera horario; No show conserva registro.

## Bloqueos
Mantenimiento, lluvia, granizo, frío intenso u otro. Los bloqueos ocupan disponibilidad.

## Límite frontend
localStorage no garantiza exclusión entre navegadores o dispositivos; concurrencia real requiere servidor central.
