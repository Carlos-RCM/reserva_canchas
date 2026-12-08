# Reglas permanentes del proyecto

## Alcance
Sistema web para predios deportivos privados de El Alto. Actores: Dueño/Administrador, Clientes/Jugadores y Sistema.

## Tecnología y límites
HTML5 semántico, CSS3 responsive, JavaScript ES6+ modular. Catálogo inicial `data/datos.json`; persistencia local `localStorage`; intercambio JSON. Sin backend, base de datos remota, pagos reales, facturación fiscal, notificaciones externas ni concurrencia de red.

## Arquitectura
- `domain`: reglas puras, entidades, validaciones y cálculos.
- `application`: casos de uso.
- `infrastructure`: JSON, localStorage, backup y reloj.
- `presentation`: vistas, componentes, navegación y estado visual.
- El dominio no importa DOM ni localStorage. La UI no contiene reglas críticas.

## Negocio
- Una cancha puede habilitar varias modalidades deportivas.
- Reglas configurables por cancha/superficie/modalidad: calzado permitido, aforo máximo y tipo de balón.
- Tarifas diurnas, nocturnas y promocionales; prioridad configurable/documentada.
- Porcentaje de anticipo configurable; nunca hardcodear porcentaje no proporcionado.
- Reservas puntuales y turnos fijos semanales.
- Grilla: Libre, Reservado, Bloqueado, Fijo.
- Normas aplicables visibles y aceptación obligatoria antes de confirmar.
- Estados reserva: Pendiente, Confirmada, Completada, Cancelada, No show.
- Estados pago separados: Pendiente, Anticipo parcial, Pagado.
- Bloqueos: mantenimiento, lluvia, granizo, frío intenso u otro.
- Intervalos [inicio, fin); solapamiento si a.start < b.end && b.start < a.end.
- Reservas consecutivas son válidas; no solapar en misma cancha/fecha reservas activas, turnos fijos ni bloqueos.
- Revalidar al confirmar. Cancelada libera horario; conservar historial.
- Saldo = total menos pagos registrados; validar montos.
- Fecha YYYY-MM-DD, hora HH:mm, zona America/La_Paz, moneda BOB/Bs.

## Datos y seguridad
Datos ficticios. No guardar contraseñas ni datos bancarios. Importar JSON con validación previa; nunca destruir datos vigentes por un archivo inválido. No presentar modo administrador local como autenticación segura.

## Colaboración
Ramas `feature/<iniciales>-<tema>`, `fix/...`, `docs/...`; PR revisado. Mínimo 3 commits propios por integrante. No cambiar autoría ni inventar hashes. Revisar `git status` antes de trabajar.
