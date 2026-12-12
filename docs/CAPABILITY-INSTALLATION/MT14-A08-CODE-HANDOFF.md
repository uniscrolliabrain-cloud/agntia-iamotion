# MT14 — Handoff A08 / Agntia Code (candidato, no activación)
Rama TYPO-MOTION. SDK @agntia/motion 0.0.1-alpha.1, private, ESM. Entrada Node-only @agntia/motion/c8, export createCandidatePackage(manifest,validateCapabilityPackage), packageIdentity, ids. Root y /conversation preservados para renderer. No importar C8 desde el navegador ni meter una llamada gobernada por frame/token.
## Frontera exacta
El padre suministra el contrato aprobado completo y su validador original C8; la factoría comprueba forma, identidad y correspondencia, y devuelve manifest/executors. No crea permisos, contrato por defecto, autoridad, registro, loader, bundle, receipt ni estado persistente. El manifiesto de fixture del consumidor es exclusivamente sintético y no se empaqueta. Las declaraciones .d.mts son puente estructural; no duplican el esquema del padre.
```ts
import {createCandidatePackage} from '@agntia/motion/c8';
import {validateCapabilityPackage,type CapabilityPackage} from '<ruta-local-real-del-padre>';
// En adaptador server-only, tras verificación del artefacto y aprobación A08.
const candidate:CapabilityPackage=createCandidatePackage(approvedManifest,validateCapabilityPackage);
// candidate aún NO es una capacidad registrada/activada.
```
Ejemplo ilustrativo: sustituir ruta local por el import original del padre y approvedManifest por su contrato aprobado; no ejecutar como script standalone.
## Operaciones disponibles (3, no 100)
|ID candidato|Catálogo MT04|Entrada validada|Salida pura|
|---|---|---|---|
|iamotion.conversation.score.compile|IAM-023|ConversationScoreSchema v1, <=512 slots/128 cues/16 dependencias por cue|score compilado, cues con startMs/endMs y duración|
|iamotion.conversation.plan.compile|IAM-015|seis familias del motor, <=128 slots, budget 0..1200|ConversationPlan, slots/arrival/discovery/reducedMotion/groupCount|
|iamotion.spatial.plan.validate|IAM-041|SpatialChoreographySchema, <=64 nodos, focus y presupuesto|spec espacial validada; no render|
Los tres son candidatos tool, sin efectos externos, idempotent, retryable/compensatable false; host decide permisos, riesgo, preconditions, inputs/outputs, tags, actionType/family y requiresApproval. Requiere metadatos explícitos sin defaults silenciosos. No usar permisos fixture.only. 256 KiB entrada/512 KiB salida, profundidad16, presupuesto conservador 50k nodos; host debe imponer límites de transporte y CPU antes de invocar. Códigos C8_* y errores acotados del motor; no externalRef. Cancelación pre/post, no cancelación in-flight síncrona.
## Integración propuesta (no ejecutada)
1. Obtener tarball exacto del workflow exitoso, verificar SHA256SUMS y provenance.txt; pin commit, versión y digest. Admitir solo artefactos declarados, nunca URL/código dinámico. Mantener el tarball previo hasta rollback comprobado. No publicar npm público.
2. Padre actual leído c80ec7f23141e13dc2391158fa5b9933b86e966b: packages/domain/src/capability-package.ts (3d49d7a6), capability.ts (238e8416), actions.ts (8494202e), taxonomy.ts (66d7eb71). A08 docs/plano/aspectos/A08-instalacion-capacidades.md; child-inventory.ts reconoce agntia-iamotion pero su salida installable:false; child-bindings.ts reconciliación read-only, authority:none, implementationVerified:false; registry.ts valida colisiones y scopes. No asumir loader de A08 terminado (informe A08.md ausente en main inspeccionado).
3. A08 revisa contratos, aplica digest original del padre y registra IDs/ejecutores solo desde allowlist server-side. Publica bundle por empresa y prueba C1/C4/C5: humano/Slow propone, Kernel valida, runtime ejecuta con claim/PDP/aprobación y recibo, Fast comunica. No credenciales navegador, no llamada directa por agente LLM. Conservar vínculo contractDigest, commit, version, tenant y publicationDigest.
4. Agntia Code usa catálogo aprobado y recibe plan/diagnóstico, nunca authority. Presenter puede usar /conversation y CSS ornamental localmente para render ya autorizado; no enviar datos empresariales a artefactos compartidos. P06/05 exige componente real del padre, no mock: mismo resource y tenant, swipe/return, restauración de borrador/foco/ancla.
5. Validar dos empresas: activada A, denegada B, rol denegado, contrato/versión/digest alterados, revocación, replay/claim y recibos, aprobación si política exige; rollback desactiva bundle, invalida caché, bloquea nuevas ejecuciones, conserva recibos. Sin pruebas de host no GO productivo.
## Alcance honesto
Catálogo MT04 100 entradas, 32 candidatos invocables; 3 adaptados C8, 29 candidatos restantes no adaptados; 68 son otras categorías (primitivas, infra, políticas, recetas, SOP o dependencias host). No confundir suites del motor con C1 por capacidad. MT07–12 añaden primitivas reutilizables, no nuevas altas C8. 0 registrados/activados/certificados productivos. Padre en solo lectura.
