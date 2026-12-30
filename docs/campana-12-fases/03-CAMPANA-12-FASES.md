# 03 — Campaña 12 fases: diagnóstico, simulación por olas, ejecución squad

Reglas: primero diagnóstico y simulación; después ejecución paralelo small squad por dominios sin solape de archivos. Patchsets pequeños, fixes, tests que puedan fallar, receipt por ola. Alfonso sí en cada gate antes de construir la siguiente. Repo solo gana.

| Fase | Ola | Objetivo máximo | Patchsets / fixes | Archivos | Gate que puede fallar |
|---:|---|---|---|---|---|
| 1 | Diagnóstico | Inventario vivo regenerable por categorías/dominios/policy/% | PS-01 script inventario + JSON/MD generado | `scripts/`, `docs/campana-12-fases/` | Regenerar sin diff; conteos coinciden main/rama |
| 2 | Diagnóstico | Ontología formal categoría→dominio→policy→relación→estado | PS-02 schema ontología + validador | `src/ontology/` nuevo o `docs/`+JSON schema | Pieza sin categoría/policy rechazada |
| 3 | Simulación | Grafo archivo→categoría→capacidad→plantilla→efecto | PS-03 mapa wiring, huérfanos explicados | docs + script | Cero huérfanos sin explicación; declared_only marcado |
| 4 | Simulación | Unir plan 13 main + 5 rama = 18, sin destruir | PS-04 plan merge rama C8, conflictos, hashes | `src/sdk/capability-package.ts` plan | 18 ops con ejecutor/host/test o hueco explícito |
| 5 | Simulación→código | Catálogo plantillas legible máquina + contrato intención | PS-05 templates schema, 10 plantillas, límites/defaults/frases | `templates/`, `src/contracts.ts` | LLM externo elige sin inventar; fuera límites error corregible |
| 6 | Simulación→código | Efectos: conectar 9, ordenar 191 restantes por familia valor/coste | PS-06 effect-chain en preview/render | `src/factory/graphics/effect-chain.ts`, executors | Misma cadena preview/render, hash determinista |
| 7 | Simulación→código | Circuito brief→propuesta→preview real→render escena→job→receipt | PS-07 preview escena, render PNG/SVG real, idempotencia | rama host/queue/png/raster/api | Sin host 503; formato no disponible 422; reintento no duplica job |
| 8 | Simulación | Instalación en `agente`: tarball 18, hashes manifiesto/artefacto, test padre 13→18, host padre assets/proposal/render/jobs | PS-08 handoff instalable, no escribir en agente sin permiso | `docs/integration/`, paquete | Padre falla cerrado sin host; suite padre verde tras conectar |
| 9 | Simulación | C9 entrenable: capacidad+plantilla+policy+ejemplos+límites+qué no prometer | PS-09 fichas C9 por capacidad/plantilla | `docs/campana-12-fases/`, luego manual en agente | Agente nuevo aprende solo del manual |
| 10 | Simulación | Squad paralelo: reparto dominios, owners, orden merge, anti-solape | PS-10 matriz squad/archivos/olas | docs campaña | Dos agentes no tocan mismo archivo en misma ola |
| 11 | Ejecución | Olas código por dominio: contratos/plantillas, efectos, preview/render/jobs, assets/RAG, SDK/C9, lab/fixtures | PS-11.x patchsets mínimos + fixes + tests | según dominio | Suite verde por ola; receipt efecto; no acortar código |
| 12 | Cierre | Certificación, formación en `agente`, interfaz amigable al final, visión espacial solo tras factoría | PS-12 manual, prueba no técnico, ledger actualizado | `agente` con permiso, docs aquí | Niño/gestoría/Sol crean hablando; no prometer inabarcables |

## Olas de ejecución fase 11 (paralelo seguro)
- Ola A contratos/plantillas: `src/contracts.ts`, `templates/**`, tests contratos. No toca graphics.
- Ola B efectos/preview: `effect-chain.ts`, preview executor. Depende A schema.
- Ola C render/jobs/host: queue, png/raster, local api/host. Depende B cadena.
- Ola D assets/RAG/biblioteca metadatos: `src/factory/assets/**`, sin tocar binarios pendientes.
- Ola E SDK/C9/manifest: `src/sdk/**`, package. Depende A-D fichas.
- Ola F lab/fixtures/CI: `lab/**`, `.github/**`, smokes. No toca src salvo fixture.
Merge orden A→B→C→E, D/F en paralelo con revisión cruzada.
