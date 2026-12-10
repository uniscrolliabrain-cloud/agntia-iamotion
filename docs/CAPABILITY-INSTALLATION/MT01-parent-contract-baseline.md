# MT01 — Baseline contractual del padre y campaña de capacidades IAMotion

Estado: auditoría estática; no certificación ni instalación. Padre en solo lectura. Baseline documental: agente main, merge del plano a3def598a81fa249099e3dd7b7308de00fd20ca3; introducción contractual 95f917fb985e329eade636b1fedf18167b29449f. Revalidar SHA y digest antes de empaquetar.

## Fuentes normativas
- agente/packages/domain/src/capability.ts: CapabilityContract, tenantCapabilityBundleSchema.
- agente/packages/domain/src/capability-package.ts: C8.
- agente/packages/domain/src/operation-proposal.ts: C4 y decisiones C5.
- agente/apps/server/src/engine/authority/contract.ts: interfaz C5.
- agente/docs/plano/04-CONTRATOS-COMPARTIDOS.md, 05-COORDINACION.md, CAPACIDADES.md, aspectos/A08-instalacion-capacidades.md.

C1 exige test real por capacidad. C4 admite proponente human (actorId, surface) o slow (actorId, jobId, evidencia autorizada no vacía). Target capability fija capabilityId y contractDigest hexadecimal de 64 caracteres; authority siempre none; tenant y evidencia coherentes. C5 decide accepted con receiptId, pending_approval con reviewId y revision, o denied. No confundir aceptación de cola con finalización.

C8 exige manifest packageName, version, contractVersion=1, origin, capabilities (1..200), y executors con correspondencia exacta de IDs sin duplicados ni extras. Cada executor recibe input unknown y contexto tenantId, actorId, idempotencyKey, signal; devuelve output y externalRef opcional. No recibe credenciales del navegador ni decide permisos. El contrato de capacidad incluye id, version, name, description, kind tool/skill/sop/composite, inputs/outputs como records, preconditions, sideEffects, permissions, risk, cost, idempotency, retryable, compensatable, requiresApproval, tags y actionType/family opcionales. No asumir que records de inputs/outputs ejecutan validación automáticamente: validar entradas y salidas en adaptadores y comprobar semántica real del runner.

## Fronteras
1. Motor local puro: sample, easing, geometría, CSS, scroll, composición de preview. No C4 por frame ni token. Sin autoridad empresarial.
2. Capacidades invocables: compilación, validación, diagnóstico y generación de artefactos acotados, adaptadas a C8. Cancelación cooperativa y resultados serializables. Sin efectos externos por defecto.
3. Operaciones persistentes: publicar, editar recursos empresariales, activar versiones o escribir archivos requieren infraestructura autorizada del padre. No implementar un store multitenant paralelo. Si falta port autorizado, declarar bloqueo, no simular éxito.
4. Presenter selecciona representación y entrega referencias; IAMotion compila y expresa. Agntia Code es superficie humana y de experimentación; no concede autoridad adicional. Agente LLM especializado posterior, sin herramientas directas fuera del contrato.
5. El padre controla tenant desde sesión, PDP fail-closed, bundle, claim, aprobación ligada a contenido y recibo. No confiar en tenant del input. No redefinir C1/C4/C5/C8 ni modificar ficheros calientes.

## Distribución y pruebas
Mantener @agntia/motion y subpath conversation existentes hasta auditar empaquetado. Proponer adaptador C8 separado del bundle navegador; no importar servidor ni runtime en hot path. Determinar en MT03/06 si export subpath o paquete separado es compatible con consumidor real. No fijar estrategia de dependencia del dominio sin inspeccionar exports y empaquetado del padre; usar contrato upstream fijado y prueba diferencial, no fork semántico.
Prueba limpia de tarball, manifest y ejecutores exactos, entradas inválidas, abort, determinismo, serialización, límites, ausencia de efectos no declarados. Pruebas de dos empresas, permisos, recibos y aprobación corresponden al arnés C1 del padre cuando A08 esté disponible; fixture local no equivale a integración real. Estados separados DECLARED, IMPLEMENTED, TESTED, PACKAGED, INSTALLED, VERIFIED, ENABLED; evidencia por transición.
C11 protege latencia Fast: medir antes/después cuando exista integración, no introducir llamadas de red por frame o token. No modificar padre, no despliegues ni merge.

## Dependencias y secuencia
MT01 contratos; MT02 estudiar hermanos y patrón instalación; MT03 inventario y reconciliación I/A/ST/G/T/P; MT04 catálogo objetivo 100 sin inflar IDs; MT05 contratos por capacidad; MT06 adaptador C8 y consumidor limpio; MT07 tipografía/streaming; MT08 editorial; MT09 cinematografía/percepción; MT10 compilación/publicación; MT11 interacción/espacio; MT12 dirección artística; MT13 pruebas; MT14 handoff Agntia Code/A08; MT15 certificación.
No duplicar campañas anteriores. Auditoría Freebuff independiente pendiente: corregir defectos con evidencia antes de certificar. No bloquear diseño de contratos por auditoría, pero no declarar motor listo.
A08 es dueño del cargador, registro y activación; C5 tiene interfaz, no asumir implementación completa. Consultar bitácora del padre antes de cualquier futura integración autorizada. Solicitar cambios al productor por handoff, no redefinir contratos.
Decisión provisional: catálogo de 100 elementos no implica 100 ejecutores; clasificar capacidad, primitiva, política, receta, infraestructura y SOP. Solo exponer operaciones con utilidad humana/agéntica, contrato y prueba.
