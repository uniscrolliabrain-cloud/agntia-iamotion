# O0 — Inventario parcial verificado
Base documental 6c5bc3f5. Lectura directa de TYPO-MOTION: package.json, tsconfig.json, README, src/index.ts y siete módulos. TS strict NodeNext ES2022, Zod4, build tsc, test node --test. No árbol exhaustivo ni ejecución local; no declarar gate G0 cerrado.
## Reutilización
src/factory/graphics/editorial-motion.ts: compileEditorialMotion/sampleEditorial, límites 5 grupos y 120–1800ms, graphemes, peso/opsz/máscara. Adaptar agrupación incremental sin romper contrato actual; no usar blur sobre texto esencial.
src/factory/graphics/cinematic-sequence.ts: compileCinematicSequence/sampleCinematicFrame, shots finitos, cámara/ambient obligatorios, overlap. Mantener film intacto; no imponer cámara ni duración total a conversación.
src/factory/graphics/aesthetic-runtime.ts: compileAestheticScene, capas y presupuestos; adaptar slots confirmados, no duplicar renderers.
src/factory/graphics/spatial-choreography.ts: compile/sample, rects, stagger, focus, reduced motion. Su interactividad depende de visibilidad; no reutilizar esa regla para controles conversacionales.
src/factory/graphics/behavior-tracks.ts: bindCompositionBehaviors/sampleCompositionFrame, tiempo racional, colisiones. Reusar semántica de canales y sampler; conversación necesita revisiones y reloj local.
src/sdk/motion-document.ts: store revisionado, edición y undo/redo acotado; scene/film actuales. Extender mediante contrato compatible tras pruebas, no romper discriminantes existentes.
src/sdk/aesthetic-session.ts: adaptador mount/draw/dispose, seek y snapshot. Mantener contrato actual; evaluar adaptador conversacional separado que comparta samplers.
## Decisión provisional
Primer núcleo nuevo: funciones puras de campo perceptivo y presupuesto de cascada, sin DOM, dependencias externas nuevas ni cambios a exports raíz hasta verificar. Luego adaptadores a capacidades existentes. Inventario pendiente: árbol, tests, UI Lab, main actual, padre Presenter, campañas activas. No modificar padre/main ni desplegar. G0 parcial, NO_GO integración.