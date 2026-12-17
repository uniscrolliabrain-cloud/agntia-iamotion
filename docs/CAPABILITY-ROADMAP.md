# Capability roadmap — lista cerrada (Olas 0-5, alpha.4)

Lista cerrada de capacidades de IAMotion: **45** en total. Primero las 19 del
inventario `docs/dogfooding-01/AG02-INVENTARIO.json` (evidencia histórica; esta
lista la supersede como planificación), después 23 envoltorios de motores que
ya existen en `src/` con utilidad diferenciada, y 3 operaciones de filtro
(Ola 4). Ningún motor de esta lista es inventado: cada fila nombra archivo y
símbolo verificados en disco. Añadir o quitar una capacidad exige editar esta
lista en el mismo cambio que la implementa; no hay capacidades implícitas
fuera de ella.

Los 200 filtros visuales (`docs/vision/2026-12-15-CATALOGO-200-FILTROS-VISUALES.md`)
no son capacidades: son un catálogo parametrizado bajo las 3 operaciones de
filtro de la Ola 4 (154/200 implementados sobre frame RGBA puro, 46/200
declarados con adaptador y motivo; ver `docs/FILTERS.md`).

## Contrato vigente de las 45 C8 (Olas 1+2+3+4, alpha.4)

- Ejecutores en `src/sdk/capability-package.ts` +
  `src/sdk/behavior-executor.ts` + `src/sdk/lifecycle-executors.ts` (Ola 2) +
  `src/sdk/engine-*.ts` (Ola 3, por familias); manifest en
  `buildMotionPackageManifest()` (versión `0.0.1-alpha.4`, 45 capacidades;
  el digest del manifest cambió al añadir las 3 de filtro, el padre debe
  re-fijar el pin cuando consuma esta ola).
- Salida real: `output = { result, evidence }`. `result` es la salida intacta
  del motor (objeto, array, CSS o spec); `evidence` va **dentro** de `output`
  porque el `CapabilityExecutionResult` del padre solo tiene
  `output`/`outcome`/`externalRef`, sin campo evidence independiente (P3).
  Envoltorio uniforme en vez de `result.evidence`: varias salidas son arrays
  o registros planos (CSS, spec espacial) que no admiten clave extra sin
  romperse o perderla en JSON. El manifest declara esta forma.
- `evidence` (`src/sdk/evidence.ts`, schemaVersion 1): `candidateId`
  determinista (capacidad+recurso+revisión+seed+digest de spec), `seed`
  opcional de entrada (string ≤128 o entero uint32; hoy no altera la
  compilación, es gancho), `specDigest` de la specification+policy validadas
  (`null` en `motion.assets.read`, que no tiene spec), `metrics.outputBytes`
  medido sobre `result`, `violations: []` como gancho sin evaluador todavía.
- Specification/policy tipadas por familia en `src/sdk/visual-specs.ts`
  (aesthetic, cinematic, spatial, optical, composition, behavior; versión 1),
  reutilizando los esquemas Zod que los motores ya exigen. El host entrega
  `MotionVisualResource` tipado por capacidad; el ejecutor parsea antes de
  llamar al motor. Policy de spatial/composition es registro abierto porque
  esos motores no la consumen hoy (los hosts sintéticos pasan `{}`).
- Ola 2 (H3), particularidades técnicas en el hijo y ciclo en el padre:
  `aesthetic.session` es estado puro referenciado (refs + specDigest +
  status/stateRevision) guardado por un puerto host opcional
  `sessions` (put create-if-absent/CAS, get, current); sin puerto deniega
  `IAMOTION_SESSION_PORT_UNAVAILABLE` y el hijo no tiene store ni instancia
  el adapter de `createAestheticSession` (mount/draw es del host al
  consumir). Crear es idempotente por idempotencyKey (sessionId
  determinista), cerrar es idempotente y no exige que el recurso siga
  vigente; leer una sesión abierta sí revalida recurso y digest.
- `motion.status`: versión, 45 operaciones con madurez/puerto/efecto y
  presencia de puertos del host (incluido `engines`); sin autoridad ni
  datos de tenant.
- `motion.spec.propose`: valida la specification propuesta contra el schema
  tipado de su familia y la policy del host (nunca del caller), sin efecto;
  devuelve `valid`, digest de la propuesta tal como se envió y violaciones
  (también en `evidence.violations`); una propuesta inválida es resultado
  confirmado con `valid:false`, no excepción ni aplicación. Cubre las 11
  visuales; la propuesta de behavior es `motion.behavior.compile`.
