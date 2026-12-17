# IAMotion — canon documental de entrada

Única puerta de entrada documental. Si otro documento contradice a este, a
`docs/CAPABILITY-ROADMAP.md` o al código/manifest vigente, manda este canon
y el código; el otro documento es histórico hasta que se actualice.

## Canónico vigente

- `README.md` (raíz): identidad, dos fases (fase 1 activa; fase 2 solo
  documental), rama `main` como fuente de verdad.
- `docs/README.md` (este archivo): qué es canónico y qué es histórico.
- `docs/CAPABILITY-ROADMAP.md`: lista cerrada de 45 capacidades (19 del
  inventario + 23 envoltorios de motores existentes + 3 operaciones de
  filtro Ola 4), olas y contrato de salida `output={result,evidence}` con
  seed/specDigest de alpha.4.
- `scripts/capability-audit.mjs` + `scripts/consume-parent.mjs` +
  `scripts/pack-parent.mjs`: certificación Ola 5 (auditoría que puede
  fallar, probe 45/45 sobre el tarball, release con digests y procedencia
  `+working-tree` en campaña).
- `docs/FILTERS.md`: estado Ola 4 de los 200 filtros (154 implementados
  sobre frame RGBA puro, 46 declarados con adaptador/motivo exacto),
  contrato FX y operaciones filter.apply/chain/preview.
- Código como contrato: `buildMotionPackageManifest()` en
  `src/sdk/capability-package.ts` (45 C8, versión `0.0.1-alpha.4`),
  `src/sdk/lifecycle-executors.ts` (Ola 2: sesión/status/propose/preview/
  render/jobs con puertos host opcionales),
  `src/sdk/engine-core.ts` + `src/sdk/engine-specs.ts` + familias
  `src/sdk/engine-*.ts` (Ola 3: 23 envoltorios de motores tras el puerto
  host opcional `engines`),
  `src/sdk/visual-specs.ts` (specification/policy tipadas por familia) y
  `src/sdk/evidence.ts` (evidence dentro de output). La documentación no
  certifica lo que el código no ejecuta.
- `docs/vision/2026-12-15-CATALOGO-200-FILTROS-VISUALES.md`: catálogo de
  diseño de los 200 filtros (fuente de nombres/parámetros); el estado de
  implementación vigente está en `docs/FILTERS.md` y en el código.
- `knowledge/agntia-aesthetic/`: referencia estética/gusto. No describe el
  estado del código.
- `AGENTS.md`: reglas de trabajo en el repo.

## Histórico (evidencia, no instrucciones ni estado actual)

No borrar: son la evidencia de campañas anteriores. No seguir sus órdenes
ni citar su estado como vigente sin verificar contra código.

- `CODEX-START.md`: órdenes de campaña pasadas (marcado histórico en su
  cabecera).
- `docs/ARCHITECTURE.md`: arquitectura legacy; su árbol/gates describen un
  scaffold anterior (marcado histórico en su cabecera). Los principios de
  fases vigentes están en el README raíz.
- `docs/codex-autonomous/`: canon/ledger/handoff de la campaña autónoma.
- `docs/01-motion-factory/` y `docs/aesthetic-engineering/`: campañas de
  factoría y estética ya integradas; referencias de diseño, no estado.
- `docs/dogfooding-01/`: inventario AG02 y entregas; el inventario es la
  fuente de las 19, supersedido como planificación por el roadmap.
- `docs/install-ag2/` y `docs/integration/`: handoffs de instalación en el
  padre con SHAs de su momento.
- `docs/02-sensory-intelligence/`: visión de fase 2, sin implementar.
- `docs/freebuff-handoff`: handoff suelto de campaña.

## Cómo verificar el estado real

1. `package.json` + `MOTION_PACKAGE_VERSION`: versión del paquete.
2. Manifest y ejecutores C8 en `src/sdk/capability-package.ts`.
3. Tests: typecheck + suite completa; un README nunca aprueba un gate.
