# M02 — Modelo perceptivo y psicofísica aplicada

Estado: especificación de diseño; no certificación experimental. Separar hallazgos generales de hipótesis Agntia.

## Taxonomía de mecanismos
- Detección: advertir un cambio de luminancia, posición o forma.
- Discriminación: distinguir dos estados próximos.
- Reconocimiento: identificar grafemas, palabras y componentes.
- Comprensión: integrar significado y relaciones.
- Orientación: desplazar atención hacia una región.
- Seguimiento: conservar identidad de un objeto durante una transición.
- Habituación: disminuir respuesta ante estímulos repetidos.
- Enmascaramiento: un estímulo próximo dificulta percibir otro.
- Atención dividida: competencia entre lectura, movimiento y controles.
- Memoria espacial: recordar posición de información ya consultada.

No existe una duración universal de percepción. Contraste, tamaño, distancia, frecuencia, tarea y capacidades individuales alteran los resultados. Detectar una transición no equivale a comprender su contenido.

## Aplicación tipográfica
Mantener línea base, ancho y altura estables cuando sea posible. No animar tracking en prosa extensa: cambia saltos de línea y dificulta relectura. Reservar morphing para etiquetas cortas. Evitar desenfoque sobre texto que el usuario necesita leer inmediatamente. Mantener contraste final y durante estados interactivos. No segmentar por unidades UTF-16: usar grafemas Unicode y respetar ligaduras, escritura contextual y bidi.

## Atención y prioridad
P0: error, seguridad, aprobación pendiente; información estable y accesible.
P1: respuesta solicitada y controles activos.
P2: cambios de contexto relevantes.
P3: decoración y ambientación.
P0/P1 pueden cancelar P3; nunca ocultar P0 por una transición. Una región activa de lectura no debe competir con animaciones periféricas persistentes.

## Hipótesis iniciales
Feedback visual local en el siguiente frame disponible; transición breve 120–250 ms; sustitución de título 180–320 ms; movimiento expresivo 300–500 ms. Son valores de partida, no umbrales biológicos. Medir comprensión y tiempo de tarea frente a control sin animación.

## Referencias de estudio
WCAG 2.2 (https://www.w3.org/TR/WCAG22/), Unicode UAX #29 (https://unicode.org/reports/tr29/), UAX #9 (https://unicode.org/reports/tr9/), Nielsen Norman Group sobre tiempos de respuesta (https://www.nngroup.com/articles/response-times-3-important-limits/). Bibliografía inicial pendiente de revisión de fuentes primarias.
