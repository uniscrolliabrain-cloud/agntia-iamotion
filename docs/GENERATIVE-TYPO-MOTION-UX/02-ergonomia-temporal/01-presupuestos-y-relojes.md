# Presupuestos temporales y arbitraje

## Relojes
Computacional: llegada de eventos; perceptivo: presentación; semántico: completitud de unidades; narrativo: orden de énfasis; interactivo: acciones del usuario. Usar reloj monotónico local para intervalos; timestamps remotos son metadatos, no base de cálculo de duración.

## Métricas
TTFT = primer fragmento recibido menos inicio de petición.
TTUC = primer contenido útil visible menos inicio.
Buffer dwell = commit visual menos recepción de unidad.
Animation tail = fin de efecto menos commit.
Queue age = ahora menos recepción del elemento pendiente.
Frame cost = tiempo de trabajo por frame.
Registrar por separado latencia de modelo, red, parsing, planificación y presentación.

## Política propuesta
Prosa: ventana de agrupación 30–80 ms; techo inicial 120 ms para unidad estable. Candidato complejo: hasta 200 ms de retención adicional desde que existe ambigüedad, después fallback. No reiniciar el deadline con cada token. Las estructuras incompletas no deben fingir completitud. Los valores son objetivos experimentales, no SLA.
A 60 Hz el intervalo nominal de frame es 16,67 ms; a 120 Hz, 8,33 ms. Reservar margen para navegador y otros procesos; medir en hardware real.

## Scheduler
Colas por prioridad, deadline y orden causal. Coalescer actualizaciones de un mismo bloque no comprometido. No descartar contenido semántico para acelerar: descartar únicamente efectos ornamentales. Si el usuario selecciona texto o desplaza manualmente, suspender autoscroll y transiciones que alteren geometría. Si la cola supera el presupuesto, publicar lotes estables sin animación. Si reduced motion está activo, publicar sin desplazamiento ni reveal artificial.

## Contrato de aceptación
Conservar orden, identidad y contenido en cancelación, ráfagas y reconexión. Comparar p50/p95 de latencia añadida y tasa de frames perdidos con baseline sin motion. Medir CLS y desplazamientos durante lectura; no asumir que CLS captura todos los problemas de streaming.
