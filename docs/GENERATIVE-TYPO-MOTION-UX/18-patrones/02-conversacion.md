# M10 — Recetas de conversacion
Estado: catálogo candidato; los tiempos son nominales experimentales. IDs de receta no equivalen a APIs existentes.

## answer.open
- Disparador: primer bloque estable; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 160 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## answer.append
- Disparador: prosa estable; validar procedencia y generación antes de resolver.
- Pista: stream.batch; duración nominal 50 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## title.rename
- Disparador: título revisado; validar procedencia y generación antes de resolver.
- Pista: replace.crossfade; duración nominal 220 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## citation.attach
- Disparador: referencia validada; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 120 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## code.append
- Disparador: línea segura; validar procedencia y generación antes de resolver.
- Pista: stream.code-line; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## answer.cancel
- Disparador: cancelación; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## answer.correct
- Disparador: revisión explícita; validar procedencia y generación antes de resolver.
- Pista: emphasis.background-wash; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## answer.resume
- Disparador: snapshot recuperado; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

Los cambios locales no autorizan efectos externos. Resolver propiedades, easing y slots contra catálogo; instant es fallback conceptual pendiente de registro.
