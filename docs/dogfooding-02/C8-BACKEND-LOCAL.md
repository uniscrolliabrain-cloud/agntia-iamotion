# IAMotion C8 — backend local, efectos y API (2026-12-30)

> Actualización 2026-12-30 (misma fecha): los 9 efectos ya están conectados a previsualización y render, la cola local renderiza la escena real compuesta de las plantillas y el manifiesto tiene 21 operaciones. El texto siguiente conserva la evidencia de la primera tanda; el estado vigente está en `C8-PLANTILLAS.md`.

Fase 1. Sin proveedores, sin Pages, sin instalación en `agente` y sin producción. Rama `campaign/dogfooding-02/c8-capacidades`.

## Qué se añadió

1. **Render local determinista** (`src/factory/renderers/web/png.ts`, `raster.ts`): codificador PNG sin dependencias y rasterizador 2D acotado. `renderExportCard` produce tarjetas PNG o SVG saneado para una `ExportSpec` validada. No abre navegador, no usa FFmpeg y no hace red.
2. **Cola de trabajos local** (`src/factory/jobs/local-queue.ts`): `createLocalMotionJobQueue` implementa los puertos `render` y `jobs` con estados `queued`, `running`, `succeeded`, `failed`, `cancelled`. `dispatch` es idempotente por `(tenantId, actorId, idempotencyKey)`; `drain()` renderiza en orden; `cancel()` cancela trabajos en cola. Persistencia atómica opcional en `storeDir` (`jobs/<id>.json`, `artifacts/<id>.<ext>`). Registro público estricto: `jobId`, `status`, `progress`, `error`, `artifacts`.
3. **Previsualización con imagen** (`motion.preview.request`): campo opcional `format: "png"` con `width`/`height` (16–1024). Cada muestra añade `image: {mime, width, height, bytes, sha256, base64}`. Límite: máximo 4 muestras y 262 144 píxeles en total. `format: "json"` sigue siendo el valor por defecto y conserva el contrato anterior.
4. **Propuesta local determinista** (`src/sdk/local-ports.ts`): `createDeterministicMotionProvider` construye un `MotionSpec` v1 desde la consulta y el brief con ámbito autorizado (comportamiento, formato, duración y assets aprobados). `createLocalMotionProposalPort` lo expone como puerto `proposal`. Sin modelo ni red.
5. **Host local** (`src/sdk/local-host.ts`): `createLocalMotionHost(config, options)` combina `createGrantedMotionHost` con la cola local y, opcionalmente, propuesta y assets. Devuelve `{ host, queue }`.
6. **API local Hono** (`src/integration/local-motion-api.ts`): `createLocalMotionApi({ host, identify })` expone `GET /v1/motion/manifest` y `POST /v1/motion/:capability`. Identidad del host, cabecera `x-idempotency-key`, cuerpo JSON de hasta 64 KiB y errores mapeados a 400/403/404/409/413/422/500/503. `accepted` responde 202.
7. **Efectos de postproducción ejecutables** (`src/factory/graphics/effect-chain.ts`): subconjunto de 9 efectos del catálogo de 200, con parámetros tipados y deterministas sobre búfer RGBA:
   FX-182 RGB Chromatic Split, FX-183 Cinematic Film Grain, FX-184 Halftone Morphing, FX-185 Pixel Sorting, FX-189 CRT Scanlines, FX-192 Posterization, FX-194 Duotone Gradient, FX-195 Solarization, FX-200 Thermal Vision.
   Cadena de 1 a 16 pasos, `enabled`, `intensidad 0–1`, parámetros estrictos. Los otros 191 efectos siguen siendo solo catálogo de diseño.
8. **CI** (`.github/workflows/c8-capacidades.yml`): en `push` a la rama, `main`, `pull_request` y manual: instala con lockfile, typecheck, build, living skill, suite, `pack:parent` y verificación de hashes del artefacto C8.
9. `scripts/pack-parent.mjs` ahora espera las 18 operaciones del manifiesto; `package.json` ejecuta la suite con rutas explícitas (`tests/*.test.mjs`, `tests/contracts/*.test.mjs`, `tests/integration/*.test.mjs`).

## Evidencia ejecutada en local

- `npx tsc -p tsconfig.json`: exit 0.
- `node --test --test-isolation=none tests/*.test.mjs tests/contracts/*.test.mjs tests/integration/*.test.mjs`: 151 pruebas, 151 pasan, 0 fallan.
- `node scripts/build-living-skill.mjs`: 19 capacidades generadas.
- Consumidor aislado con `dist` real y host sintético (`scripts/consume-parent.mjs`): 18 operaciones, `manifestDigest` `8a747c036c7de7fdfbb752620ad84c874aadc521e5e42b1ef34fbdf340c6ddd1`, 13 fotogramas cinematográficos, mismas salidas en dos llamadas.
- `pnpm pack:parent` en worktree limpio y aislado (commit `5b92d31`, pnpm 11.25.0): exit 0. El consumidor del tarball confirmó 18 operaciones; `artifactDigest` `d9813f772ceeb658811afe7f9e5c1983c605d64f8b86232569b7c614ee6b7bcc` y `manifestDigest` `8a747c036c7de7fdfbb752620ad84c874aadc521e5e42b1ef34fbdf340c6ddd1`. El tarball no se copió a `agente` ni se instaló en el padre.

No ejecutado: CI remota de GitHub, integración real en el padre y render de vídeo.

## Límites conocidos

- El renderer local solo acepta `png` y `svg`; `webp`, `glb`, `webm` y `mp4` se rechazan con `IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED`.
- La tarjeta de render local representa la `ExportSpec` (fondo, rejilla y barras deterministas); no compone una escena visual autorizada. La composición visual real está en `motion.preview.request`.
- La cola es de un proceso y un solo hilo lógico; no hay workers distribuidos ni bloqueo entre procesos sobre el mismo `storeDir`.
- `createLocalMotionApi` no sirve los binarios de artefacto ni autentica por sí misma: delega identidad en `identify` y persiste artefactos solo si el host lo indica.
- Los 9 efectos no están conectados aún a `motion.render.request` ni a la previsualización; se usan como biblioteca pura.
- No se implementó fase 2.

## Rollback

Revertir el commit de esta tanda en la rama `campaign/dogfooding-02/c8-capacidades`. No hay cambios de dependencias ni de lockfile. Los archivos nuevos se eliminan completos; los cambios en `capability-package.ts`, `capability-registry.ts`, `output.ts`, `index.ts`, `scripts/pack-parent.mjs`, `package.json` y READMEs se revierten con el mismo commit. El tarball anterior del padre sigue válido mientras no se revendorice.
