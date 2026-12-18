# MISIÓN — Auditoría y certificación independiente de TYPO-MOTION

**Repositorio auditado:** `uniscrolliabrain-cloud/agntia-iamotion`
**Rama candidata:** `TYPO-MOTION` @ `1c9e93fd598df461e4b36d8661d2bc59d4826a50`
**Baseline diferencial:** `main` @ `8ac97471d853785375e2bd94a8a1b0ca4b0a4b0f`
**Rama de instrucciones:** `handoff/typo-motion-certification` @ `345a918bbb29c5d0a1ba9638a6173a48a40dde9d` (solo añade el mandato; no es candidata)
**Rol ejecutado:** auditor y certificador independiente. No implementador.
**Fecha de ejecución:** 2026-12-02
**Restricciones respetadas:** cero modificaciones a código, tests, contratos, configuración, dependencias o lockfiles; cero commits, pushes, merges, rebases o despliegues; cero acceso a secretos; cero cambios al repositorio padre `agntia`; checkouts aislados (`audit/repo` = TYPO-MOTION, `audit/wt-main` = main detached); arnés de navegador creado fuera del árbol versionado (`/tmp/consumer`).

---

## 1. Resumen ejecutivo

TYPO-MOTION es, en su estado real, **una infraestructura experimental pequeña y limpia de composición temporal para conversación** (509 líneas de TypeScript en 21 módulos, 376 líneas de tests en 21 archivos, 46 tests) acompañada de **267 KB de documentación de especificación** (211 documentos) que describe una arquitectura mucho mayor que la implementada. La rama es **puramente aditiva**: no toca ni una línea de código existente salvo `package.json` (exports y un script), no modifica el lockfile y no altera `src/index.ts`. Los 124 tests preexistentes de `main` siguen exactamente igual (123 PASS + 1 FAIL preexistente); no se detectó **ninguna regresión**.

Los 46 tests nuevos **pasan al 100 %** cuando se ejecutan directamente contra `dist`. El problema es que **no pueden ejecutarse por los comandos declarados**: `pnpm typecheck`, `pnpm build`, `pnpm test` y `pnpm test:conversation` abortan con `exit 2` por un error de TypeScript (`TS2308` en `src/index.ts:80`) que **ya existe en `main`**. Además, el workflow nuevo `.github/workflows/typo-motion-verification.yml` **falla en su primer paso** (`pnpm install --frozen-lockfile`) porque omite `--ignore-scripts`, que sí usa el workflow preexistente de `main`. Resultado: **4 de 5 pasos del gate declarado en la propia rama están en rojo**, y la documentación de la rama ya lo reconoce ("tests escritos y no ejecutados").

La distribución sí está verificada de forma independiente: el tarball (181 archivos, 112 489 bytes) instala en un consumidor limpio, expone los 15 símbolos esperados, no filtra APIs de autoría, resuelve el CSS ornamental, resuelve tipos en `tsc --strict` y compila en un bundle Vite 7 de navegador (106.35 KB / 31.53 KB gzip, dominado por Zod).

En navegador real (Chromium vía Playwright) el adaptador funciona de 24 a 768 slots: `admit` 4–29 ms, p95 de frame 16.7–16.8 ms, 0 long tasks, una sola caída de frame (49.9 ms) a 768 slots, disposición limpia (0.2–3.9 ms) y contenido semántico siempre visible. Con `prefers-reduced-motion: reduce` el movimiento desaparece y el trazado reversible es idéntico. No hay **ni un solo test automatizado del adaptador DOM** (el archivo más denso y de mayor riesgo) y no hay infraestructura DOM en el repositorio.

**Veredicto:** `GO_CONDITIONAL` para integrar en `main` **la infraestructura experimental aislada** (subpath `@agntia/motion/conversation`), una vez corregidos 2 P0 (uno preexistente, uno introducido por la rama) y 6 P1; `NO_GO` para certificar cualquiera de sus capacidades como producción; `NOT_CERTIFIED` para rendimiento, accesibilidad y evaluación humana; `NO_GO` para la integración con el ecosistema Agntia (cero consumidores, cero reutilización de motores existentes).

---

## 2. Baseline y SHAs

| Elemento | Valor verificado |
|---|---|
| `main` | `8ac97471d853785375e2bd94a8a1b0ca4b0a4b0f` |
| `origin/main` | `8ac97471d853785375e2bd94a8a1b0ca4b0a4b0f` (idéntico) |
| `TYPO-MOTION` | `1c9e93fd598df461e4b36d8661d2bc59d4826a50` |
| `origin/TYPO-MOTION` | `1c9e93fd598df461e4b36d8661d2bc59d4826a50` (idéntico) |
| `handoff/typo-motion-certification` | `345a918bbb29c5d0a1ba9638a6173a48a40dde9d` |
| Merge base `main`↔`TYPO-MOTION` | `8ac97471d853785375e2bd94a8a1b0ca4b0a4b0f` (la punta de `main`) |
| Commits adelante / atrás | **276 / 0** (`git rev-list --left-right --count main...TYPO-MOTION`) |
| Commits sin el commit de handoff (`2b45cf9`) | **275 / 0** |
| Archivos afectados | **255** = 254 añadidos + 1 modificado (`package.json`) |
| Archivos sin el commit de handoff | **254** |
| Inserciones / borrados | 2793 / 3 |
| Estado inicial del checkout | limpio, sin archivos sin seguimiento |
| Lockfile | `pnpm-lock.yaml` **idéntico** a `main` (`git diff` vacío) |
| `src/index.ts` | **no modificado** |
| Diff de `handoff/*` vs `TYPO-MOTION` | 1 archivo: `HANDOFF-FREEBUFF-CERTIFICATION.md` (+254 líneas) |

**Verificación de las cifras declaradas en el mandato:** las cifras "275 commits / 254 archivos" son exactas **para `2b45cf9`** (el commit previo al handoff). Con el commit de handoff incluido son 276 / 255. El mandato decía "ninguno por detrás": correcto (0 behind).

**El documento de mandato ya estaba en la rama candidata:** el `HANDOFF-FREEBUFF-CERTIFICATION.md` de la rama handoff tiene sha256 `b05015d4da82fd3c10df9e9cd12c6f1d3083d343a49b0fb78a4a5218d5494022`, **idéntico** a `docs/GENERATIVE-EDITORIAL-COMPOSITION/P06/07-HANDOFF-FREEBUFF-AUDITORIA-INDEPENDIENTE.md` que ya existe en TYPO-MOTION. La rama handoff solo duplica el mandato en la raíz (P3-1).

**Entorno de ejecución (medido):**

| Componente | Versión |
|---|---|
| Node | v24.22.1 |
| pnpm | 11.25.0 (fijado por `packageManager`; instalado vía `npm i -g --prefix ~/.local`) |
| npm | 11.19.1 |
| SO | Ubuntu 24.04.5 LTS |
| CPU / RAM / disco | 2 vCPU / 3 GB / 7.8 GB |
| TypeScript | 5.9.3 |
| zod | 4.6.7 |
| hono | 4.13.22 |
| vite | 7.3.8 |
| three | 0.187.0 |

