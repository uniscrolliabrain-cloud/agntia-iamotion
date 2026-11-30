# Buffer semántico, backpressure y publicación
Cada candidato conserva firstSeen, lastSeen, deadline absoluto, bytes, prioridad, stability y provenance. firstSeen no se reinicia por delta. Tres colas: prosa estable, estructura provisional, actualizaciones de estado. Orden causal dentro de mensaje; eventos críticos pueden usar canal separado sin reordenar texto.
Política: emitir prosa estable en lote 30–80 ms o al alcanzar deadline 120 ms; ambigüedad estructural hasta 200 ms adicionales como hipótesis; no esperar a animación previa. Si no hay frontera segura al vencer plazo, emitir representación literal segura o estado explícito de incompletitud según tipo; conservar fuente. No activar acciones provisionales.
Pseudocódigo:
```text
onDelta(e):
  validateEnvelope(e)
  acceptInSequence(e)
  parser.feed(e.payload)
  enqueue(parser.takeStable())
  updateCandidates(parser.provisional())
  scheduleFlush()
onTick(now):
  expireCandidates(now)
  publishReadyInCausalOrder()
  if backlogHigh: disableDecorativeMotion()
  if workBudgetExhausted: yield()
onEnd(): finalizeParser(); flush(); settle()
onCancel(): invalidateGeneration(); preserveCommitted(); markIncomplete()
```
High/low watermarks con histéresis; calibrar por bytes y edad de cola. Si transporte admite pausa, aplicar backpressure; si no, agrupar y reducir coste visual. Si memoria excede límite, cerrar de forma explícita o persistir fuente según contrato, nunca crecer sin límite. Separar buffer de transporte, semántico y cola de render.
Scroll: auto-follow solo si usuario estaba cerca del final y no selecciona texto; mantener ancla por blockId+offset; mostrar indicador de contenido nuevo cuando se aleja. No robar foco. Live regions anuncian unidades útiles agrupadas, no cada token. Reduced motion no implica reducir contenido.
