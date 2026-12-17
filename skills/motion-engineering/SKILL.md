# Motion Engineering Skill
Status: initial operational handbook; editor and parent installation pending.
Read the installed SDK capability registry and host manifest first. Never treat implemented as active. Inspect the exact parent commit, UI Lab registry, target component, tokens, approved references and fixtures. Preserve content, callbacks, semantics, layout and accessibility. Use synthetic data only. No production deployment or backend wiring.
Workflow: inspect → retrieve → select SOP → compose typed input → compile → preview → test → review → publish approved artifact. Reject unknown capabilities and mismatched revisions. Do not execute generated arbitrary code. For each new capability add source symbol, contract, SOP, executable fixture, evidence and UX restrictions; regenerate knowledge from registry. Human-authored guidance remains separate.
See MANUAL.md, SOPs.md, UX-CANON.md and PIPELINES.md.
## Estado verificado (Ola 5, alpha.4)

Evidencia de tests, no afirmaciones: paquete `@agntia/motion`
`0.0.1-alpha.4` con **45 operaciones C8** en manifest/registro/ejecutores
(19 inventario + 23 envoltorios de motores + 3 de filtro), suite
**175/175** y typecheck en verde en el clon de campaña. Madurez de las 45:
`implemented`, **ninguna `certified` ni activa** sin host manifest que las
habilite; la auditoría lo marca como warning (45 warnings de madurez sin
refs de evidencia registradas), no como certificación.

Puertos host que el padre debe componer (sin puerto, la operación deniega
cerrado; solo `motion.behavior.compile` y `motion.status` ejecutan sin
puertos nuevos): `resolveAsset`/`current` (behavior), `resolveVisual`/
`currentVisual` (11 visuales + sesión/propose/preview/render), `assets`
(manifest verificado), `sessions` (store del padre), `jobs` (cola/
aprobación del padre; render exige aprobación), `engines` (23 envoltorios)
y `filters` (apply/chain/preview). Salida uniforme
`output = { result, evidence }`.

Filtros: **154/200 implementados** sobre frame RGBA puro con checksum de
referencia; **46/200 declarados pendientes** con adaptador y motivo
(`docs/FILTERS.md`), deniegan `IAMOTION_FILTER_NOT_IMPLEMENTED`.

Verificación que puede fallar: `scripts/capability-audit.mjs` cruza
registro vs manifest vs ejecutores vs exports reales vs disco (exit != 0
si falta/sobra operación o símbolo); `scripts/consume-parent.mjs` ejecuta
las 45 operaciones contra el tarball instalado con host sintético completo
y reporta cobertura por operación. Empaquetado:
`scripts/pack-parent.mjs` (árbol limpio) o con `--allow-working-tree` en
campaña, registrando `sourceRevision=<HEAD corto>+working-tree` y digest
del working tree, sin fingir procedencia.