**Composición del trabajo:** 276 commits = 90 `research:` + 42 que tocan `src/` + 21 que tocan `test/` + 211 que tocan `docs/`. Distribución del diff por área: 211 documentos (273 850 bytes), 21 módulos fuente (509 líneas), 21 tests (376 líneas), 1 workflow.

**Conflicto de integración:** ninguno. `main` está completamente contenido en `TYPO-MOTION` (merge base = punta de `main`), el único archivo compartido modificado es `package.json` y el cambio es aditivo (nuevos subpaths `./conversation` y `./conversation/ornamental.css`, más el script `test:conversation`; `files` añade solo el CSS). Un merge sería fast-forward conceptual sin conflictos.

---

## 3. Matriz completa de comandos y resultados

SHA evaluado en TYPO-MOTION: `1c9e93f`; en main: `8ac9747`. Todos los comandos se ejecutaron en checkouts aislados.

| # | Comando exacto | SHA | Exit | Duración | Tests | Resultado |
|---|---|---|---|---|---|---|
| 1 | `git clone --no-single-branch https://github.com/…/agntia-iamotion.git` | — | 0 | ~20 s | — | OK, 10 ramas |
| 2 | `corepack prepare pnpm@11.25.0 --activate` | — | ≠0 | ~5 s | — | FAIL (error interno de corepack); sustituido por `npm i -g pnpm@11.25.0 --prefix ~/.local` → OK |
| 3 | `pnpm install --frozen-lockfile` (TYPO, `node_modules` limpio) | 1c9e93f | **1** | 3 s | — | **FAIL** `ERR_PNPM_IGNORED_BUILDS: esbuild@0.28.2` |
| 4 | `pnpm install --frozen-lockfile --ignore-scripts` (TYPO) | 1c9e93f | 0 | 5 s | — | OK; 21 paquetes; crea `pnpm-workspace.yaml` sin seguimiento (artefacto de instalación, eliminado) |
| 5 | `pnpm install --frozen-lockfile` (main) | 8ac9747 | **1** | 1 s | — | **FAIL** mismo `ERR_PNPM_IGNORED_BUILDS` |
| 6 | `pnpm install --frozen-lockfile --ignore-scripts` (main) | 8ac9747 | 0 | 1 s | — | OK (es lo que hace `verify.yml:16`) |
| 7 | `pnpm typecheck` | 1c9e93f | **2** | 2 s | 0 | **FAIL** `src/index.ts(80,1): error TS2308 … 'Capability'` |
| 8 | `pnpm build` | 1c9e93f | **2** | 3 s | — | **FAIL** mismo TS2308; **emite `dist` igualmente** (89 `.js` + 89 `.d.ts`) |
| 9 | `pnpm test:conversation` | 1c9e93f | **2** | 2 s | **0** | **FAIL**: `pnpm build && node --test …` aborta en el build; los 46 tests **no se ejecutan** |
| 10 | `pnpm test` | 1c9e93f | **2** | 2 s | **0** | **FAIL**: `tsc -p tsconfig.json && node --test` aborta en `tsc` |
| 11 | `pnpm pack --pack-destination /tmp` | 1c9e93f | 0 | 1 s | — | OK: `agntia-motion-0.0.1-alpha.0.tgz`, 181 archivos, 112 489 B |
| 12 | `node --test --test-isolation=none test/conversation-*.test.mjs` | 1c9e93f | **0** | 0.16 s | **46/46 PASS** | OK (21 archivos, 0 SKIP, 0 TODO) |
| 13 | `node --test --test-isolation=none` (suite completa) | 1c9e93f | **1** | 2.0 s | 170: 169 PASS / **1 FAIL** | FAIL preexistente `tests/material-surface.test.mjs:4` |
| 14 | `./node_modules/.bin/tsc --noEmit` (main) | 8ac9747 | **2** | 3 s | — | **FAIL** mismo TS2308 (idéntico) |
| 15 | `node --test --test-isolation=none` (main) | 8ac9747 | **1** | 2 s | 124: 123 PASS / **1 FAIL** | mismo FAIL preexistente |
| 16 | `tsc --noEmit --strict --module NodeNext --moduleResolution NodeNext --skipLibCheck src/factory/graphics/conversation/index.ts` | 1c9e93f | **0** | 1 s | — | **OK: el módulo de conversación compila limpio aislado** |
| 17 | `pnpm build:demo` | 1c9e93f | 0 | 2 s | — | OK (escribe en `apps/ui-lab/dist`, no en `dist/`) |
| 18 | `pnpm audit:library` | 1c9e93f | 0 | 1 s | — | OK (JSON con hash de entrada) |
| 19 | `pnpm report:package` | 1c9e93f | **1** | 1 s | — | FAIL `EXPECTED_LOCAL_STAGED_TARBALL` (precondición del script de laboratorio; preexistente) |
| 20 | `npm install ./agntia-motion-0.0.1-alpha.0.tgz` (consumidor limpio `/tmp/consumer`) | 1c9e93f | 0 | 8 s | — | OK |
| 21 | `node check.mjs` (consumidor: imports, CSS, sesión) | 1c9e93f | 0 | — | — | **15/15 exports**, 0 fugas de autoría, CSS 675 B con `prefers-reduced-motion`, plan y tick correctos |
| 22 | `tsc --noEmit --strict --module nodenext` (consumidor, tipos del subpath) | 1c9e93f | 0 | 2 s | — | OK, declaraciones resolubles |
| 23 | `vite build` (consumidor, bundle de navegador con adaptador + CSS) | 1c9e93f | 0 | 0.9 s | — | OK: 106.35 KB JS (31.53 KB gzip) + 0.54 KB CSS, 115 módulos |
| 24 | Arnés Chromium (Playwright) 3/12/40/127/128 slots + reduced motion | 1c9e93f | parcial | — | — | ver §3.2; 128 slots → `Uncaught ZodError` |
| 25 | `git status --porcelain` (ambos worktrees, al final) | — | — | — | — | **vacío** (ningún archivo versionado modificado) |
| 26 | `eslint` / `lint` | — | — | — | — | **NO EXISTE** script ni configuración de lint en el repositorio |

PASS/FAIL/SKIP agregados: **46 PASS / 0 SKIP / 0 NOT_RUN** en los tests nuevos cuando se invocan directamente; **0 ejecutados** por los comandos declarados. Suite completa: 169 PASS / 1 FAIL (preexistente) sobre 170; en main 123 PASS / 1 FAIL sobre 124.

### 3.2 Evidencia de navegador y rendimiento (Chromium real, 60 Hz)

Arnés externo (`/tmp/consumer/harness.ts`), 6 escenas simultáneas, contenido semántico real con la clase ornamental aplicada por el host:

