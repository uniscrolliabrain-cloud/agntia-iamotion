# sdk

Estado: implementado y probado en local; instalación en agente y producción no autorizadas.

Superficie server-only `@agntia/motion` `0.0.1-alpha.1`. `createIAMotionCapabilityPackage(host)` devuelve el manifiesto C8 y un ejecutor por capacidad. `buildMotionPackageManifest()` genera el manifiesto sin host. `buildMotionKnowledge(version, host?)` genera la living skill desde `capabilityRegistry` (19 registros: 18 operaciones C8 y `aesthetic.session`, ciclo de vida del SDK que no es operación C8).

## Operaciones C8 (18)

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
| `motion.preview.request` | muestra 1–64 fotogramas o tiempos de un recurso autorizado; sin binario | `resolveVisual`, `currentVisual` (y `resolveAsset`, `current` para composición) |
| `motion.render.request` | valida spec de exportación y encola en el renderer del host; devuelve `accepted` y `externalRef` | `render` |
| `motion.jobs.read` | lectura de un trabajo de render | `jobs` |

`motion.preview.request` acepta `capabilityId` entre `aesthetic.sample`, `cinematic.frame`, `spatial.sample`, `spatial.gradient` y `composition.sample`. Los recursos con tiempo exigen `{timeMs}` y los de fotograma exigen `{frame}`.

## Puertos del host (`MotionPackageHost`)

- `resolveAsset`, `current`: asset de comportamiento autorizado (identidad, revisión, partes, propiedades y duración máxima).
- `resolveVisual`, `currentVisual`: recurso visual versionado con `capabilityId`, especificación, política, texto bloqueado, features y `reducedMotion`. El host impone `reducedMotion`; el cliente no puede anularlo.
- `assets` (opcional): autoridad y lector de manifiesto verificado por hash para `motion.assets.read`.
- `proposal` (opcional): resuelve el contexto de brief con índice léxico de ámbito autorizado, acceso y proveedor opcional. Sin puerto: `IAMOTION_PROPOSAL_PORT_UNAVAILABLE`. Sin proveedor configurado: `IAMOTION_PROPOSAL_NOT_CONFIGURED`.
- `render` (opcional): `inspect` devuelve capacidades del renderer y revisión vigente; `dispatch` encola y devuelve `jobId`. Sin puerto: `IAMOTION_RENDER_PORT_UNAVAILABLE`. No hay render local.
- `jobs` (opcional): lee el registro estricto del trabajo. Sin puerto: `IAMOTION_JOB_PORT_UNAVAILABLE`.

`createGrantedMotionHost(config, ports?)` construye un `MotionPackageHost` desde configuración de despliegue (objeto o JSON) con concesiones explícitas por tenant, actor, capacidad, recurso y revisión. Una concesión ausente deniega; las duplicadas fallan con `IAMOTION_GRANT_DUPLICATE`. Los puertos opcionales se pasan sin cambios.

Toda operación valida principal (`tenantId`, `actorId`, `idempotencyKey`), cancelación y revisión vigente antes y después. `confirmed` significa resultado computado, no render ni persistencia. Solo `motion.render.request` declara efecto de escritura (`render-job-queue`) y exige clave de claim en el runner del padre.

## Pruebas locales

- `tests/dogfooding-c8.test.mjs`: paridad manifiesto/ejecutores, autorización, revocación, movimiento reducido y cancelación.
- `tests/contracts/workflow-capabilities.test.mjs`: estado, propuesta, previsualización, render, trabajos, host con concesiones y paridad con la living skill.
- `scripts/consume-parent.mjs`: consumidor aislado que ejerce las 18 operaciones con host sintético.
