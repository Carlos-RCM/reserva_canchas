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

No presentar pruebas en una sola pestaña como garantía de concurrencia entre dispositivos.