- `motion.preview.request` / `motion.render.request` / `motion.jobs.read`:
  el hijo prepara y valida la petición (formato, dimensiones con
  presupuesto de píxeles, frame/timeMs en preview, fps y estimación de
  frames con presupuesto 18000 en render cuando la spec declara duración,
  reducedMotion del host) y delega en un puerto host opcional `jobs`
  (submit/read/current); sin puerto deniegan `IAMOTION_JOB_PORT_UNAVAILABLE`.
  No hay cola, worker ni renderer en el hijo: confirmado significa que el
  host aceptó la petición, no que se renderizara nada. Cola durable,
  aprobación (render declara `requiresApproval:true`), reintentos,
  cancelación y artefactos son del runtime padre, que mapea su ciclo a los
  estados del recibo (`accepted|queued|awaiting-approval|running|
  succeeded|failed|cancelled`) y devuelve solo refs de artefactos.
- Seed: declarado en todas menos `motion.assets.read`, `motion.status` y
  `motion.jobs.read`, que no producen candidato.
- Ola 3 (H4), los 23 envoltorios: un solo puerto host opcional `engines`
  (`resolveEngine`/`currentEngine`, `src/sdk/engine-core.ts`); sin puerto
  deniegan `IAMOTION_ENGINE_PORT_UNAVAILABLE`. Refs-only: el caller manda
  resourceId+revision y parámetros operacionales acotados (tiempo, ticks,
  query, stage, foco, edits); specification tipada por capacidad en
  `src/sdk/engine-specs.ts` (schema del motor donde está exportado, espejo
  exacto donde es privado) y la autoridad que cada motor necesita
  (contexto de asset, measure de layout, reader de dataset, autoridad
  espacial, scopes autorizados) la aporta el host en el recurso, nunca el
  caller. Identidad contra ctx, vigencia antes y revalidación después,
  `output={result,evidence}` con specDigest de specification+parámetros.
  Denegación de scope (data/analytics/retrieval/brief/RAG) lanza
  `IAMOTION_ENGINE_DENIED`, nunca resultado vacío; veredictos del motor
  `{ok:false,code}` (expand, receta, layout, texto, datos, Blender) son
  resultado confirmado, como `motion.spec.propose`.
- Motores con estado sin estado en el hijo: `motion.document.edit` recibe
  documento+historial del host y devuelve el siguiente estado (el store
  ganó inyección de historial y `history()`, aditivo); el hijo no persiste
  nada. `particles.field.simulate` continúa desde el checkpoint del host
  y devuelve el siguiente. `particles.organic.field` no tiene checkpoint
  en el motor: se envuelve como función pura seed+targets+ticks
  recalculada desde el origen (≤2400 ticks), sin fingir sesión reanudable.
  `spatial.tiles.layout` muestrea la transición como función pura de
  poses from/to. Índices de retrieval se construyen por llamada desde las
  cards del host y se descartan; embeddings, medición DOM/fuentes, lectura
  de datasets y autorización de assets quedan en el host; Blender solo
  valida/compila recetas, nunca se lanza el proceso. Reduced-motion del
  host congela ticks de partículas y se OR-ea en surface/ambient/editorial/
  behavior/camera/tiles.

## Las 19 del inventario

