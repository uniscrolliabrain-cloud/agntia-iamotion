# sdk

Estado: implementado y probado en local; instalación en agente y producción no autorizadas.

Superficie server-only `@agntia/motion` `0.0.1-alpha.1`. `createIAMotionCapabilityPackage(host)` devuelve el manifiesto C8 y un ejecutor por capacidad. `buildMotionPackageManifest()` genera el manifiesto sin host. `buildMotionKnowledge(version, host?)` genera la living skill desde `capabilityRegistry` (22 registros: 21 operaciones C8 y `aesthetic.session`, ciclo de vida del SDK que no es operación C8).

## Operaciones C8 (21)

| ID | Efecto | Puerto del host |
| --- | --- | --- |
| `motion.status` | lectura local; estado estático y puertos ligados | ninguno |
| `motion.assets.read` | lectura de metadatos aprobados; sin binario | `assets` |
| `motion.behavior.compile` | compila comportamiento; no renderiza ni persiste | `resolveAsset`, `current` |
| `aesthetic.scene`, `aesthetic.sample` | compila o muestra escena estética | `resolveVisual`, `currentVisual` |
| `cinematic.sequence`, `cinematic.frame` | compila o muestra secuencia cinematográfica | `resolveVisual`, `currentVisual` |
| `spatial.compile`, `spatial.sample`, `spatial.gradient` | coreografía espacial y gradiente vivo | `resolveVisual`, `currentVisual` |
| `optical.resolve`, `optical.css` | pose óptica y CSS con contraste | `resolveVisual`, `currentVisual` |
| `composition.bind`, `composition.sample` | enlaza comportamiento a composición y muestrea | `resolveVisual`, `currentVisual`, `resolveAsset`, `current` |
| `motion.spec.propose` | borrador MotionSpec v1 validado; solo propuesta | `proposal` |
| `motion.preview.request` | muestra 1–64 fotogramas o tiempos de un recurso autorizado; `format: "png"` añade una imagen PNG determinista por muestra; campo opcional `effects` aplica una cadena de efectos de raster (solo con `png`) | `resolveVisual`, `currentVisual` (y `resolveAsset`, `current` para composición) |
| `motion.render.request` | valida spec de exportación y encola en el renderer del host; campo opcional `effects` con `format: "png"`; devuelve `accepted` y `externalRef` | `render` |
| `motion.jobs.read` | lectura de un trabajo de render | `jobs` |
| `motion.templates.list` | devuelve el catálogo versionado de plantillas legible por máquina, con recibo de lectura | `templates` |
| `motion.templates.preview` | valida una intención contra una plantilla concedida y muestra 1–64 instantes; con `format: "png"` devuelve imagen PNG determinista con los efectos resueltos | `templates` |
| `motion.templates.render` | valida la intención, compila la escena real compuesta y encola un trabajo PNG o SVG con efectos; vídeo (`mp4`, `webm`, `webp`) se rechaza con error claro | `templates`, `render`, `jobs` (lectura) |

`motion.preview.request` acepta `capabilityId` entre `aesthetic.sample`, `cinematic.frame`, `spatial.sample`, `spatial.gradient` y `composition.sample`. Los recursos con tiempo exigen `{timeMs}` y los de fotograma exigen `{frame}`. Con `format: "png"` (máximo 4 muestras, `width`/`height` entre 16 y 1024, presupuesto total de 262 144 píxeles) cada muestra incluye `image: {mime, width, height, bytes, sha256, base64}`.

## Plantillas para crear hablando

- Catálogo: `src/factory/templates/catalog.ts`, versión `1`. 15 plantillas: `logo-vivo`, `intro-reel`, `nombre-neon`, `texto-cristal`, `icono-respira`, `transicion`, `portada`, `objeto-salto-estela`, `fondo-ambiental`, `flujo-particulas`, `campo-atraccion`, `cita-editorial`, `tercio-inferior`, `kpi`, `proceso`.
- Cada plantilla declara id, nombre, descripción en lenguaje natural, frases de ejemplo, parámetros editables con límites, valores por defecto, paleta, efectos por defecto y permitidos, y las operaciones que usa.
- Contrato de intención: `src/factory/templates/intent.ts`. Entrada ya interpretada por un LLM externo: `templateId`, `text`, `colors`, `speed` (0.25–3), `intensity` (0–1), `format` (`png`, `svg`, `mp4`, `webm`, `webp`), `durationMs` opcional, `params` opcionales y `effects` opcionales (1–4 pasos). Los límites salen de la plantilla elegida. Un valor fuera de rango devuelve un código `IAMOTION_INTENT_…` con campo, valor esperado y pista; nunca un resultado silencioso.
- Motor de escena: `src/factory/templates/scene.ts` (determinista, sin red). Render: `src/factory/templates/render.ts` (PNG con efectos y SVG saneado; fuente bitmap propia, sin fuentes externas).

## Puertos del host (`MotionPackageHost`)

