# 04 — Poco trabajo → nuevas capacidades operativas C8/C9 instalables

Criterio: ya existe código/diseño; falta recablear, exponer con contrato, test y ficha C9. No interfaz técnica como producto: consola interna diagnóstico; humano habla vía LLM en `agente`.

| Capacidad propuesta | Base existente | Trabajo mínimo | Contrato | Gate |
|---|---|---|---|---|
| `motion.status` en main | rama workflow executors | traer rama C8 plan fase 4 | versión, integración activa, canales sí/no | sin host = false honesto |
| `motion.spec.propose` | propuesta determinista rama, `proposal.ts` | exponer + límites plantilla | brief→MotionSpec v1, no guardada | misma entrada misma salida |
| `motion.preview.request` | preview JSON/PNG rama | escena real, no sintético | 1-64 muestras; PNG ≤4, ≤262.144 px, base64 imagen | hash determinista |
| `motion.render.request` + `motion.jobs.read` | cola local, PNG/SVG rama | escena real, idempotencia, receipt | jobId accepted; estados queued/running/succeeded/failed/cancelled | reintento no duplica |
| `motion.effects.apply` (nueva) | 9 FX rama effect-chain | conectar preview/render, cadena ≤16 | intensidad 0-1, FX id validado | preview=render cadena |
| `motion.templates.list/read` (nueva) | golden/recipes diseño | catálogo JSON versionado 10 plantillas | id, nombre humano, frases, parámetros/límites/defaults | LLM elige sin inventar |
| `motion.intent.validate` (nueva) | contracts Zod | intención plantilla+texto+colores+velocidad+intensidad | error corregible fuera límites | nunca feo silencioso |
| `motion.assets.read` ampliada | main metadatos | derechos/policy en ficha | solo aprobados, no binarios pendientes | pendiente rechazado |
| `motion.behavior.compile` C9 | 12 primitivas | ficha ejemplos/límites por verbo | breathe/settle/etc con parámetros seguros | agente aprende del manual |
| `aesthetic/cinematic/spatial/composition.sample` C9 | muestreadores main | fichas + plantillas que los usan | muestra JSON/PNG vía preview | ejemplo humano pasa |
| `optical.resolve/css` C9 | materiales/óptica | plantilla logo vivo/cristal | CSS determinista | preview coincide |
| `motion.library.search` (nueva, metadatos) | retrieval/RAG assets | exponer búsqueda aprobada | evidencia, origen, derechos | sin binario, trazable |
| `motion.export.spec.validate` | export-spec valida formatos | exponer validación previa | png/svg ok; mp4/webm/webp/glb error claro hasta implementar | 422 claro |

C9 por capacidad: id, nombre humano, frases ejemplo, plantilla(s), parámetros/límites/defaults, policy permisos, coste/presupuesto, errores traducidos, receipt, qué no prometer, ejemplo niño/gestoría/Sol.
Instalable: manifest manda, paquete tarball con hashes, host padre fail-closed, test padre actualizado, manual formación en `agente`.
