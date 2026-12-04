# Contratos y fronteras
## Operación autorizada frente a capacidad creativa
[contracts.ts](../../src/contracts.ts) define MotionSpec v1: título 1–160, hasta 32 assetIds, duración 100–60000 ms, ocho comportamientos (breathe, float, settle, reveal, cascade, orbit, pulse, dissolve), salida svg/webm/mp4/glb/webp. No confundir esta entrada inicial con los esquemas especializados.
Las seis operaciones host son motion.status, motion.assets.read, motion.spec.propose, motion.preview.request, motion.render.request, motion.jobs.read. [host.ts](../../src/integration/host.ts) exige autoridad, tenantId y actorId; contexto incluye correlationId. Estado de integración declarado: instalado, conectado, producción, proveedor y render desactivados.
[Living skill](../../src/sdk/living-skill.ts) describe EngineCapability: id, revisión, fuente, símbolo, madurez, entornos, dependencias, SOP, boilerplate, evidencia y restricciones UX. Rechaza duplicados, ciclos y dependencias ausentes. Certificación exige SOP, boilerplate y evidencia. Activación requiere manifest con versión exacta, revisión certificada y dependencias activas. No equivale a autorización de operación host.

## Selección de contrato
- Activo y contexto: factory/assets/schemas/index.ts y proposal-context.ts.
- Comportamiento: factory/behaviors/spec.ts.
- Escena visual: factory/graphics/aesthetic-runtime.ts.
- Cine: factory/graphics/cinematic-sequence.ts.
- Edición temporal: sdk/motion-document.ts.
- Grafo y restricciones: factory/graphics/composition-graph.ts.
- Edición y muestreo integrado: sdk/composition-session.ts.
- Experiencia espacial: factory/spatial/immersive-experience.ts.
- Dirección reactiva: factory/spatial/experience-runtime.ts.
Consultar [índice de módulos](MODULES.md) y esquemas reales antes de construir payloads. No inventar campos ni convertir candidatos de fase 2 en contratos activos.
