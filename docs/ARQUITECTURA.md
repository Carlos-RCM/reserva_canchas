# Arquitectura propuesta

SPA frontend modular con HTML semántico, CSS nativo y JavaScript ES Modules. Usar como referencia conceptual la separación por capas de Rojo Silicio, no copiar su dominio comercial.

## Capas
- `domain`: cancha, modalidad, reglas, disponibilidad, reserva, recurrencia, tarifas, pagos y reportes.
- `application`: casos de uso.
- `infrastructure`: carga JSON, repositorios localStorage, reloj y backup.
- `presentation`: navegación, vistas, grilla, formularios y paneles.
- `src/main.js`: composición de dependencias.

Dominio puro, sin DOM ni APIs del navegador. La presentación no implementa reglas críticas.

## Estructura actual (Fase 0) y crecimiento previsto
```text
index.html
package.json
data/datos.json
css/{tokens.css,base.css,layout.css,components.css}
src/
  main.js
  domain/{schema.js,seed-preview.js}              # Fase 1+: availability, reservation, recurring-booking, pricing, payment, reports
  application/load-initial-catalog.js              # Fase 1+: courts, reservations, recurring, payments, reports
  infrastructure/{seed-loader.js,clock.js}         # Fase 1+: repositories, storage, backup
  presentation/{router.js,components/status-legend.js,views/{availability-seed-view,phase-roadmap-views}.js}
tests/
  domain/schema.test.js
  infrastructure/seed-data.test.js
docs/
```

Crear módulos cuando se implementen, no carpetas vacías sin propósito.

## Persistencia
`data/datos.json` es semilla; localStorage conserva cambios locales. Usar clave/versionado de esquema. Validar al cargar. Exportar snapshot JSON. Importar mediante parseo, validación, vista previa y confirmación antes de reemplazar.

## Fechas/dinero
Fecha ISO `YYYY-MM-DD`, hora `HH:mm`, zona `America/La_Paz`, moneda BOB/Bs. Usar enteros en centavos o estrategia decimal consistente.

## Seguridad
Datos ficticios. No guardar credenciales ni datos bancarios. QR/transferencia se registran manualmente, no se verifican. Modo admin local no equivale a autenticación.
