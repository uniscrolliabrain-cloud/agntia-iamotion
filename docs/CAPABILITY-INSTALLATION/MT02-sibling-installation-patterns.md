# MT02 — Patrones de instalación de hermanos y decisión IAMotion
Fecha 2026-12-10 UTC. Estado AUDIT_STATIC / DESIGN_DECISION / NOT_INSTALLED. Base TYPO-MOTION 6a5ebc2c059dabd6386df5b6f645c138601d1a4d, 277 ahead/2 behind main 49aa3872. Padre y hermanos exclusivamente lectura. No merge ni rebase.

## Fuentes contrastadas
- WebStudio: campaign/webstudio-vertical-mvp, 34 ahead/0 behind; packages/design-compiler/{package.json,capability.json}; integration/agente-module/manifest.json; docs/campaigns/vertical-mvp/13-HOST-HANDOFF.md.
- Cyber: campaign/capability-export-c8, 14 ahead/0 behind; docs/capability-export-c8/MT08-ADAPTADOR-C8.md, MT09-CERTIFICACION-CONSUMIDOR.md, MT10-HANDOFF-A08-INSTALACION-ACTIVACION-ROLLBACK.md. production-closure-mt01 añade ledger y gate.
- IAMotion: campaign/agente-install-code-20261203, 2 ahead/0 behind; docs/integration/AGENTE-INSTALL-HANDOFF-2026-12-03.md, integration/agente-module/manifest.json. TYPO-MOTION package.json y src/sdk/capability-registry.ts.
- Padre main packages/domain/src/capability-package.ts (blob aef439ad5dc983caefade0065f33a6f53c5b8610): manifiesto estricto, exactitud de IDs y funciones, contexto tenantId/actorId/idempotencyKey/signal; no autorización por forma. Revalidar SHA de padre antes de MT06.

## Comparación y transferencia
WebStudio separa funciones puras en paquetes ESM, declaraciones de tipos, descriptor capability.json exportable, tests propios, inputs/outputs versionados y contexto autorizado. Ejemplo webstudio.design.compile es CANDIDATE y defaultEnabled=false; el manifest de instalación contiene capabilities:[] y estado DECLARED. No equivalen a C8. Su handoff mantiene capturas, artifacts, builds, receipts y revisión en host. Adoptar la frontera de artefactos, no fragmentar automáticamente el motor IAMotion en diez paquetes ni copiar sus contratos de negocio.
Cyber conserva SDK existente, factoría C8 source-only con validador original inyectado y resolución host-only por claim; no crea loader, tokens o recibos. Handoff MT10 reporta 12 unit + 7 casos por cada SDK alpha.2/alpha.3 (26 ejecuciones, 19 casos únicos) y retest tras corregir transform-types, transporte sintético. C8 de producción sigue NO_GO. Adoptar consumidor limpio, pin y prueba del contrato original, no transporte/delegación de un uso de Cyber donde operación es pura. No atribuir a IAMotion sus pruebas.
IAMotion ya declara @agntia-install/agntia-iamotion y @agntia/motion; manifest service DECLARED disabled, capabilities:[], fuentes registry e index. Handoff 03 dic reporta typecheck, 124 tests, smoke host API y tarball consumidor del alcance anterior; no se han reejecutado aquí ni prueban TYPO-MOTION actual. Mantener paquete declarativo y C8 diferenciados. No cherry-pick automático: inspeccionar los dos commits exclusivos y cambios de main en MT03/06.

## Estado material IAMotion
- @agntia/motion 0.0.1-alpha.0 private, pnpm 11.25.0, raíz dist/index.js, ./conversation y CSS ornamental; files dist y CSS. No export C8 observado en package.json.
- Registro SDK local: 12 entradas, maturity implemented, evidence vacía: aesthetic.scene/sample/session; cinematic.sequence/frame; spatial.compile/sample/gradient; composition.bind/sample; optical.resolve/css. No son certificaciones ni catálogo exhaustivo.
- buildMotionKnowledge usa compileLivingSkill; mantener IDs y semántica local, no inferir que LivingSkill equivale a contrato empresarial. MT03 localizar implementaciones, tests, exports, ontologías I/A/ST/G/T/P y duplicados. No exponer samples per-frame como ejecutores C8 solo para llegar a 100.

## Decisión provisional de arquitectura
1. Motor determinista y Studio conservan API local y reloj, sin roundtrip C4 por frame/token.
2. Capa de capacidades del hijo selecciona operaciones acotadas (compilar/validar/diagnosticar/generar); contrato de IO explícito, tamaño/tiempo acotado, sin efectos externos por defecto, salida JSON o referencia de artefacto aprobada.
3. En MT06 adaptar al C8 original fijado (subpath Node o paquete separado según build/exports). Sin importar servidor padre al bundle navegador; no duplicar schema normativo. Factoría no registra ni concede permisos. AbortSignal pre/post y cooperación; no declarar cancelación efectiva si no se garantiza. No emitir receipt ni externalRef ficticio.
4. Presenter y Agntia Code consumen resultados; host A08 instala, valida procedencia, registra, asigna bundle, ejecuta bajo C5/PDP y claim, persiste evidencia y decide activación. Publicación/edición persistente depende de port host autorizado. Default disabled.
5. Conservar módulo declarativo anterior como inventario de distribución; no venderlo como manifest C8. Determinar reconciliación por evidencia en MT03/06, sin tocar main ni hermanos.

## Gates para MT06/13/15
G1 inventario trazable con clasificación capacidad/primitiva/política/receta/infra/SOP y no duplicados; G2 contrato upstream original fijado, manifest exacto y entradas/salidas malformadas rechazadas; G3 build/typecheck/tests y tarball reproducible (hash/provenance, consumidor limpio ESM/TS y sin fuga browser); G4 determinismo, límites, abort y sin efectos; G5 C1 host real con dos tenants, denegación, aprobación ligada a contenido cuando proceda, idempotencia durable/receipt; G6 C11 latencia, accesibilidad y reduced motion con medición; G7 instalación, desactivación, rollback y auditoría A08. Todos pendientes de ejecución en esta campaña; fixture local no equivale a host E2E.

## Bitácora y continuación
MT01 DONE_STATIC 6a5ebc2c; MT02 DONE_STATIC (este informe); MT03 NEXT inventario reconciliado; MT04–15 PENDING. 0 capacidades certificadas por esta campaña.
Bloqueos: B01 integración A08/C5 real no probada; B02 divergencia TYPO-MOTION/main y módulo declarativo por reconciliar; B03 auditoría independiente Freebuff pendiente; B04 sin build/CI del SHA actual ejecutados en MT02; B05 port de artefactos/publicación y permisos pendientes de productor.
Próximo MT: inventariar fuentes/callables/exports/tests y docs I/A/ST/G/T/P, marcar cada elemento con ruta, símbolo, evidencia y frontera; reconciliar 12 entradas SDK con inventario sin inventar cobertura. Comparar rama declarativa y commits de main en solo lectura. Entregar matriz y ledger; no iniciar adaptador ni reescribir motor.