| # | id | motor / fuente en src | estado hoy | ola |
|---|---|---|---|---|
| 1 | `motion.behavior.compile` | `factory/behaviors/grammar.ts` · `composeBehaviors` | C8 ejecutable | 1 |
| 2 | `aesthetic.scene` | `factory/graphics/aesthetic-runtime.ts` · `compileAestheticScene` | C8, falta puerto padre | 1 |
| 3 | `aesthetic.sample` | `factory/graphics/aesthetic-runtime.ts` · `sampleAestheticScene` | C8, falta puerto padre | 1 |
| 4 | `cinematic.sequence` | `factory/graphics/cinematic-sequence.ts` · `compileCinematicSequence` | C8, falta puerto padre | 1 |
| 5 | `cinematic.frame` | `factory/graphics/cinematic-sequence.ts` · `sampleCinematicFrame` | C8, falta puerto padre | 1 |
| 6 | `spatial.compile` | `factory/graphics/spatial-choreography.ts` · `compileSpatialChoreography` | C8, falta puerto padre | 1 |
| 7 | `spatial.sample` | `factory/graphics/spatial-choreography.ts` · `sampleSpatialChoreography` | C8, falta puerto padre | 1 |
| 8 | `spatial.gradient` | `factory/graphics/spatial-choreography.ts` · `sampleLivingGradient` | C8, falta puerto padre | 1 |
| 9 | `composition.bind` | `factory/graphics/behavior-tracks.ts` · `bindCompositionBehaviors` | C8, falta puerto padre | 1 |
| 10 | `composition.sample` | `factory/graphics/behavior-tracks.ts` · `sampleCompositionFrame` | C8, falta puerto padre | 1 |
| 11 | `optical.resolve` | `factory/materials/optical-layer.ts` · `resolveOpticalLayers` | C8, falta puerto padre | 1 |
| 12 | `optical.css` | `factory/materials/optical-layer.ts` · `opticalCss` | C8, falta puerto padre | 1 |
| 13 | `motion.assets.read` | `sdk/visual-library.ts` · `readVisualAsset` | C8, falta puerto padre | 1 |
| 14 | `aesthetic.session` | `sdk/lifecycle-executors.ts` · `createAestheticSessionExecutor` (adapter SDK en `sdk/aesthetic-session.ts`) | C8, falta puerto padre `sessions` | 2 |
| 15 | `motion.status` | `sdk/lifecycle-executors.ts` · `createMotionStatusExecutor` | C8 ejecutable sin puerto (sin autoridad) | 2 |
| 16 | `motion.spec.propose` | `sdk/lifecycle-executors.ts` · `createMotionSpecProposeExecutor` + `sdk/visual-specs.ts` · `validateMotionVisualSpec` | C8, falta puerto padre visual | 2 |
| 17 | `motion.preview.request` | `sdk/lifecycle-executors.ts` · `createMotionPreviewRequestExecutor` | C8, falta puerto padre `jobs` (sin preview real en el hijo) | 2 |
| 18 | `motion.render.request` | `sdk/lifecycle-executors.ts` · `createMotionRenderRequestExecutor`; motor candidato padre/host `factory/graphics/cinematic-sequence.ts` · `renderCinematicFrames` | C8, falta puerto padre `jobs` + aprobación | 2 |
| 19 | `motion.jobs.read` | `sdk/lifecycle-executors.ts` · `createMotionJobsReadExecutor` | C8, falta puerto padre `jobs` | 2 |

Ola 2 no duplica runtime del padre: sesiones/render/jobs aportan lo técnico
del hijo; lifecycle de ejecución, aprobaciones, colas durables y reintentos
quedan en el padre. Las 19 están en el manifest y en el registro
(`src/sdk/capability-registry.ts`, 19 entradas `implemented`); ejecutables
hoy sin puertos nuevos del padre: `motion.behavior.compile` y
`motion.status`. El resto deniega cerrado hasta que el padre componga los
puertos visual/assets/sessions/jobs.

## Envoltorios de motores existentes (23, Ola 3 completada)

