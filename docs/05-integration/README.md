# Integración
Paquete privado @agntia/motion, TypeScript ESM, Hono y Zod. [package.json](../../package.json) define exports y scripts. El anfitrión aporta identidad, alcance, autoridad, referencias, datos y políticas. IAMotion devuelve planes, muestras, activos y evidencia visual; no modifica negocio.

Entrada pública: [src/index.ts](../../src/index.ts). Registro y skill: [capability-registry](../../src/sdk/capability-registry.ts), [living-skill](../../src/sdk/living-skill.ts). API local: [local-api](../../src/integration/local-api.ts). Propuestas: [LLM port](../../src/llm/port.ts). El agente debe descubrir capacidades y límites antes de proponer, nunca ejecutar código arbitrario ni promover activos sin derechos.

Flujo de adopción: verificar tarball y exports → manifest de host → autorizar capacidades → preview sintético → prueba de integración → aprobación de instalación. No instalar en Agente ni desplegar automáticamente. La fase 2 consumirá contexto autorizado sin duplicar Cognition.
