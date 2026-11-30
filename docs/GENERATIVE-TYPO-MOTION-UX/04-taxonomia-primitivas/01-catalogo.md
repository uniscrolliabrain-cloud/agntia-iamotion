# Catálogo M03 — familias y variantes

Inventario inicial de 64 variantes candidatas. No implica implementación ni certificación.

## reveal — Aparición
- `reveal.instant`
- `reveal.grapheme`
- `reveal.word`
- `reveal.phrase`
- `reveal.line`
- `reveal.paragraph`
- `reveal.block`
- `reveal.mask`
- `reveal.opacity`
- `reveal.blur`
Restricción familiar: contenido nuevo; nunca ocultar información crítica.

## replace — Sustitución
- `replace.crossfade`
- `replace.baseline-swap`
- `replace.shared-prefix`
- `replace.suffix-swap`
- `replace.numeric-roll`
- `replace.label-morph`
- `replace.variable-weight`
- `replace.width-preserving`
Restricción familiar: títulos y etiquetas; preservar foco y significado.

## emphasis — Énfasis
- `emphasis.underline`
- `emphasis.background-wash`
- `emphasis.weight`
- `emphasis.color`
- `emphasis.outline`
- `emphasis.halo`
- `emphasis.marker`
- `emphasis.focus-ring`
Restricción familiar: destacar cambios; no depender solo del color.

## activity — Actividad
- `activity.shimmer`
- `activity.pulse`
- `activity.ellipsis`
- `activity.indeterminate-bar`
- `activity.phase-label`
- `activity.heartbeat`
Restricción familiar: solo actividad real; detener al terminar.

## layout — Continuidad
- `layout.anchor`
- `layout.expand`
- `layout.collapse`
- `layout.reflow`
- `layout.shared-element`
- `layout.stack`
- `layout.insert`
- `layout.remove`
Restricción familiar: preservar posición de lectura y selección.

## stream — Streaming
- `stream.append`
- `stream.batch`
- `stream.suffix-hold`
- `stream.stable-prefix`
- `stream.code-line`
- `stream.table-row`
- `stream.citation-attach`
- `stream.flush`
Restricción familiar: no perder contenido ni retrasar artificialmente.

## state — Estados
- `state.pending`
- `state.running`
- `state.approval`
- `state.confirmed`
- `state.unknown`
- `state.failed`
- `state.cancelled`
- `state.stale`
Restricción familiar: proyección de eventos autorizados; no inferir éxito.

## expressive — Expresión
- `expressive.tracking`
- `expressive.optical-size`
- `expressive.variable-axis`
- `expressive.glyph-mask`
- `expressive.kinetic-wave`
- `expressive.stagger`
- `expressive.gradient`
- `expressive.parallax`
Restricción familiar: solo titulares o activos decorativos; alternativa estática.

## Resolución
Cada variante debe declarar unidad, intención, propiedades, presupuesto, política de cancelación, alternativa accesible, requisitos y conflictos. Las variantes de estado representan semántica, no necesariamente animaciones distintas. No multiplicar efectos sin beneficio medible.