| Escala | Slots | `admit` 6 escenas | Frames | p50 | p95 | Máx | Frames >20 ms | Long tasks | `dispose` |
|---|---|---|---|---|---|---|---|---|---|
| 3/escena | 24 | 4.1 ms | 54 | 16.7 | 16.8 | 16.8 | 0 | 0 | 0.2 ms |
| 12/escena | 78 | 20.2 ms | 54 | 16.7 | 16.8 | 33.3 | 1 | 0 | 0.5 ms |
| 40/escena | 246 | 10.7 ms | 54 | 16.7 | 16.7 | 16.8 | 0 | 0 | 0.8 ms |
| 127/escena | 768 | 29.4 ms | 54 | 16.7 | 16.7 | **49.9** | 1 | 0 | 3.9 ms |
| 40/escena reducido | 246 | 13.3 ms | 54 | 16.7 | 16.8 | 16.8 | 0 | 0 | 0.9 ms |
| 40/escena familia `tree` | 246 | 12.2 ms | 54 | 16.7 | 16.7 | 16.8 | 0 | 0 | 0.9 ms |
| 128/escena | 774 | — | — | — | — | — | — | — | — | **`Uncaught ZodError`** (129 slots > límite 128) |

Reversibilidad ornamental medida con asentamiento (5 rAF) y lectura de propiedades en línea: llegar al 50 % del scroll **desde arriba** y **desde abajo** produce valores **idénticos** (`down == up == "0.25|8px"`), y la relectura en la misma posición es estable. La no-reversibilidad aparente de la traza bruta inicial era un artefacto del arnés (muestreo antes de asentar), no un defecto del motor. Con `prefers-reduced-motion: reduce`: `transform: none`, trazado simétrico idéntico.

**NO_RUN justificados:** memoria/CPU de heap (sin perfilador estable en este entorno), lector de pantalla, dispositivos móviles reales, evaluación humana comparada, fixtures de 1000 bloques (máximo probado 774 nodos), inventario del repositorio padre `agntia` (prohibido por el mandato), despliegue.

---

## 4. Comparación diferencial con `main`

| Verificación | main `8ac9747` | TYPO-MOTION `1c9e93f` | Clasificación |
|---|---|---|---|
| `tsc --noEmit` | FAIL TS2308 `src/index.ts(80,1)` | FAIL TS2308 idéntico | **Preexistente en main** (no regresión) |
| `tsc -p tsconfig.json` (build) | FAIL TS2308 | FAIL TS2308 | **Preexistente** |
| Suite de tests | 124 tests, 123 PASS, 1 FAIL (`tests/material-surface.test.mjs:4`) | 170 tests, 169 PASS, **1 FAIL idéntico** | Suite nueva al 100 %; **sin regresiones** |
| Fallo `material-surface` | `highlight: 0.09999999999999998` vs `0.1` | idéntico | **Preexistente**: tolerancia de coma flotante en un `deepStrictEqual` (`tests/material-surface.test.mjs:4`, col. ~189) |
| `pnpm install --frozen-lockfile` | FAIL (`ERR_PNPM_IGNORED_BUILDS`) | FAIL idéntico | **Ambiental/herramienta** (pnpm 11.25.0), no de código |
| Workflow CI | `verify.yml` usa `--ignore-scripts` → instala | `typo-motion-verification.yml:18` sin `--ignore-scripts` → **falla** | **Regresión introducida por TYPO-MOTION** (solo en el workflow nuevo) |
| `pnpm test` / `test:conversation` / `build` | abortan por TS2308 | abortan por TS2308 | **Preexistente**, agravado porque la rama declara esos comandos como su gate |
| `pnpm pack` | 181 archivos (sin `test:conversation`) | 181 archivos, subpath + CSS | OK |
| `report:package` | FAIL `EXPECTED_LOCAL_STAGED_TARBALL` | idéntico | **Preexistente** (precondición de script) |
| Código existente | — | **sin cambios** (0 líneas modificadas fuera de `package.json`) | **Riesgo de regresión nulo** |
| Lockfile | — | idéntico | OK |

**Conclusión diferencial:** TYPO-MOTION **no introduce ninguna regresión funcional**; introduce **una regresión de CI** (workflow nuevo que no replica el `--ignore-scripts` del workflow existente). Los dos fallos de compilación y el test flotante son **preexistentes y reproducibles en `main`**, y por tanto no deben imputarse a la rama, aunque sí bloquean la certificación (ver §8).

**Capacidades documentadas pero no implementadas** (no confundir con defectos): parser/buffer incremental de streaming, `MotionPlan v1` (catálogo, `primitiveId`, `easingId`, `params`, `fallbackId`, hash canónico), compilador DAG con primitivas y curvas, catálogo de 64 variantes / 48 recetas / 10 familias (implementadas 6 familias y 6 presets), gobernanza con perfiles y degradación escalonada, telemetría, GECE completo (D1–D5, commit progresivo, exposure locks), enriquecimiento post-respuesta ("Slow"), reutilización de componentes de workspace, navegación gestual, Studio conectado y persistente, evaluación humana.

---

## 5. Inventario de capacidades realmente implementadas

### 5.1 Implementado y verificado (con evidencia)

| Capacidad | Módulo | Evidencia |
|---|---|---|
| Campo perceptivo puro, construcción/disolución, simetría | `perceptual-core.ts` (13 L) | tests perceptuales 3/3; navegador: simetría confirmada |
| Cascada acotada determinista (`planCascade`) | `temporal-core.ts` (10 L) | counts 0/1/3/12/40/4096 × budgets 0/100/250/600 verdes |
| Compilador de partitura con DAG (`after`), detección de ciclos, conflicto de canal, presupuesto | `score-compiler.ts` (34 L) | `CUE_CYCLE`, `UNKNOWN_DEPENDENCY`, `CHANNEL_CONFLICT`, `SCORE_BUDGET` verdes |
| Plantillas editorial/tree con límites y morfología | `template-engine.ts` (21 L) | 3/12/40/128 slots verdes, `INVALID_TREE_SLOT` verde |
| Cuatro familias extendidas (comparison/table/bars/process) | `extended-templates.ts` (18 L) | 40 slots × 4 familias verdes |
| Presets de efecto con muestreo cerrado y reducción de movimiento | `effects.ts` (16 L) | 6 presets, extremos exactos, aislamiento de fuente verde |
| Registro de plantillas con versión exacta y timelines precompiladas | `template-registry.ts` (24 L) | bind exacto, versión desconocida → estático, duplicados rechazados |
| Bind sin compilación en caliente (precompilado) | `precompiled-plan.ts` (25 L) | multitrack 2 canales × 2 slots = 4 cues verdes |
| Orquestador con generaciones, prioridad, degradación por presupuesto | `orchestrator.ts` (62 L) | fencing, `NON_MONOTONIC`, degradación sin replay verdes |
| Renderizado dual arrival→discovery con handoff no monótono rechazado | `dual-rendering.ts` (37 L) | 3/3 verdes |
| Sesión cinematográfica (admisión, tick, snapshot, settle, remove, dispose) | `session.ts` (52 L) | 4 archivos de test verdes |
| Continuidad interbloque (función pura) | `interblock.ts` (20 L) | 3/3 verdes (sin consumidor en runtime) |
| Reloj de continuidad por respuesta | `continuity-clock.ts` (12 L) | 1/1 verde |
| Adaptador de navegador (RAF, IO, RO, reducción, limpieza) | `browser-adapter.ts` (73 L) | **solo navegador manual**; 0 tests |
| Estudio revisionado con undo/redo acotado y preview | `studio.ts` (22 L) | 3/3 verdes; **no exportado** |
| Publicación de artefacto de estudio (en memoria) | `studio-publication.ts` (9 L) | 1/1 verde; no duradero |
| Previsualización de estudio | `studio-preview.ts` (17 L) | **0 tests**, no exportado, no consumido |
| CSS ornamental opt-in con `prefers-reduced-motion` | `ornamental.css` (12 L) | resuelto por el subpath en consumidor limpio |
| Distribución por subpath con tipos y CSS | `package.json:7-18` | consumidor limpio: exports, tipos, CSS y bundle OK |
| Banco sintético de 6 familias | `laboratory.ts` (16 L) | 3/12/40/128 verdes, no exportado |

