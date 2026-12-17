# Operator manual
Current executable SDK: createAestheticSession(adapter, policy, lockedText, allowedFeatures). Adapter implements capabilities, mount, draw, dispose. Call load('scene'|'film', input), seek(ms), getSnapshot(), subscribe(listener), dispose(). Search retrieves experimental techniques, not authorization. Scene compiler validates layer IDs, intervals, feature availability, particle/vertex/sculpture budgets and locked text. A host must supply the policy and adapter.
Future editor: target selector, layer tree, timeline, keyframes, inspector, mixer, curves, preview, history and export. These are planned, not active. All controls and agent tools must edit the same typed document. Preview uses local fixtures; publishing requires explicit review. Manual generated section is returned by buildMotionKnowledge(version, hostManifest). No host manifest means no active capabilities.
Troubleshooting: invalid interval → correct bounds; unavailable feature → select supported adapter; budget error → reduce complexity; text lock → use authorized text reference; version mismatch → align SDK and manifest. Dispose sessions on unmount.
## Operaciones C8 y puertos (Ola 5, alpha.4)

El paquete expone 45 operaciones gobernadas vía
`createIAMotionCapabilityPackage(host)` + `buildMotionPackageManifest()`
(versión `0.0.1-alpha.4`); `motion.status` reporta operaciones, madurez
(`implemented`, no certificado/activo) y puertos configurados sin conceder
autoridad. El caller manda solo refs y parámetros acotados; specification,
policy, scopes, medición, datasets y estado los aporta el host por puerto
(asset/visual/assets/sessions/jobs/engines/filters) y cada operación
revalida identidad y vigencia antes y después. Sin el puerto requerido la
operación deniega cerrado con código `IAMOTION_*_PORT_UNAVAILABLE`.

Filtros: 154/200 implementados sobre frame RGBA puro; 46/200 declarados
pendientes (adaptador/motivo en `docs/FILTERS.md`), nunca fingidos.
Certificación de campaña: auditoría de capacidades que puede fallar
(`scripts/capability-audit.mjs`), probe de consumidor que ejecuta las
45/45 operaciones del tarball (`scripts/consume-parent.mjs`) y release con
digests de tarball/manifest/contratos (`scripts/pack-parent.mjs`; en
campaña `--allow-working-tree` con procedencia `+working-tree` explícita).
Suite verificada al escribir esto: 175/175 tests + typecheck.
