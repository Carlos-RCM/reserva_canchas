# Arquitectura propuesta

SPA frontend modular con HTML semántico, CSS nativo y JavaScript ES Modules. Usar como referencia conceptual la separación por capas de Rojo Silicio, no copiar su dominio comercial.

## Capas
- `domain`: cancha, modalidad, reglas, disponibilidad, reserva, recurrencia, tarifas, pagos y reportes.
- `application`: casos de uso.
- `infrastructure`: carga JSON, repositorios localStorage, reloj y backup.
- `presentation`: navegación, vistas, grilla, formularios y paneles.
- `src/main.js`: composición de dependencias.

Dominio puro, sin DOM ni APIs del navegador. La presentación no implementa reglas críticas.

## Estructura actual (Fase 3) y crecimiento previsto
```text
index.html
package.json
data/datos.json
css/{tokens.css,base.css,layout.css,components.css}
src/
  main.js
  domain/
    schema.js
    seed-preview.js
    availability.js
    pricing.js
    reservation.js
    recurring-booking.js
    payment.js
    court.js
    reports.js
  application/
    load-initial-catalog.js
    catalog-store.js
  infrastructure/
    seed-loader.js
    clock.js
    storage-repository.js
    backup.js
  presentation/
    router.js
    components/{status-legend.js,modal.js}
    views/{landing-view,availability-view,reservations-view,admin-view,reports-view}.js
tests/
  domain/{schema.test.js,phase1-business.test.js,phase2-operations.test.js}
  application/catalog-store.test.js
  infrastructure/seed-data.test.js
  presentation/router.test.js
docs/
```

Crear módulos cuando se implementen, no carpetas vacías sin propósito.

## Persistencia
`data/datos.json` es semilla; localStorage conserva cambios locales. Usar clave/versionado de esquema. Validar al cargar. Exportar snapshot JSON y reportes CSV con los filtros vigentes. Importar mediante parseo, validación, vista previa y confirmación antes de reemplazar.

## Fechas/dinero
Fecha ISO `YYYY-MM-DD`, hora `HH:mm`, zona `America/La_Paz`, moneda BOB/Bs. Usar enteros en centavos o estrategia decimal consistente.

## Seguridad y Evolución a Backend
Datos ficticios. No guardar credenciales ni datos bancarios. QR/transferencia se registran manualmente (y cualquier referencia declarada por el cliente pasa por revisión humana antes de confirmar), no se verifican automáticamente. Modo admin local y selector inicial de perfil no equivalen a autenticación.

### Mejoras diferidas a Backend futuro
- Sesiones reales y control de acceso por roles en servidor.
- Generación de QR dinámico y confirmación automática por webhook bancario real.
- Tareas programadas (TTL/Cron) para expirar y liberar solicitudes `Pendiente` vencidas.
- Exclusión mutua transaccional en base de datos centralizada para concurrencia multiusuario.