### 5.2 Reconciliación de patchsets (Fase F)

Criterio: **I** = implementado y probado, **P** = parcial, **E** = solo especificación, **B** = bloqueado, **X** = experimental admisible tras integrar.

| ID | Qué es | Estado real | Probado | Dependencias / solape | ¿Completar antes de integrar? | ¿Puede quedar experimental? |
|---|---|---|---|---|---|---|
| I00 | Inventario de exports/catálogo/tests | **P** (O0 + esta auditoría; sin mapa de propietarios) | N/A | base de todo | No | Sí |
| I01 | Contratos `MotionPlan` + registry de primitivas | **E** (no existe `MotionPlan`; existe `ConversationPlan`) | No | I00 | Sí, si se promete el contrato | Sí (alpha) |
| I02 | Curvas, interpolación, reloj virtual | **P** (smoothstep fijo + cascada + reloj de continuidad) | Sí | I01 | No | Sí |
| I03 | Compilador DAG y conflictos | **P** (DAG con `after`, ciclos, canal, presupuesto; sin primitivas/easing/hash) | Sí | I02 | No | Sí |
| I04 | Scheduler, cancelación, generaciones | **P** (fencing, prioridad, degradación; sin estados ni recibos ni heap) | Sí | I03 | Parcial (telemetría, P1-5) | Sí |
| I05 | Adaptador navegador y campo perceptivo | **P** (funciona; 0 tests; canales inertes) | **No automatizado** | I04 | **Sí (P1-3, P1-4)** | Sí, con condiciones |
| I06 | Catálogo dual / plantillas | **P** (6 familias, 6 presets; docs prometen 64/48/10) | Parcial | I03 | No | Sí |
| I07 | Calidad, gobernanza, telemetría | **E** (no hay telemetría ni perfiles ni degradación escalonada) | No | I05 | No | Sí |
| I08 | Distribución y artefacto reproducible | **P** (subpath, pack, consumidor OK; CI roto) | Sí | I06, I07 | **Sí (P0-2)** | No |
| A00 | Inventario del padre | **B** (prohibido tocar `agntia` en esta misión) | No | — | No (otra campaña) | Sí |
| A01 | Protocolo/parser | **E** | No | Presenter | No | Sí |
| A02 | Buffer de arrival | **E** | No | A01 | No | Sí |
| A03 | Selección representacional | **E** | No | Presenter | No | Sí |
| A04 | Reconciliación/handoff con Presenter | **P** (handoff interno; blend fijado a 1 en el adaptador) | Parcial | I05 | No | Sí |
| A05 | Consumo del paquete en el padre | **B** (no existe consumidor; verificado técnicamente) | Sí (técnico) | I08, A03, A04 | No | Sí |
| A06 | Laboratorio | **P** (especímenes puros + arnés externo; sin páginas de fixture) | Parcial | I06 | No | Sí |
| A07 | Estados reales | **E** | No | A05 | No | Sí |
| A08 | Rollout | **E** | No | todos | No | Sí |
| ST00 | Inventario del Studio existente | **P** (existe `apps/ui-lab/studio.html`; no inventariado ni conectado) | N/A | — | No | Sí |
| ST01 | Autoría tipada | **P** (`createConversationStudio` no exportado) | Sí | I01 | No | Sí |
| ST02 | Timeline / inspector | **E** | No | I03 | No | Sí |
| ST03 | Preview dual | **P** (`mountStudioPreview` sin exportar, sin usar, sin tests) | No | I04, I05 | No | Sí |
| ST04 | Fixtures / comparador | **E** | No | I06 | No | Sí |
| ST05 | Versionado / export | **P** (publicación en memoria) | Parcial | ST01 | No | Sí |
| ST06 | Gates de Studio | **E** | No | todos | No | Sí |
| G00 | Verificación de baseline | **I** (esta auditoría) | Sí | — | **Sí (evidencia ya producida)** | No |
| G01 | Contratos compartidos GECE | **E** | No | G00 | No | Sí |
| G02 | Corpus de fixtures y adaptador de estrategias | **E** | No | G01 | No | Sí |
| G03 | Línea base D1 (presets) | **E** | No | G02 | No | Sí |
| G04 | D3 commit progresivo / exposición | **E** | No | G02 | No | Sí |
| G05–G07 | D2/D4/D5 (gramática, grafo, recuperación) | **E** | No | G02 | No | Sí |
| G08 | Álgebra de transformación y estado | **E** (solo undo/redo de estudio) | Parcial | G01 | No | Sí |
| G09 | Manifiesto conjunto y binding exacto | **P** (registry + publicación; sin manifiesto GECE) | Sí | G01 | No | Sí |
| G10 | Renderer de laboratorio e instrumentación | **E** (el arnés fue externo) | No | G02 | No | Sí |
| G11 | Extender el Studio existente | **E** | No | G09, ST00 | No | Sí |
| G12 | Navegador, a11y, rendimiento y piloto humano | **P** (rendimiento medido aquí; a11y y humano no) | Parcial | G09, I05 | No | Sí |
| G13 | Consolidación y propuesta al padre | **E** | No | todos | No | Sí |
| T01–T07 | Subdivisiones (compatibilidad de artefacto, paneles, registry de comportamientos, compilador offline, seis especímenes, distribución/caché/bundle, usabilidad del autor) | **E** (T01 y T06 parciales de facto) | Parcial | G09/G11/G02/G12 | No | Sí |
| P01–P06 | Requisitos (admisión/entrega, contrato de plantilla, relojes, enriquecimiento Slow, Studio/precompilación, gates) | **P** en P02/P03/P05; **E** en P01/P04/P06 | Parcial | — | No | Sí |

**Solapamientos detectados (sin duplicación de código, sí de documentación):** I03≈`score-compiler`, I04≈`orchestrator`+`session`, I05≈`dual-rendering`+`browser-adapter`, ST03≈`studio-preview`, G09≈`template-registry`+`studio-publication`. Cinco familias documentales (C07, 26-engineering, E09, P05/P06, 21-integracion) describen los mismos 25–52 candidatos con numeraciones distintas: **211 documentos y 267 KB para 509 líneas de código**. Antes de añadir documentación nueva hay que consolidar, no ampliar.

---

## 6. Hallazgos clasificados

