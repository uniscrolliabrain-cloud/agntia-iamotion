# Fichas iniciales de calibración

Todos los valores son hipótesis, no estándares.

| ID | Duración | Propiedades | Cancelación | Fallback |
|---|---|---|---|---|
| reveal.word | 80–150 ms por lote | opacity | settle | instant |
| reveal.block | 120–240 ms | opacity, translateY 0–4px | settle | instant |
| replace.crossfade | 150–250 ms | opacity | retarget | swap |
| replace.baseline-swap | 180–320 ms | opacity, translateY 0–4px | retarget | swap |
| emphasis.background-wash | 150–250 ms | background | settle | static marker |
| activity.shimmer | 1500–2500 ms/ciclo | gradient | cancel | static status |
| layout.anchor | 0 ms | scroll anchor | cancel | stable |
| stream.batch | 30–80 ms ventana | ninguna | flush | append |
| state.confirmed | 120–250 ms | opacity | settle | static label |
| expressive.tracking | 200–400 ms | letter spacing | settle | static heading |

## Reglas específicas
Word reveal agrupa palabras ya recibidas; no imponer demora por palabra en prosa extensa. Crossfade conserva ancho y línea base; si el título nuevo excede espacio, aplicar truncamiento accesible o layout estable. Shimmer nunca sustituye un estado textual y cesa con evento terminal. Confirmed requiere evidencia del runtime. Tracking se limita a titulares cortos y no debe cambiar saltos de línea durante lectura.

Cada ficha futura incluirá parámetros por dispositivo, curva, trazas de reloj virtual, captura de hitos, criterios de aceptación y evidencia experimental.
