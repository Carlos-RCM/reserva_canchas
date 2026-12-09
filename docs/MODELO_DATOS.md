# Modelo de datos conceptual

Esquema inicial `schemaVersion: "1.0.0"` implementado en `src/domain/schema.js` y ejemplificado con datos demostrativos editables en `data/datos.json` (Fase 0).

## Predio/configuración
`id`, `name`, `timezone`, `currency`, `advancePercentage`, `businessHours`, `defaultSlotDuration`.

## Cancha
`id`, `name`, `active`, `surface`, `description`, `capacity`, `sportIds[]`, `pricingRules[]`, `usageRules[]`, `openingHours`. Una cancha puede habilitar varias modalidades.

## Modalidad
`id`, `name`, `description`, `defaultBallType`. Seed ilustrativo: Fútbol 7, Futsal, Vóley.

## Regla de uso
`id`, `courtId` o `sportId`, `surface`, `allowedFootwear`, `maxCapacity`, `ballType`, `notes`, `mandatoryAcceptance`. Definir precedencia de reglas generales y específicas.

## Tarifa
`id`, `courtId`, `sportId` opcional, `type` DAY/NIGHT/PROMOTIONAL, `startTime`, `endTime`, `priceMinor`, `validFrom`, `validUntil`, `active`. Definir prioridad si coinciden reglas.

## Reserva
`id`, `courtId`, `sportId`, `date`, `startTime`, `endTime`, `customer{name,phone}`, `status`, `totalMinor`, `advanceRequiredMinor`, `paidMinor`, `paymentStatus`, `acceptedRuleIds[]`, `acceptedAt`, `notes`, `createdAt`, `updatedAt`. Conservar snapshot/versión de normas aceptadas.

## Turno fijo
`id`, `courtId`, `sportId`, `weekday`, `startTime`, `endTime`, `validFrom`, `validUntil`, `customer`, `active`, `exceptions[]`. Convención weekday 0 domingo a 6 sábado.

## Bloqueo
`id`, `courtId`, `date`, `startTime`, `endTime`, `reason` MAINTENANCE/RAIN/HAIL/COLD/OTHER, `description`, `createdAt`.

## Pago
`id`, `reservationId`, `amountMinor`, `method` CASH/TRANSFER/QR/OTHER, `paidAt`, `note`. Sin datos bancarios sensibles.

## Estados
Reserva: PENDING, CONFIRMED, COMPLETED, CANCELLED, NO_SHOW.
Pago: UNPAID, ADVANCE_PARTIAL, PAID.

## Integridad
IDs únicos, referencias válidas, inicio anterior a fin, montos no negativos, pagos no mayores al total salvo decisión expresa. Canceladas no ocupan disponibilidad. Validar todo JSON importado antes de persistir.