| ID | Sev | Título | ¿Introducido por TYPO-MOTION? | Bloquea merge | Bloquea producción |
|---|---|---|---|---|---|
| P0-1 | P0 | `TS2308` en `src/index.ts:80` rompe typecheck/build/test | **No (preexistente en main)** | Sí (de facto: gate en rojo) | Sí |
| P0-2 | P0 | Workflow nuevo falla en `pnpm install` (sin `--ignore-scripts`) | **Sí** | Sí | Sí |
| P1-1 | P1 | Los comandos declarados del gate no ejecutan ni un test | Derivado de P0-1 | Sí | Sí |
| P1-2 | P1 | Integración nula con el runtime existente y sin reutilización | Sí (decisión de la rama) | No | Sí |
| P1-3 | P1 | Adaptador DOM sin ninguna prueba automatizada | Sí | No | Sí |
| P1-4 | P1 | Canales escritos por el adaptador que el CSS no consume (tracks inertes) | Sí | No | Sí |
| P1-5 | P1 | Degradación no observable + `reducedMotion` mal etiquetado | Sí | No | Sí |
| P1-6 | P1 | Ciclo de vida sin cota (`entries`/`bindings` crecen sin límite) | Sí | No | Sí |
| P2-1 | P2 | `ZodError` crudo en el límite de 128 slots; topes incoherentes | Sí | No | No |
| P2-2 | P2 | Fallback silencioso a estático sin diagnóstico | Sí | No | No |
| P2-3 | P2 | `tsc` emite artefactos con errores; tests contra `dist` pueden validar salida obsoleta | Preexistente | No | No |
| P2-4 | P2 | Caída de frame de 49.9 ms a 768 slots; lecturas de geometría por slot y frame | Sí | No | No |
| P2-5 | P2 | Coste de bundle 106 KB (Zod) y módulos internos publicados sin uso | Sí | No | No |
| P2-6 | P2 | A11y sin defensa en profundidad (sin `aria-hidden`, sin preferencia de app, sin pausa) | Sí | No | Sí (para certificar a11y) |
| P2-7 | P2 | `planInterblockContinuity` sin cablear a sesión/adaptador | Sí | No | No |
| P2-8 | P2 | CSS de conexión exige `pathLength=1` no verificado | Sí | No | No |
| P3-1 | P3 | Mandato duplicado (raíz + P06/07, mismo sha256) | Sí (rama handoff) | No | No |
| P3-2 | P3 | `plan.family` transporta `templateId`; `groupCount` con semántica distinta | Sí | No | No |
| P3-3 | P3 | `Math.max(now, performance.now())` mezcla orígenes de tiempo | Sí | No | No |
| P3-4 | P3 | Sin lint/format en el repositorio | Preexistente | No | No |
| P3-5 | P3 | `report:package` exige tarball preestageado | Preexistente | No | No |

---

## 7. Rutas exactas, líneas y evidencia de cada defecto

**P0-1 — `TS2308` (preexistente).**
`src/index.ts:80` → `export * from './sdk/living-skill.js';` choca con `src/index.ts:55` (`export * from './contracts.js';`). Ambos módulos exportan un tipo llamado `Capability`: `src/contracts.ts:5` (`export type Capability = typeof capabilityNames[number];`) y `src/sdk/living-skill.ts:12` (`export type Capability=z.infer<typeof CapabilitySchema>;`). Salida literal, idéntica en ambas ramas: `src/index.ts(80,1): error TS2308: Module './contracts.js' has already exported a member named 'Capability'. Consider explicitly re-exporting to resolve the ambiguity.` Ninguno de esos archivos está modificado por TYPO-MOTION (`git diff --name-only main...TYPO-MOTION -- src/index.ts src/contracts.ts` vacío).

**P0-2 — instalación del workflow.**
`.github/workflows/typo-motion-verification.yml:18` → `- run: pnpm install --frozen-lockfile`. Con pnpm 11.25.0 (fijado por `packageManager`) y `esbuild@0.28.2` en el lockfile, termina en `exit 1` con `[ERR_PNPM_IGNORED_BUILDS] Ignored build scripts: esbuild@0.28.2`. El workflow preexistente `.github/workflows/verify.yml:16` usa `pnpm install --frozen-lockfile --ignore-scripts` y por eso no falla. Además, el *deps-status check* de pnpm 11 hace que cada `pnpm <script>` reejecute esa instalación y herede el mismo fallo cuando el árbol está "sin aprobar".

**P1-1 — gate no ejecutable.**
`package.json:50` → `"test:conversation": "pnpm build && node --test --test-isolation=none test/conversation-*.test.mjs"`; `package.json:31` → `"test": "tsc -p tsconfig.json && node --test --test-isolation=none"`. Como `tsc` retorna 2, `node --test` nunca arranca: 0 tests ejecutados en `pnpm test` y en `pnpm test:conversation`. Los 46 tests sí pasan cuando se invocan directamente contra `dist` (exit 0, 162.5 ms).

**P1-2 — integración nula.**
`grep -rln "conversation" apps lab src scripts skills knowledge setup` (excluyendo `src/factory/graphics/conversation/`) → **sin resultados**. No hay consumidor, ni página de UI Lab, ni fixture, ni reexportación desde `src/index.ts`, ni import desde `editorial-motion.ts`, `cinematic-sequence.ts`, `aesthetic-runtime.ts`, `behavior-tracks.ts`, `motion-document.ts`, `aesthetic-session.ts`. El módulo no importa nada fuera de su carpeta (verificado con `grep "from '\.\./"`). La reutilización exigida en `O0-inventario-parcial.md` y en `P06/05-workspace-component-reuse-mandate.md` no se materializó: hay conceptos duplicados (campo perceptivo propio frente a `spatial-choreography`, cascada propia frente a la agrupación de `editorial-motion`, reloj propio frente a `aesthetic-session`).

**P1-3 — adaptador sin tests.**
Ninguno de los 21 archivos `test/conversation-*.mjs` importa `browser-adapter` ni `studio-preview` (`grep -l` vacío). No hay `jsdom`, `happy-dom`, Playwright ni Puppeteer en `package.json` ni en el lockfile. El adaptador concentra la lógica de mayor riesgo (RAF, IO, RO, escrituras por propiedad, limpieza) en 73 líneas sin cobertura.

**P1-4 — canales inertes.**
`browser-adapter.ts:7` declara `['ornamental-opacity','translate-y','connection-progress','light-intensity','effect-opacity','effect-lift','effect-scale','effect-light']` y `:23` escribe `--ag-conversation-<property>`. El CSS distribuido solo consume `--ag-conversation-connection-progress` (`ornamental.css:7`) y las cuatro `--ag-conversation-effect-*` (`ornamental.css:3-4,6`). Por tanto `--ag-conversation-translate-y`, `--ag-conversation-light-intensity` y `--ag-conversation-ornamental-opacity` **no producen efecto visual alguno** con la hoja publicada, y las variables de efecto se derivan **solo** cuando el canal es `ornamental-opacity` (`:23`). Consecuencia: una plantilla cuyos `tracks` usen solo `light-intensity` o `translate-y` (permitidos por `template-registry.ts:4`) es visualmente inerte; además los canales de efecto y los canales explícitos de luz/traslación pueden solaparse (la propia rama lo admite en `O3-6-final-handoff.md`).

