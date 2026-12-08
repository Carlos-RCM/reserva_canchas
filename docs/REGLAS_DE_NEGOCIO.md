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

## Turnos fijos
Repetición semanal entre fechas de vigencia, con excepciones. Comprobar conflicto con reservas puntuales y bloqueos. No inventar prioridad entre turno fijo y reserva puntual: registrar decisión.

## Tarifas
Admitir diurna, nocturna y promocional. Resolver por cancha, modalidad, fecha y franja. La prioridad de promociones debe estar documentada y configurable.

## Normas
Mostrar calzado, aforo y balón aplicables antes de confirmar. Exigir aceptación explícita y registrar fecha/hora e identificador/versión de reglas aceptadas.

## Anticipo y saldo
Porcentaje configurable. Documentar redondeo. Saldo = total menos pagos. Estados de pago independientes. QR/transferencia son registros manuales, no verificación bancaria.

## Estados
Reserva: Pendiente, Confirmada, Completada, Cancelada, No show. Cancelada libera horario; No show conserva registro.

## Bloqueos
Mantenimiento, lluvia, granizo, frío intenso u otro. Los bloqueos ocupan disponibilidad.

## Límite frontend
localStorage no garantiza exclusión entre navegadores o dispositivos; concurrencia real requiere servidor central.
