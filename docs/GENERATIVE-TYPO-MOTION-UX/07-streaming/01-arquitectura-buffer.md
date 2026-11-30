# Motor de retención y publicación incremental

Diseño propuesto, no implementación existente.

## Pipeline
Transport adapter → normalizador UTF-8 → ensamblador de fragmentos → parser incremental → buffer semántico → planificador de representación → validador de catálogo → scheduler → renderer.

Cada mensaje mantiene identificador, secuencia monotónica, revisión, segmentos comprometidos y cola pendiente. El parser conserva estados de delimitadores Markdown, listas, tablas, enlaces y código. No confundir límites de token con límites de grafema: utilizar segmentación Unicode y conservar sufijos incompletos. No ejecutar HTML recibido.

## Política de publicación
Publicar prosa estable tan pronto como sea legible. Retener solamente sufijos ambiguos y candidatos a estructuras complejas. Usar ventanas acotadas por tiempo, bytes y número de segmentos. Hipótesis inicial: microbuffer de 30–80 ms para prosa; hasta 200 ms para estructuras ambiguas si existe beneficio; medir desde recepción, no desde inicio de inferencia. No retrasar el texto para fingir escritura humana. Si se agota el presupuesto, emitir fallback textual estable.

Estados: received → normalized → provisional → validated → committed → settled. Cancelación y fallo son terminales para una revisión. Una corrección posterior crea revisión explícita, no mutación silenciosa de contenido leído. Mantener claves estables para evitar remontajes y pérdida de selección.

## Backpressure
Si la producción supera el consumo visual, agrupar fragmentos, reducir animación y priorizar contenido. Si el transporte se interrumpe, conservar lo comprometido, señalar incompletitud y no inventar cierre. Deduplicar por secuencia y rechazar conflictos. Reanudar desde cursor cuando el transporte lo permita.

## Pruebas
Fragmentos partidos en cada byte de Unicode; emoji ZWJ; texto RTL; delimitadores divididos; cancelación durante reveal; ráfagas; reconexión; tabla incompleta; lectura con scroll manual; reduced motion. Medir latencia añadida p50/p95, estabilidad de layout, memoria y tiempo hasta primer contenido útil.
