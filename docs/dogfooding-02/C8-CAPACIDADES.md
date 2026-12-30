# IAMotion C8 — capacidades completadas (2026-12-28)

> Actualización 2026-12-30: el manifiesto pasa de 18 a 21 operaciones al añadirse las tres operaciones de plantillas (`motion.templates.list`, `motion.templates.preview`, `motion.templates.render`). Las 18 operaciones de este documento no cambian su firma. Ver `C8-PLANTILLAS.md` para el estado vigente, la evidencia nueva y los límites.

Paquete `@agntia/motion` `0.0.1-alpha.1`, origen `agntia-iamotion`, fase 1. Sin instalación en agente, sin proveedores y sin producción.

## Qué se completó

1. Se incorporaron al árbol de trabajo los cinco commits ya verificados del candidato C8 (PR #5, `aec591c8`): revalidación del asset dependiente en composición, revocación durante la comprobación final, cancelación en el último fotograma, consumidor con las 13 operaciones y workflow de candidato privado.
2. Se implementaron las cinco capacidades declaradas en `src/contracts.ts` que aún no tenían operación C8:
   - `motion.status`: estado local honesto (`integration` estático en `false`, puertos ligados).
   - `motion.spec.propose`: borrador `MotionSpec` v1 validado con ámbito autorizado; `proposal_only`, sin persistencia.
   - `motion.preview.request`: compila un recurso visual autorizado y muestra de 1 a 64 tiempos o fotogramas; con `format: "png"` añade una imagen PNG determinista por muestra (ver `C8-BACKEND-LOCAL.md`).
   - `motion.render.request`: valida un `ExportSpec` contra la política del renderer del host y despacha al puerto de render; salida `accepted` con `externalRef`, sin render local.
   - `motion.jobs.read`: lectura estricta de un registro de trabajo del host.
3. Se añadió `createGrantedMotionHost(config, ports?)`: host de despliegue con concesiones explícitas por tenant, actor, capacidad, recurso y revisión para todas las operaciones visuales y de comportamiento; falla cerrado sin concesión.
4. Se alineó `capabilityRegistry` (living skill) con el manifiesto C8: 19 registros = 18 operaciones C8 + `aesthetic.session` (ciclo de vida SDK). Cada registro apunta a un archivo existente y a un símbolo exportado.

## Manifiesto resultante (18 operaciones C8)

`motion.status`, `motion.assets.read`, `motion.behavior.compile`, `aesthetic.scene`, `aesthetic.sample`, `cinematic.sequence`, `cinematic.frame`, `spatial.compile`, `spatial.sample`, `spatial.gradient`, `optical.resolve`, `optical.css`, `composition.bind`, `composition.sample`, `motion.spec.propose`, `motion.preview.request`, `motion.render.request`, `motion.jobs.read`.

Efectos declarados: `motion.assets.read` y `motion.jobs.read` son lectura; `motion.render.request` es escritura en `render-job-queue` (requiere clave de claim en el runner del padre). El resto son operaciones puras.

## Evidencia ejecutada en local

- `npx tsc -p tsconfig.json`: exit 0.
- `node --test --test-isolation=none tests/*.test.mjs tests/contracts/*.test.mjs tests/integration/*.test.mjs`: 151 pruebas, 151 pasan, 0 fallan (incluye backend local, efectos y API local).
- `node scripts/build-living-skill.mjs`: 19 capacidades generadas; todos los símbolos existen en `dist/index.js`.
- Consumidor aislado con `dist` real y host sintético (`scripts/consume-parent.mjs` copiado a un consumidor temporal): 18 operaciones, `manifestDigest` `8a747c036c7de7fdfbb752620ad84c874aadc521e5e42b1ef34fbdf340c6ddd1`, 13 fotogramas cinematográficos, mismas salidas en dos llamadas.
- `pnpm pack:parent` en worktree limpio (commit `5b92d31`): exit 0; `artifactDigest` `d9813f772ceeb658811afe7f9e5c1983c605d64f8b86232569b7c614ee6b7bcc`, `manifestDigest` `8a747c036c7de7fdfbb752620ad84c874aadc521e5e42b1ef34fbdf340c6ddd1`.

No ejecutado en esta sesión: CI remota de GitHub, integración real en el padre y render de vídeo. El host local incluido (`createLocalMotionHost`) sí permite render PNG/SVG y trabajos persistentes; ver `C8-BACKEND-LOCAL.md`.

## Handoff al padre (agente)

- El tarball `vendor/dogfooding-02/agntia-motion-0.0.1-alpha.1.tgz` debe reconstruirse y volver a fijarse: cambian el manifiesto y el digest del artefacto. El `manifestDigest` de referencia es `8a747c036c7de7fdfbb752620ad84c874aadc521e5e42b1ef34fbdf340c6ddd1`; el padre debe validarlo con `validateCapabilityPackage` antes de fijarlo.
- La versión se mantiene en `0.0.1-alpha.1` para conservar el enrutado del padre a `installFinalChildPackage`. El cargador C8 instala todas las capacidades declaradas por el manifiesto; la prueba `tests/capacidades/dogfooding-final-packages.test.ts` del padre espera 13 para `@agntia/motion` y debe actualizarse a 18 al revendorizar.
- `createIAMotionCapabilityPackage(host)` conserva firma y tipos. El host por defecto del padre (`configuredMotionHost`) solo liga el resolvedor de assets de comportamiento; los puertos visual, proposal, render y jobs quedan sin ligar y esas operaciones fallan cerrado. Para habilitarlas, el padre puede inyectar `ports.motion` (por ejemplo con `createGrantedMotionHost`) o ampliar su host configurado. No hace falta cambiar el cargador ni el adaptador de paquete.
- `motion.render.request` tiene efecto de escritura: el `packageExecutorTool` genérico exige claim con clave; el ejecutor usa `ctx.idempotencyKey` como clave del despacho.

## Rollback

Revertir los commits de esta tanda o `git checkout <base> -- src/sdk src/factory/renderers/export-spec.ts src/index.ts tests scripts docs/dogfooding-02`. El tarball anterior en el padre sigue siendo válido mientras no se revendorice.