| # | id propuesto | motor / fuente en src | utilidad diferenciada | ola |
|---|---|---|---|---|
| 20 | `motion.behavior.sample` | `factory/behaviors/sampler.ts` · `sampleBehaviorTimeline` | muestrear timeline compilado sin recompilar | 3 |
| 21 | `motion.behavior.expand` | `factory/behaviors/grammar.ts` · `expandBehavior` | primitiva+intensidad → spec validada, previo a compilar | 3 |
| 22 | `motion.document.edit` | `sdk/motion-document.ts` · `createMotionDocumentStore` | edición versionada escena/film con undo/redo | 3 |
| 23 | `aesthetic.techniques.retrieve` | `factory/graphics/aesthetic-runtime.ts` · `retrieveAestheticTechniques` | recuperar técnicas por query/features | 3 |
| 24 | `particles.recipe.compile` | `factory/graphics/recipes.ts` · `compileParticleRecipe` | receta de partículas acotada por ámbito | 3 |
| 25 | `particles.field.simulate` | `factory/graphics/particles/simulate.ts` · `ParticleField` | simulación con checkpoint reproducible | 3 |
| 26 | `particles.organic.field` | `factory/graphics/particles/organic-field.ts` · `OrganicField` | campo orgánico con targets y avance por ticks | 3 |
| 27 | `graphics.layout.resolve` | `factory/graphics/layout.ts` · `resolveGraphicsLayout` | layout medido por viewport | 3 |
| 28 | `graphics.text.prepare` | `factory/graphics/text.ts` · `prepareGraphicsText` | texto grafema-seguro con spans | 3 |
| 29 | `graphics.data.bars` | `factory/graphics/data.ts` · `prepareBarChart` | datos autorizados → barras exactas | 3 |
| 30 | `editorial.compile` | `factory/graphics/editorial-motion.ts` · `compileEditorialMotion` | coreografía editorial sobre texto bloqueado | 3 |
| 31 | `editorial.sample` | `factory/graphics/editorial-motion.ts` · `sampleEditorial` | muestreo editorial con reduced-motion | 3 |
| 32 | `analytics.sculpture.prepare` | `factory/graphics/analytics-sculpture.ts` · `prepareRevenueSculpture` | dataset autorizado → escultura de datos | 3 |
| 33 | `surface.resolve` | `factory/materials/surface.ts` · `surfaceTarget`/`sampleSurface`/`surfaceCss` | pose de superficie + CSS en una operación | 3 |
| 34 | `ambient.sample` | `factory/materials/ambient-field.ts` · `sampleAmbientField`/`blendAmbientFrames`/`ambientCss` | campo ambiental muestreado y mezclado | 3 |
| 35 | `spatial.view.compile` | `factory/spatial/topography.ts` · `compileSpatialView` | vista espacial con autoridad y revisión | 3 |
| 36 | `spatial.camera.navigate` | `factory/spatial/navigation.ts` · `spatialBookmark`/`interpolateSpatialCamera` | cámara por foco semántico | 3 |
| 37 | `spatial.tiles.layout` | `factory/graphics/spatial-layout.ts` · `layoutSpatialTiles`/`SpatialTransition` | tiles y transición espacial | 3 |
| 38 | `assets.retrieve.scoped` | `factory/assets/retrieval.ts` · `ScopedLexicalIndex` (+ `hybrid-retrieval.ts` · `ScopedHybridIndex`) | recuperación acotada por ámbito | 3 |
| 39 | `assets.brief.build` | `factory/assets/proposal-context.ts` · `buildScopedVisualBrief` | brief visual con evidencia acotada | 3 |
| 40 | `assets.rag.compile` | `factory/assets/rag-compiler.ts` · `compileRag` | tarjetas RAG con digest y tombstones | 3 |
| 41 | `blender.recipe.validate` | `factory/renderers/blender/recipe.ts` · `validateReconstructionRecipe` | receta Blender solo con assets autorizados | 3 |
| 42 | `blender.sculpture.compile` | `factory/renderers/blender/sculpture.ts` · `compileSculpture` | receta escultórica validada | 3 |

Estado Ola 3: los 23 están en el manifest y en el registro (42 entradas
`implemented` en total); ejecutables hoy sin puertos nuevos del padre:
`motion.behavior.compile` y `motion.status`. Los 23 deniegan cerrado
hasta que el padre componga el puerto `engines`. Ningún motor de la lista
quedó excluido: todos se pudieron envolver sin DOM/canvas/red/persistencia
en el hijo, con las particularidades de estado declaradas arriba.
Tests: `tests/capability-ola3.test.mjs` (host sintético feliz por familia,
sin puerto deniega las 23, identidad errónea, revocación, scope denegado,
inyección de specification rechazada).

## Filtros (3, Ola 4 completada)

| # | id | motor / fuente en src | utilidad diferenciada | ola |
|---|---|---|---|---|
| 43 | `filter.apply` | `sdk/filter-executors.ts` · `createMotionFilterExecutors` | un nodo del catálogo de 200 sobre frame RGBA puro | 4 |
| 44 | `filter.chain` | `sdk/filter-implementations.ts` · `executeMotionFilterGraph` | cadena/grafo tipado con compatibilidad de señales y presupuestos | 4 |
| 45 | `filter.preview` | `sdk/filter-executors.ts` · `createMotionFilterExecutors` | mismo grafo sobre frame reducido para preview | 4 |

