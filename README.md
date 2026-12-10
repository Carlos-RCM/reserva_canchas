# Sistema Web de Reserva de Canchas — El Alto

Frontend para administrar predios deportivos, consultar disponibilidad, registrar reservas puntuales y turnos fijos, controlar anticipos/saldos y generar reportes.

**Stack:** HTML5 semántico, CSS3 responsive, JavaScript ES6+ modular, `data/datos.json`, `localStorage`, importación/exportación JSON.

**Fuera del alcance:** backend, base de datos remota, concurrencia multiusuario en red, pasarelas de pago, facturación fiscal y notificaciones externas.

Lee `GEMINI.md`, `.agent/rules/proyecto.md`, `docs/` y ejecuta `PROMPT_ANTIGRAVITY.md` en Antigravity. Estado actual: **Fase 3 (Reportes y calidad)** — incluye métricas ampliadas, exportación CSV/JSON, pruebas de regresión, importación robusta, auditoría responsive/accesible y pantalla inicial de selección de perfil (**Cliente**: *Disponibilidad y Canchas*; **Administrador**: *Reservas y Turnos*, *Administración* y *Reportes*, sin sesiones ni autenticación hasta integrar backend).

## Cómo ejecutar localmente

1. Servir la carpeta raíz por HTTP local (necesario para que `fetch('./data/datos.json')` funcione):
   - Con Python: `python -m http.server 8080`
   - Abrir `http://localhost:8080/` en el navegador.
2. Ejecutar las pruebas unitarias (Node.js 22+ sin dependencias externas):
   - `npm test`

**Limitación:** localStorage solo persiste en el navegador/perfil local; no sincroniza dispositivos ni garantiza exclusión mutua entre usuarios.
