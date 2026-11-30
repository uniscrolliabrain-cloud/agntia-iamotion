# M10 — Recetas de code
Estado: catálogo candidato; los tiempos son nominales experimentales. IDs de receta no equivalen a APIs existentes.

## patch.propose
- Disparador: diff disponible; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 160 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## patch.review
- Disparador: selección local; validar procedencia y generación antes de resolver.
- Pista: emphasis.background-wash; duración nominal 150 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## test.running
- Disparador: evento real; validar procedencia y generación antes de resolver.
- Pista: activity.pulse; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.
- Actividad únicamente mientras estado observado vigente; sin porcentaje inventado.

## test.result
- Disparador: resultado recibido; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## terminal.append
- Disparador: salida escapada; validar procedencia y generación antes de resolver.
- Pista: stream.batch; duración nominal 50 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## build.confirmed
- Disparador: recibo confirmado; validar procedencia y generación antes de resolver.
- Pista: state.confirmed; duración nominal 150 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.
- Confirmación exclusivamente por evidencia del padre, nunca por final de animación.

## branch.change
- Disparador: contexto revisado; validar procedencia y generación antes de resolver.
- Pista: replace.crossfade; duración nominal 220 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## trace.expand
- Disparador: interacción local; validar procedencia y generación antes de resolver.
- Pista: layout.expand; duración nominal 240 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

Los cambios locales no autorizan efectos externos. Resolver propiedades, easing y slots contra catálogo; instant es fallback conceptual pendiente de registro.