**P1-5 — degradación invisible y etiqueta falsa.**
`session.ts:38` devuelve `{frames, degradedScenes: result.degradedScenes}`; `browser-adapter.ts:31` guarda `result` y solo usa `result.frames` (nunca `degradedScenes`). El host no puede distinguir escena degradada, estática o reducida; no hay recibo de degradación ni telemetría (I07). En `precompiled-plan.ts:24` el plan devuelve `reducedMotion: bound.kind==='static'`, de modo que un **fallback por versión desconocida** se reporta como "reduced motion" (semántica falsa para el host y para el adaptador, que activa `stable`).

**P1-6 — ciclo de vida sin cota.**
`session.ts:9` mantiene `entries` en un `Map` sin límite ni desalojo; `browser-adapter.ts:19,68` mantiene `bindings` igual. Solo `remove()` explícito libera. Una conversación larga (gate explícito de la rama: "conversaciones largas") acumula escenas y bindings indefinidamente; no hay medición de memoria ni cota declarada.

**P2-1 — topes incoherentes y error crudo.**
`template-engine.ts:6` limita `slots` a 128; `precompiled-plan.ts:6` a 128; `score-compiler.ts:5` a 4096 slots y 1024 cues; `orchestrator.ts:5-6` a 4096 escenas y `maxActive` 64 por defecto; `template-registry.ts:5` a 128. Al exceder 128 slots en una escena el resultado es `Uncaught ZodError` (reproducido en Chromium con 129 slots), no un error de dominio como los que sí existen (`DUPLICATE_SLOT`, `INVALID_TREE_SLOT`, `SCORE_BUDGET`). El límite práctico real (128) es inferior al que sugiere el laboratorio (que se anuncia para 128 slots exactos, justo en el borde).

**P2-2 — fallback silencioso.**
`template-registry.ts:20` devuelve `{kind:'static'}` tanto para versión desconocida (correcto por contrato) como para rol inválido, id inválido, `slots.length > maxSlots` o duplicados (defecto de host). No hay diagnóstico ni recibo: un error de integración se degrada a estático sin avisar.

**P2-3 — emisión con errores.**
`tsconfig.json` no fija `noEmitOnError`; `tsc -p` emite `dist` (89 `.js` + 89 `.d.ts`) pese a retornar 2. Los tests importan `../dist/...` y `@agntia/motion/conversation`, por lo que pueden pasar validando artefactos obsoletos o parciales.

**P2-4 — rendimiento medido.**
`browser-adapter.ts:24` recalcula `getBoundingClientRect()` de **todos** los slots de una escena en cada frame sucio (`geometry(b.slots)`), y `:37` lo hace para cada escena cercana. A 768 slots se midió una caída de frame de **49.9 ms** y 3.9 ms de `dispose`; p95 estable en 16.7 ms y 0 long tasks. No hay caché de anclas ni invalidación por `geometryRevision`, aunque la documentación lo exige (`O1-10b`, `O3-2`).

**P2-5 — distribución.**
Tarball: 181 archivos, 112 489 B, `dist/` 178 archivos. Bundle de consumidor: 106.35 KB (31.53 KB gzip) + 0.54 KB CSS, dominado por Zod (validación de formas internas). Se publican en `dist` módulos que no son alcanzables por el barrel (`studio.ts`, `studio-preview.ts`, `plan.ts`, `precompiled-plan.ts`, `laboratory.ts`), sin daño funcional (la `exports` bloquea el deep import) pero con peso muerto.

**P2-6 — accesibilidad.**
El adaptador no marca `aria-hidden`, no comprueba que los destinos sean decorativos y no ofrece preferencia de aplicación ni pausa (solo `matchMedia` del sistema en `browser-adapter.ts:13`). En el arnés, aplicar la clase ornamental a nodos con texto llevó la opacidad a `0.25` (valor escrito por el adaptador), sin que el módulo lo impidiera: la hoja advierte "never semantic content" pero no hay defensa en profundidad. Con `reduce`, el CSS fuerza `opacity:1; transform:none` (`ornamental.css:8-12`) y el contenido permanece visible: correcto.

**P2-7 / P2-8 — cableado y contrato CSS.**
`interblock.ts` no es importado por `session.ts`, `browser-adapter.ts` ni `orchestrator.ts`: la continuidad interbloque es una función pura sin consumidor. `ornamental.css:7` usa `stroke-dasharray: 1` con `calc(1 - progress)`, que solo tiene sentido con `pathLength="1"` en el SVG (documentado fuera del código, no verificado).

**P3-1…P3-5.** Mandato duplicado (`sha256 b05015d4…`), `family`/`groupCount` con semántica inconsistente (`precompiled-plan.ts:24` frente a `template-engine.ts:20`), mezcla de relojes (`browser-adapter.ts:31`), ausencia total de lint, y `report:package` con precondición de tarball preestageado.

---

## 8. Causa raíz probable

1. **P0-1:** colisión de nombres en un *barrel* de tipo "exportar todo". `src/index.ts` reexporta dos módulos que declaran `Capability` con significados distintos (capacidad de protocolo frente a capacidad de skill). TypeScript no puede resolver el nombre en un `export *`. Es un defecto de mantenimiento acumulado en `main`, no de la rama; probablemente pasó desapercibido porque la compilación se ejecuta con `tsc` que emite igual y nadie leyó el exit code. **Causa raíz: `export *` sin auditoría de colisiones + ausencia de gate verde en CI.**
2. **P0-2:** el workflow nuevo se escribió sin replicar la invocación de instalación del workflow existente; pnpm 11 convirtió los scripts de build ignorados en error duro y rompió la instrucción "tal cual". **Causa raíz: duplicación de configuración de CI en lugar de reutilización, y deriva de comportamiento de pnpm 11.**
3. **P1-1:** los scripts encadenan `tsc && node --test`: cualquier error de compilación suprime silenciosamente la suite. **Causa raíz: acoplamiento build→test sin separación de gates.**
4. **P1-2:** la rama se construyó como "núcleo nuevo aislado" (decisión explícita en `O0`), pero nunca se dio el segundo paso (adaptadores a capacidades existentes) que la propia documentación marcaba como siguiente. **Causa raíz: prioridad documental sobre integración; 211 commits de documentación frente a 42 de código.**
5. **P1-3/P1-4/P1-5:** el adaptador se diseñó contra contratos de propiedad (`--ag-conversation-*`) sin una prueba de contrato entre lo que escribe y lo que consume el CSS, y sin un punto único de arbitraje de canales. **Causa raíz: ausencia de fixture de navegador y de test de contrato CSS↔DOM.**
6. **P1-6/P2-4:** el modelo de propiedad es "host admite y host libera", sin cota de sesión. **Causa raíz: no se implementó el gobernador de calidad/telemetría (I07) que debía acotar colas y memoria.**
7. **P2-1/P2-2:** cada capa fijó sus propios límites Zod de forma independiente, y el registro prefirió *fail-open* a diagnóstico. **Causa raíz: contratos por módulo sin contrato de error compartido.**
8. **P2-3:** `tsc` por defecto emite con errores y nadie separó "compilar para test" de "artefacto publicable". **Causa raíz: usar `dist` como interfaz entre build y tests sin verificación de frescura.**

---

## 9. Propuesta de corrección (sin aplicar)

