# 02 — Zonas: qué hay, qué falta, qué se toca, gate

Formato por zona: Hay / Falta / Toca / Gate que puede fallar. Sin juicio de terminado.

## Z01-Z02 Visión espacial y fase 2
Hay: manifiesto, mesa DJ, 8 canales, partitura, perfiles. Falta: todo código, a propósito. Toca: solo docs hasta certificar factoría. Gate: ninguna fase 2 entra en código antes de gate factoría firmado por Alfonso.

## Z03-Z06 Factoría, Knowledge Lab, art direction, motion graphics
Hay: 71 docs lab, microspecs/patchsets M1-M9, art-direction 8, motion-graphics 13, ledger 199/260. Falta: reconciliar ledger con docs sin actualizar, aceptación visual fundador, convertir microspecs en patchsets ejecutables por dominio. Toca: `docs/01-motion-factory/**`, `docs/codex-autonomous/ledger.json`. Gate: cada unidad 260 con estado, evidencia y dueño; sintético no cuenta como certificado.

## Z07-Z10 Contratos, comportamientos, gráficos, materiales
Hay: compiladores/muestreadores puros, 12 primitivas comportamiento, partículas sembradas, óptica/CSS, composición, texto `run-fade`. Falta: `glyph-morph`/`typewriter` declarados rechazados, contrato de intención, límites por plantilla, `declared_only` explícito. Toca: `src/contracts.ts`, `src/factory/behaviors/**`, `graphics/**`, `materials/**`. Gate: misma entrada = mismo hash; fuera de límites = error corregible, nunca feo silencioso.

## Z11 Efectos
Hay: catálogo 200, 9 en rama. Falta: conectar 9 a preview/render, resto por familias valor/coste. Toca: rama `effect-chain.ts`, preview/render executors. Gate: preview y render misma cadena, intensidad 0-1, cadena ≤16, determinista.

## Z12 Plantillas
Hay: golden prosa, recipes acotadas. Falta: catálogo versionado legible máquina: id, nombre humano, descripción, frases activación, parámetros/límites/defaults, ops/efectos internos, ejemplos. Mínimo: logo vivo, intro reel, nombre neón, texto cristal, icono respira, transición, portada, objeto salta con estela, fondo ambiental, buggy entra saltando. Toca: nuevo `templates/` + schema + tests. Gate: LLM externo elige y rellena sin inventar parámetros; niño/gestoría/Sol ejemplos pasan preview.

## Z13-Z14 Biblioteca y RAG
Hay: 403 entidades, catálogo, taxonomía, retrieval híbrido, lexicon, style families. Falta: derechos, enlazar 119/133, metadatos aprobados como capacidad, evidencia trazable. Toca: `library/**` solo lectura de derechos, `src/factory/assets/**`. Gate: pendiente de derechos nunca se publica ni renderiza; asset leído solo metadatos.

## Z15-Z18 LLM interno, preview, render, jobs/host
Hay rama: propuesta determinista, preview JSON/PNG acotado, render PNG/SVG cola local, jobs read, API local, host local. Falta: escena real en render (no tarjeta fondo/rejilla/barras), vídeo mp4/webm/webp/glb en paquete, binarios API, auth propia delegada, cola multiproceso, CI remota ejecutada, integración padre probada. Toca: rama C8 archivos listados en inventario Z16-Z18. Gate: brief→propuesta→preview→render→job→receipt con idempotencia; sin host 503 claro; formato no disponible 422 claro.

## Z19-Z20 SDK y spatial
Hay: package/registry/executors, spatial demo/exhibits/navigation/topography. Falta: manifest consumible por `agente` sin fijar lista en UI, C9 entrenable, sitios normales con pantalla explicativa. Gate: manifest manda; UI no hardcodea operaciones.

## Z21-Z22 UI lab y lab pipelines
Hay: 9 HTML estudio, Vite 3, scripts Blender/FFmpeg/Chromium/smokes. Falta: separar laboratorio de producto, fixtures reproducibles, presupuestos. Gate: estudio no se vende como interfaz; pipeline con fixture y hash.

## Z23-Z27 Formación, integración, proceso, museo, interfaz/traductor
Hay: skills manual/SOPs/UX canon, handoff instalación, ledger, Living Museum diseño. Falta: manual formación desde inventario en `agente`, tarball 18 en padre, test 13→18, host padre conectado, interfaz amigable y traductor en `agente`. Gate: agente nuevo aprende del manual sin leer todo el repo; no técnico crea hablando en prueba final.
