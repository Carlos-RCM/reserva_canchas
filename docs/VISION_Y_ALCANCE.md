# Visión y alcance

## Contexto
El documento describe predios deportivos privados de El Alto —fútbol sintético, futsal y vóley— que administran reservas por llamadas, WhatsApp, agendas y planillas. Esto genera cruces de horarios, dificultad para controlar señas/saldos, turnos fijos, reprogramaciones por clima y poca visibilidad de tarifas y normas.

## Objetivo
Aplicación web frontend que centralice disponibilidad, tarifas, reglas de uso, pagos y programación de turnos.

## Actores
1. Dueño/Administrador: configura canchas, modalidades, superficies, tarifas, anticipo, reglas, bloqueos, reservas y reportes.
2. Clientes/Jugadores: consultan horarios, tarifas y normas; solicitan reservas puntuales o turnos fijos.
3. Sistema: valida disponibilidad, evita solapamientos, calcula total/anticipo/saldo, conserva estados y genera reportes.

## MVP funcional
Administración de canchas polifuncionales; modalidades y reglas; tarifas diurnas/nocturnas/promocionales; anticipo configurable; bloqueos por mantenimiento/clima; grilla; reserva puntual con aceptación de normas; turno fijo semanal básico; pagos y saldos; estados; búsqueda/filtros; reportes básicos; localStorage y backup JSON.

## Límites expresos
Frontend 100%: HTML5, CSS3, JavaScript ES6+; catálogo `data/datos.json`; persistencia `localStorage`; intercambio `.json`. Fuera de esta etapa: concurrencia multiusuario en red, pasarelas de pago, facturación electrónica fiscal, notificaciones WhatsApp/SMS/correo y domótica.

## Riesgo
localStorage no sincroniza distintos dispositivos ni evita reservas simultáneas entre navegadores. El MVP no es un servicio multiusuario centralizado.
