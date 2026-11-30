# M10 — Recetas de operaciones
Estado: catálogo candidato; los tiempos son nominales experimentales. IDs de receta no equivalen a APIs existentes.

## job.accepted
- Disparador: recibo accepted; validar procedencia y generación antes de resolver.
- Pista: state.pending; duración nominal 120 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## job.running
- Disparador: evento running; validar procedencia y generación antes de resolver.
- Pista: activity.pulse; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.
- Actividad únicamente mientras estado observado vigente; sin porcentaje inventado.

## approval.request
- Disparador: solicitud vigente; validar procedencia y generación antes de resolver.
- Pista: emphasis.background-wash; duración nominal 180 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## job.confirmed
- Disparador: evidencia confirmed; validar procedencia y generación antes de resolver.
- Pista: state.confirmed; duración nominal 150 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.
- Confirmación exclusivamente por evidencia del padre, nunca por final de animación.

## job.unknown
- Disparador: resultado unknown; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## job.failed
- Disparador: fallo acreditado; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## job.retry
- Disparador: reintento autorizado; validar procedencia y generación antes de resolver.
- Pista: state.pending; duración nominal 120 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

## job.cancel
- Disparador: cancelación acreditada; validar procedencia y generación antes de resolver.
- Pista: instant; duración nominal 0 ms; commit semántico independiente.
- Interrupción: cancelar decoración obsoleta; retarget solo si identidad y canal compatibles.
- Fallback: representación estática con idéntico contenido, foco y acciones permitidas.
- Gate: disparador ausente no activa receta; evento duplicado no repite efecto; reduced motion y fallo visual conservan semántica.

Los cambios locales no autorizan efectos externos. Resolver propiedades, easing y slots contra catálogo; instant es fallback conceptual pendiente de registro.