Estado Ola 4: contrato FX tipado (`sdk/filter-contract.ts`: id, versión,
señales frame/secundario/historial/evento/audio vs malla/escena/cámara/
profundidad/texto/vector/simulación, parámetros tipo/unidad/rango/default,
seed, máscara, mezcla, orden, color lineal, alpha, reduced-motion
congela-tiempo, anti-destellos por delta de luminancia, presupuesto perf,
adaptador declarado) y **154/200 filtros implementados** por familias
(6+19+18+16+19+8+19+14+16+19) como kernels puros JS sin DOM
(`sdk/filter-kernels-a/b/c.ts`), cada uno con checksum de frame de
referencia determinista, prueba de extremos y cadena por familia
(`tests/capability-ola4.test.mjs`). Los **46/200 restantes quedan
declarados** en catálogo con adaptador, señal requerida y motivo exacto
(lista en `docs/FILTERS.md`) y deniegan
`IAMOTION_FILTER_NOT_IMPLEMENTED` si se aplican: no se fingen sobre un
frame plano. Puerto host opcional `filters` (specification+policy del
host, refs-only, revalidación, `output={result,evidence}`); sin puerto
deniegan cerrado. Ejecutables hoy sin puertos nuevos del padre:
`motion.behavior.compile` y `motion.status`.

Notas honestas de alcance:

- Motores con estado (`ParticleField`, `OrganicField`, document store,
  sesión) quedaron envueltos con lifecycle gobernado (estado del host que
  entra y sale), no fingidos como operaciones puras sin más: ver
  particularidades Ola 3 arriba.
- Piezas de PR #2/#3 (document-runtime, capability-audit, contraste WCAG)
  están decididas para **rescatar, no reimplementar** (D3), pero no están en
  `main` y no se han rescatado en esta ola: `motion.document.edit` se apoya
  en el store que ya existe y puede quedar supersedido por el runtime
  rescatado; el contraste que hoy exige el motor óptico (≥4.5 interno en
  `optical-layer.ts`) no es la pieza WCAG de la PR.
- Capability-audit que pueda fallar: hecha en Ola 5 (ver abajo).

## Certificación/empaquetado (Ola 5)

- `scripts/capability-audit.mjs` (`pnpm audit:capabilities`, tras build):
  cruza registro vs manifest vs ejecutores vs exports reales del SDK vs
  archivos en disco (fuentes compuestas con `+`, símbolos compuestos con
  `/`, cada parte verificada). Operación o símbolo ausente/de sobra,
  duplicado, fuente inexistente o contrato incompleto = error y exit != 0;
  madurez `implemented` sin refs de evidencia = warning (hoy 45 warnings,
  0 errores, 52 símbolos verificados: implementado no es certificado ni
  activo). `tests/capability-audit.test.mjs` demuestra que falla con
  registro manipulado en memoria y vía archivo temporal (exit != 0).
  La primera pasada cazó una inconsistencia real: `ScopedHybridIndex`
  vive en `hybrid-retrieval.ts`, no en `retrieval.ts`; el registro ahora
  nombra ambas fuentes. También se corrigió `build-living-skill.mjs`,
  que rechazaba símbolos/fuentes compuestos y rompía `build:knowledge`.
- `scripts/consume-parent.mjs`: probe de consumidor con host sintético
  completo (asset/visual/assets/sessions/jobs/engines/filters) que ejecuta
  **las 45 operaciones del manifest** contra el tarball instalado y reporta
  cobertura por operación (confirmada o denegación esperada con código y
  motivo; ninguna sin cubrir o el probe falla). Resultado alpha.4:
  45/45 confirmadas, 0 denegaciones esperadas, 0 sin cubrir.
- `scripts/pack-parent.mjs`: por defecto exige árbol limpio y destino
  fuera del repo. Con `--allow-working-tree` (campaña sin commitear por
  diseño) empaqueta en `release/` registrando en `iamotion-release.json`
  `sourceRevision=a5ae072+working-tree`, `baseRevision` completo,
  `workingTreeDigest` (status + diff + contenidos no rastreados, salvo
  `release/`/`dist/`/`node_modules/`), rutas sucias, digests de
  tarball/manifest/contratos/consumer-lock/evidence y conteos
  (capacidades, cobertura probe, filtros 200/154/46, auditoría, tests).
  No finge procedencia de commit para trabajo sin commitear.
- Living Skill/manual de agentes (`skills/motion-engineering/`) actualizado
  solo con evidencia: 45 operaciones, puertos necesarios, 154/200 filtros
  implementados y 46 pendientes, madurez no certificada, suite 175/175 +
  typecheck al cierre de la ola.
- Pendientes que quedan, sin fingir: 46 filtros declarados; refs de
  evidencia por capacidad para silenciar los 45 warnings de madurez;
  puertos del padre (visual/assets/sessions/jobs/engines/filters) para que
  las 43 operaciones restantes ejecuten fuera del host sintético.