| ID | Corrección propuesta | Archivos | Riesgo |
|---|---|---|---|
| R00 | Resolver la ambigüedad de `Capability`: reemplazar `export * from './sdk/living-skill.js'` por la lista explícita de símbolos (o renombrar el tipo de living-skill a `LivingSkillCapability`). Aplicable en `main` primero para no bloquear todo. | `src/index.ts:80` | Muy bajo (un tipo) |
| R01 | Alinear el workflow: `pnpm install --frozen-lockfile --ignore-scripts` (o `pnpm.onlyBuiltDependencies: ["esbuild"]` + `pnpm-workspace.yaml` versionado + `approve-builds` no interactivo). Reusar el workflow existente con matriz de ramas en lugar de duplicarlo. | `.github/workflows/typo-motion-verification.yml:18`, `package.json` | Bajo |
| R02 | Separar gates: `"typecheck": "tsc --noEmit"`, `"build": "tsc -p tsconfig.json --noEmitOnError"`, `"test": "node --test --test-isolation=none"` (los tests contra `dist` requieren un `pretest` que verifique frescura o que importen `src` compilado en un solo paso). | `package.json`, `tsconfig.json` | Medio (cambia semántica de scripts) |
| R03 | Arbitraje único de canales: el adaptador debe escribir **solo** variables consumidas (`--ag-conversation-connection-progress` y `--ag-conversation-effect-*`), mapear `translate-y`/`light-intensity` a las variables de efecto cuando no haya canal explícito, y rechazar (o registrar) colisiones entre canal explícito y efecto derivado. Añadir test de contrato que parsee `ornamental.css` y verifique que toda variable escrita aparece consumida. | `browser-adapter.ts:7,23`, `ornamental.css`, nuevo test | Medio |
| R04 | Observabilidad: exponer `degradedScenes` en el retorno del adaptador (callback `onReceipt` o `stats()`), añadir contador de escenas degradadas/estáticas y separar `fallbackReason` de `reducedMotion` en el plan. | `session.ts`, `browser-adapter.ts`, `precompiled-plan.ts`, `plan.ts` | Bajo |
| R05 | Cota de ciclo de vida: `maxScenes` en la sesión y en el adaptador con desalojo LRU por escena fuera de viewport más antigua; test de 200 escenas con aserción de memoria estable. | `session.ts:9`, `browser-adapter.ts:19` | Medio |
| R06 | Infraestructura DOM de test (jsdom o `happy-dom` como devDependency, o fixture Playwright opcional) y tests del adaptador: escritura solo en propiedades declaradas, sin escrituras redundantes, `dispose` libera listeners/observers, `ELEMENT_ALREADY_BOUND`, `OUTSIDE_ROOT`, `DUPLICATE_ELEMENT`, `ADAPTER_DISPOSED`, `prefers-reduced-motion` alternable. | `package.json` (devDeps), `test/conversation-browser-adapter.test.mjs` | Bajo |
| R07 | Taxonomía de error y topes: `TOO_MANY_SLOTS`/`SCENE_TOO_LARGE` de dominio antes de Zod; unificar constantes de capacidad en un módulo `limits.ts` y documentarlas. | `template-engine.ts:6`, `precompiled-plan.ts:6`, `score-compiler.ts:5`, `template-registry.ts:5`, nuevo `limits.ts` | Bajo |
| R08 | Caché de geometría: `geometryRevision` por escena, invalidación en `resize`/mutación, y lectura por lote con un único `getBoundingClientRect` por slot cuando cambia la revisión. Re-medir 768 y 1024 slots. | `browser-adapter.ts:24,37` | Medio |
| R09 | Distribución: `sideEffects: ["**/*.css"]`, entrada separada para presets (sin Zod en el camino caliente) o `zod/mini`, y excluir del tarball los módulos no alcanzables (`studio-preview`, `laboratory`, `plan`) moviéndolos a un subpath `./studio` no publicado o a `src` no compilada. | `package.json`, `tsconfig.json` | Medio |
| R10 | Cablear continuidad: `planInterblockContinuity` consumido por `session.admit` (delay/motivo) o retirado del barrel hasta tener consumidor. | `interblock.ts`, `session.ts` | Bajo |
| R11 | Documentar/forzar `pathLength="1"` (comprobación en el adaptador o utilidad CSS) y añadir `aria-hidden` opcional gestionado por el adaptador en nodos declarados decorativos. | `ornamental.css:7`, `browser-adapter.ts` | Bajo |

Ninguna de estas correcciones se ha aplicado. No se ha modificado ningún archivo versionado, ni el lockfile, ni el repositorio padre.

---

## 10. Patchsets de remediación ordenados por dependencias

Orden estricto (cada uno asume el anterior). "MT" = macroturno estimado.

| PS | Contenido | Depende de | Gate de aceptación | MT |
|---|---|---|---|---|
| **R00** | `TS2308` resuelto (en `main` o en rama, decisión del responsable) | — | `pnpm typecheck` exit 0 en ambas ramas | 0.3 |
| **R01** | Instalación CI reproducible | R00 | `pnpm install --frozen-lockfile` exit 0 en runner limpio; workflow verde | 0.3 |
| **R02** | Separación build/test y `noEmitOnError` | R00, R01 | `pnpm test` ejecuta 170 tests; `pnpm build` falla si hay errores; artefacto freso | 0.5 |
| **R03** | Arbitraje y contrato de canales | R02 | test de contrato CSS↔DOM verde; plantilla con solo `light-intensity` produce efecto | 0.6 |
| **R04** | Recibos de degradación y separación `reducedMotion`/`fallbackReason` | R02 | test: fallback por versión desconocida no marca `reducedMotion`; `degradedScenes` observable | 0.4 |
| **R05** | Cota de ciclo de vida | R04 | test de 200 escenas: `entries`/`bindings` acotados y `dispose` total | 0.6 |
| **R06** | Infraestructura DOM + tests del adaptador | R02, R03 | ≥12 tests del adaptador; cobertura de los 6 errores y de reduced motion | 1.0 |
| **R07** | Taxonomía de error y topes unificados | R02 | `TOO_MANY_SLOTS` en lugar de `ZodError`; constantes únicas | 0.4 |
| **R08** | Caché de geometría y re-medición | R06 | 768 y 1024 slots sin frame >33 ms; p95 ≤16.8 | 0.8 |
| **R09** | Distribución y coste de bundle | R02, R06 | bundle ≤60 KB gzip o justificación medida; tarball sin módulos muertos | 0.7 |
| **R10** | Cableado de continuidad interbloque | R04 | `planInterblockContinuity` consumido por `admit` o retirado del barrel | 0.3 |
| **R11** | A11y defensiva y `pathLength` | R03 | `aria-hidden` gestionado; `pathLength` verificado; checklist WCAG 2.2 por punto | 0.5 |
| **R12** | Consolidación documental | R00–R11 | un solo índice de patchsets; eliminar duplicados; ledger de evidencias | 0.5 |
| **R13** | Integración real (adaptadores a motores existentes + página de UI Lab) | R11 | `grep` de consumidores no vacío; página de fixture; decisión de reutilización documentada | 1.5 |

Total ≈ **8.4 macroturnos** de ingeniería (más revisión humana). R00–R02 son prerrequisito absoluto de cualquier evidencia futura.

