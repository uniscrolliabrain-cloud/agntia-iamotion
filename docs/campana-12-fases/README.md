# Campaña IAMotion — inventario taxonómico y ejecución en 12 fases

Rama: `muse/inventario-campana-12-fases` desde `main b0a22bf` (2026-12-28).
Permiso: Alfonso, 2026-12-30, escribir solo en esta rama nueva. Nunca `main`, nunca repo `agente` desde aquí.
Regla: no destruir trabajo existente; prohibido acortar/cambiar código que funciona; solo terminar lo interminado y recablear. El repo solo gana.

## Qué es esto y qué no es

Esto no juzga un producto terminado: Alfonso aún no ha empezado a construir la capa usable por humanos. Es inventario profundo por zonas para convertir lo inventado en software determinista, capacidades C8/C9 instalables y entrenables, con diagnóstico y simulación por olas en 12 fases y después ejecución en paralelo con squad pequeño.

Este repo es solo software: motor, contratos, plantillas, capacidades. El LLM traductor (humano → tecnología) y la interfaz amigable (hablar, ver, tocar) se hacen después en `agente`, con sus IA, ya instalado y operativo. Aquí se deja el motor preparado para eso: catálogo de plantillas legible por máquina, contrato de intención, límites seguros, preview real, receipt de efecto.

## Documentos

1. `01-INVENTARIO-TAXONOMICO.md` — categorías, dominios, policy, ontologías, % diseño/código/usable, archivos.
2. `02-ZONAS.md` — zona por zona: qué hay, qué falta, qué se toca, gate.
3. `03-CAMPANA-12-FASES.md` — diagnóstico, simulación por olas, ejecución, gates que pueden fallar, patchsets.
4. `04-CAPACIDADES-POCO-TRABAJO-C8-C9.md` — lo convertible ya con poco trabajo en capacidades operativas instalables.
5. `05-PROMPTS-GRANULARES-SQUAD.md` — prompts por ola/dominio sin solape de archivos.
6. `06-INABARCABLES-Y-FORMACION.md` — lo inabarcable por ahora, qué no prometer, manual de formación desde `agente`.

## Base verificada (lectura 2026-12-30)

- `main b0a22bf`: 5.199 archivos; `library/` 4.854; `docs/` 100 archivos / 3.851 líneas; `src/` 82 archivos / 4.004 líneas; `tests/` 57 archivos, 135 casos `test(` contados estáticamente; `apps/ui-lab/` 27; `lab/` 45; `knowledge/` 9; `skills/` 6.
- Main: 13 operaciones C8 con ejecutor. Rama `campaign/dogfooding-02/c8-capacidades 4c53373`: 18 operaciones, `src/` 92 archivos / 5.614 líneas, 152 casos, 9 efectos FX, sin PR, no en main.
- No ejecuté tests en esta lectura (sin dependencias); conteos estáticos, no certificación.
- Paquete `@agntia/motion@0.0.1-alpha.1`, runtime `hono`+`zod`.
