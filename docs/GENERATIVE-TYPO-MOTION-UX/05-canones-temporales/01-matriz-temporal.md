# M04 — Canon temporal v0.1
Estado: hipótesis de ingeniería pendientes de calibración. Los intervalos no son estándares científicos.
| Familia | Mínimo / nominal / máximo ms | Regla |
|---|---|---|
| feedback local | 0/50/100 | no esperar al servidor para indicar recepción local |
| reveal bloque | 80/160/240 | texto disponible inmediatamente en modo reducido |
| sustitución título | 120/220/320 | conservar geometría y foco |
| énfasis | 100/180/300 | no sustituir significado por color |
| expansión | 120/240/400 | preservar ancla de lectura |
| transición contexto | 180/300/500 | interrumpible |
| coreografía expresiva | 250/450/800 | no bloquear operación |
| shimmer ciclo | 1500/2000/2500 | solo actividad real, alternativa estática |
| contador | 150/350/600 | valor final accesible desde commit |
| agrupación streaming | 0/50/120 | deadline absoluto, no reiniciar con cada fragmento |
## Adaptación
D = clamp(Dnom * factorDistancia * factorFrecuencia, Dmin, Dmax). Factores iniciales acotados 0.8–1.2 y 0.7–1 respectivamente; calibrar por tarea. Reduced motion elimina desplazamiento ornamental y retardo artificial. No multiplicar duración por longitud ilimitada. Separar tiempo de publicación de tiempo de asentamiento. Un presupuesto agotado degrada a commit inmediato. Los estados críticos no esperan coreografías.
## Taxonomía de tokens
duration.feedback, duration.reveal, duration.replace, duration.layout, duration.context, duration.expressive, cycle.activity, delay.stagger, budget.buffer, budget.tail. Versionar unidades, límites y contexto; no permitir overrides que violen políticas.