---

## 11. Estimación de macroturnos necesarios

- **Certificar la infraestructura experimental para `main`:** 3 macroturnos (R00, R01, R02 + R03/R04 mínimos).
- **Certificar el módulo como alpha utilizable por un host:** +4 macroturnos (R05–R08, R11).
- **Certificar producción:** no estimable con la evidencia actual; requiere además integración real (R13), telemetría (I07), a11y auditada con lector de pantalla, evaluación humana y gates de rendimiento en dispositivos de referencia.
- **Consolidación documental:** 1 macroturno (R12).

---

## 12. Veredicto de integración

| Área | Veredicto | Fundamento |
|---|---|---|
| **Compilación** | `NO_GO` (P0-1 preexistente) / `GO_CONDITIONAL` del módulo aislado | `tsc --noEmit` global exit 2 en ambas ramas; el módulo de conversación compila limpio aislado (exit 0) |
| **Regresión respecto a main** | `GO` | 124 tests preexistentes con resultado idéntico; 0 líneas de código existente modificadas; lockfile idéntico |
| **Motor determinista** | `GO_CONDITIONAL` | 46/46 tests verdes; determinismo, ciclos, conflictos, presupuesto y generaciones probados; faltan primitivas/curvas/hash (`MotionPlan` no existe) |
| **Renderizado en navegador** | `NOT_CERTIFIED` | Funciona en Chromium real (24–768 slots) pero **sin un solo test automatizado**, con canales inertes y handoff fijado a 1 |
| **Rendimiento** | `NOT_CERTIFIED` | p95 16.7 ms y 0 long tasks hasta 768 slots (evidencia propia), pero una caída de 49.9 ms, sin memoria medida, sin dispositivos de referencia y con objetivos documentados como hipótesis |
| **Accesibilidad** | `NOT_CERTIFIED` | Reducción de movimiento correcta en 3 capas y contenido siempre presente; sin `aria-hidden`, sin preferencia de app, sin pausa, sin auditoría WCAG ni lector de pantalla |
| **Distribución del paquete** | `GO_CONDITIONAL` | Subpath, tipos, CSS y bundle verificados en consumidor limpio; CI roto (P0-2) y bundle 106 KB dominado por Zod |
| **Integración futura con agente** | `NO_GO` | Cero consumidores, cero reutilización de motores existentes, contratos `MotionPlan`/`RepresentationPlan` inexistentes |
| **Preparación para merge** | `GO_CONDITIONAL` | Merge sin conflictos (main contenido), aditivo y sin regresiones; **condicionado** a R00+R01 (CI verde) y a que R03/R04/R05 se acepten como deuda explícita o se corrijan antes |
| **Capacidades certificadas para producción** | `NO_GO` (ninguna) | Ninguna capacidad alcanza estado `certified` según `20-evaluacion/10-protocolo-certificacion.md` |
| **Infraestructura experimental integrable** | `GO` (aislada, marcada alpha) | Subpath `@agntia/motion/conversation`, paquete `private`, sin autoridad semántica ni efectos externos, fallback estático, sin cambios en la API raíz |

**Distinción exigida por el mandato:** es **integrable** la *infraestructura experimental* (núcleo determinista + adaptador + subpath + CSS opt-in), porque es aditiva, verificable y no toca la autoridad de Presenter/Kernel/Runtime. **No es certificable** ninguna capacidad como producción: ni el renderizado dual, ni el scheduler, ni la precompilación, ni la accesibilidad, ni la distribución de producción.

No se ha ejecutado ningún merge.

---

## 13. Handoff para el agente implementador

1. **Primero, desbloquear la evidencia (R00, R01, R02).** Sin `pnpm typecheck` y `pnpm install` verdes no hay certificación posible. Arreglar `src/index.ts:80` con reexportación explícita y alinear la instalación del workflow. Reejecutar los cinco comandos del gate y adjuntar exit codes.
2. **No reescribir la arquitectura.** El núcleo (`perceptual-core`, `temporal-core`, `score-compiler`, `orchestrator`, `dual-rendering`, `session`) es correcto, determinista y está probado: **conservarlo**. Los defectos son de contrato, observabilidad, cobertura y cableado, no de diseño.
3. **Cerrar el contrato CSS↔DOM (R03)** antes de añadir capacidades nuevas: es el defecto funcional más visible para un host real.
4. **Añadir la infraestructura DOM mínima y los tests del adaptador (R06)**: es el mayor riesgo sin cobertura.
5. **Acotar el ciclo de vida (R05)** antes de cualquier prueba de conversación larga.
6. **Reutilizar, no duplicar (R13):** el inventario de `O0-inventario-parcial.md` identificó `editorial-motion.ts`, `cinematic-sequence.ts`, `aesthetic-runtime.ts`, `behavior-tracks.ts`, `motion-document.ts` y `aesthetic-session.ts` como base. La rama no los usa. Cualquier nueva capacidad debe pasar por ahí o justificar por escrito la divergencia.
7. **No ampliar la documentación** hasta consolidar (R12): 211 documentos para 509 líneas es una deuda de verificación, no un activo.
8. **Preservar la apertura creativa.** Nada de lo auditado limita la dirección artística: los 6 presets, 6 familias, el campo perceptivo y el motor de partituras son un sustrato válido para 64 variantes, 48 recetas y orquestación gestual futura. La certificación se limita a la ingeniería que las sostiene (propiedad única, determinismo, fallback, no pérdida de contenido, no trabajo fuera de pantalla, cancelación, versiones exactas).
9. **Evidencia obligatoria por patchset:** SHA base, archivos exactos, comando, exit code, duración, tests PASS/FAIL/SKIP/NOT_RUN, rollback. Sin eso, el estado es `designed` o `implemented`, nunca `tested` ni `certified`.

---

## 14. Comprobación final de integridad

- `git status --porcelain` en `audit/repo` (TYPO-MOTION) y `audit/wt-main` (main detached): **vacío** en la comprobación final.
- `git diff --name-only main...TYPO-MOTION` = exactamente los 254 archivos añadidos + `package.json`; sin cambios fuera de eso.
- `pnpm-lock.yaml`: sin cambios respecto a `main`.
- Commits creados por el auditor: **ninguno**. Pushes, merges, rebases, tags: **ninguno**. Despliegues: **ninguno**.
- Artefactos generados fuera del control de versiones: `node_modules/` (×2), `dist/`, `apps/ui-lab/dist`, `pnpm-workspace.yaml` sin seguimiento (creado por pnpm, eliminado), `/tmp/pack-typo/`, `/tmp/consumer/`, `/tmp/agntia-motion-0.0.1-alpha.0.tgz`.
- Acceso a secretos o credenciales de producción: **ninguno**. Repositorio padre `agntia`: **no accedido**.
- Repositorio: público; ningún dato de cliente incorporado al informe.
- Estado de los servicios locales usados solo para la prueba de navegador: servidor estático en `:3000` sobre `/tmp/consumer/dist-harness` (fuera del repositorio), detenible sin efecto sobre el proyecto.

**Firma de la auditoría:** informe único consolidado, 14 secciones, sin modificaciones al repositorio auditado.