- `resolveAsset`, `current`: asset de comportamiento autorizado (identidad, revisión, partes, propiedades y duración máxima).
- `resolveVisual`, `currentVisual`: recurso visual versionado con `capabilityId`, especificación, política, texto bloqueado, features y `reducedMotion`. El host impone `reducedMotion`; el cliente no puede anularlo.
- `assets` (opcional): autoridad y lector de manifiesto verificado por hash para `motion.assets.read`.
- `proposal` (opcional): resuelve el contexto de brief con índice léxico de ámbito autorizado, acceso y proveedor opcional. Sin puerto: `IAMOTION_PROPOSAL_PORT_UNAVAILABLE`. Sin proveedor configurado: `IAMOTION_PROPOSAL_NOT_CONFIGURED`.
- `render` (opcional): `inspect` devuelve capacidades del renderer y revisión vigente; `dispatch` encola y devuelve `jobId`, con cadena de efectos opcional. Para plantillas, `inspectTemplate` y `dispatchTemplate` en la misma cola. Sin puerto: `IAMOTION_RENDER_PORT_UNAVAILABLE`.
- `jobs` (opcional): lee el registro estricto del trabajo. Sin puerto: `IAMOTION_JOB_PORT_UNAVAILABLE`.
- `templates` (opcional): `authorize(ctx, capabilityId, templateId, revision)` decide permisos por tenant, actor, capacidad, plantilla y revisión. Sin puerto: `IAMOTION_TEMPLATE_PORT_UNAVAILABLE`; sin concesión: `IAMOTION_TEMPLATE_DENIED`; revocación entre comprobaciones: `IAMOTION_TEMPLATE_REVOKED`.

`createGrantedMotionHost(config, ports?)` construye un `MotionPackageHost` desde configuración de despliegue (objeto o JSON) con concesiones explícitas por tenant, actor, capacidad, recurso y revisión, más concesiones de plantilla `{tenantId, actorId, capabilityId, templateId, revision}` (`motion.templates.list` usa `templateId: "*"` y la revisión del catálogo, `1`). Una concesión ausente deniega; las duplicadas fallan con `IAMOTION_GRANT_DUPLICATE`. Los puertos opcionales se pasan sin cambios.

Toda operación valida principal (`tenantId`, `actorId`, `idempotencyKey`), cancelación y revisión vigente antes y después. `confirmed` significa resultado computado, no render ni persistencia. `motion.render.request` y `motion.templates.render` declaran efecto de escritura (`render-job-queue`) y exigen clave de claim en el runner del padre. Las tres operaciones de plantilla devuelven `receipt` con huellas de entrada, salida y clave, y el efecto declarado.

## Backend local incluido

- `createLocalMotionJobQueue(options)` (`src/factory/jobs/local-queue.ts`): cola local determinista con `inspect`, `dispatch`, `read`, `drain`, `cancel`, `inspectTemplate` y `dispatchTemplate`. Implementa los puertos `render` y `jobs`. Renderiza la tarjeta de exportación (comportamiento anterior) y la escena real compuesta de las plantillas en PNG (con efectos) o SVG saneado; persiste en `storeDir` de forma atómica si se indica.
- `createLocalMotionProposalPort({ index, access })` (`src/sdk/local-ports.ts`): borrador determinista de `MotionSpec` desde el brief con ámbito autorizado, sin modelo ni red. Acepta un proveedor del host.
- `createLocalMotionHost(config, options)` (`src/sdk/local-host.ts`): une `createGrantedMotionHost` con la cola local y, si se pasa, propuesta y assets. Devuelve `{ host, queue }`; el proceso anfitrión llama a `queue.drain()`.
- `createLocalMotionApi({ host, identify })` (`src/integration/local-motion-api.ts`): app Hono local con `GET /v1/motion/manifest` y `POST /v1/motion/:capability` (cabecera `x-idempotency-key` obligatoria, cuerpo JSON de 64 KiB como máximo). Es una consola interna de diagnóstico, no un producto. Los errores `IAMOTION_…` pueden llevar detalle tras `:` y la API lo devuelve en `detail`.
- `applyEffectChain(image, chain)` (`src/factory/graphics/effect-chain.ts`): 9 efectos de postproducción (FX-182, 183, 184, 185, 189, 192, 194, 195, 200) sobre búfer RGBA. Están conectados a la previsualización y al render: en plantillas por cadena resuelta (intención o valores por defecto) y en las operaciones existentes por el campo opcional `effects` (solo `png`). Los otros 191 efectos del catálogo siguen solo como diseño.

Límites: el renderer local no produce vídeo (`mp4`, `webm`), `glb` ni `webp`; no abre navegador ni usa FFmpeg. Falla cerrado con `EXPORT_FORMAT_UNSUPPORTED` / `IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED`. El SVG de plantilla es vectorial y no aplica efectos de raster: si la intención pide efectos explícitos con `svg` se rechaza (`IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG`); si los efectos vienen por defecto de la plantilla, la respuesta lo declara con `effectsSkipped: true` y `effects: []`.

## Pruebas locales

- `tests/dogfooding-c8.test.mjs`: paridad manifiesto/ejecutores, autorización, revocación, movimiento reducido y cancelación.
- `tests/contracts/workflow-capabilities.test.mjs`: estado, propuesta, previsualización, render, trabajos, host con concesiones y paridad con la living skill.
- `tests/contracts/local-backend.test.mjs`: PNG, cola con persistencia, cancelación, presupuestos, preview PNG y propuesta determinista.
- `tests/contracts/effect-chain.test.mjs`: los 9 efectos, composición, determinismo y validación estricta.
- `tests/contracts/templates.test.mjs`: catálogo de plantillas, contrato de intención y sus errores, determinismo de escenas, PNG/SVG de las 15 plantillas, efectos y gobierno con recibos.
- `tests/integration/template-render.test.mjs`: cola con escena real compuesta, SVG, idempotencia, persistencia, cancelación, rechazo claro de vídeo, efectos en operaciones existentes y API local.
- `tests/integration/local-motion-api.test.mjs`: manifiesto, operaciones y códigos HTTP de la API local.
- `scripts/consume-parent.mjs`: consumidor aislado que ejerce las 21 operaciones con host sintético.
