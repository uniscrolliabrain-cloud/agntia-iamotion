# M10 — Recetas de documentos
Estado: catálogo candidato; los tiempos son nominales experimentales. IDs de receta no equivalen a APIs existentes.

## document.open
- Disparador: documento disponible; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 160 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## document.rename
- Disparador: nombre confirmado; validar procedencia y generación antes de resolver.
- Pista: replace.crossfade; duración nominal 220 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## folder.expand
- Disparador: interacción local; validar procedencia y generación antes de resolver.
- Pista: layout.expand; duración nominal 240 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## document.insert
- Disparador: bloque válido; validar procedencia y generación antes de resolver.
- Pista: layout.insert; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## document.diff
- Disparador: revisión disponible; validar procedencia y generación antes de resolver.
- Pista: emphasis.background-wash; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## document.save
- Disparador: recibo confirmado; validar procedencia y generación antes de resolver.
- Pista: state.confirmed; duración nominal 150 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## document.conflict
- Disparador: conflicto observado; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## document.preview
- Disparador: activo disponible; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 160 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

Los cambios locales no autorizan efectos externos. Resolver propiedades, easing y slots contra catálogo; instant es fallback conceptual pendiente de registro.
