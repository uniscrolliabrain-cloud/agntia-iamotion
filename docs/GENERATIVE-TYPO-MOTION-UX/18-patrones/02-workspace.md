# M10 — Recetas de workspace
Estado: catálogo candidato; los tiempos son nominales experimentales. IDs de receta no equivalen a APIs existentes.

## workspace.open
- Disparador: navegación local; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## inspector.open
- Disparador: selección local; validar procedencia y generación antes de resolver.
- Pista: layout.expand; duración nominal 240 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## agent.profile
- Disparador: perfil disponible; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 160 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## notification.attach
- Disparador: evento autorizado; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 120 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## search.results
- Disparador: resultados válidos; validar procedencia y generación antes de resolver.
- Pista: reveal.block; duración nominal 160 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## filter.change
- Disparador: filtro local; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## panel.close
- Disparador: interacción local; validar procedencia y generación antes de resolver.
- Pista: layout.collapse; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## theme.change
- Disparador: preferencia explícita; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

Los cambios locales no autorizan efectos externos. Resolver propiedades, easing y slots contra catálogo; instant es fallback conceptual pendiente de registro.
