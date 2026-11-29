# Arquitectura
Flujo: contexto autorizado → briefing → propuesta tipada → validación → compilación → muestreo determinista → adaptador/render → evidencia → aprobación → consumo anfitrión.

| Capa | Fuente |
|---|---|
| Contratos y autoridad | [contracts](../../src/contracts.ts), [host](../../src/integration/host.ts) |
| Conocimiento y activos | [library](../../library/), [assets](../../src/factory/assets/) |
| Propuesta | [LLM](../../src/llm/) |
| Comportamiento y composición | [factory](../../src/factory/) |
| Sesiones y edición | [SDK](../../src/sdk/) |
| Adaptación y demostración | [UI Lab](../../apps/ui-lab/) |
| Verificación y render local | [lab](../../lab/), [tests](../../tests/) |

Invariantes: referencias autorizadas, esquemas estrictos, límites de recursos, reloj explícito, revisiones, originales inmutables, rollback del estado interno, separación propuesta/ejecución, reduced motion y fallbacks. Los callbacks del host son confiables: no se garantiza rollback de efectos externos. El compositor óptico actual es referencia matemática por píxel, no GPU completa. La composición modulada mide escena base, no feedback dinámico. No afirmar persistencia distribuida o aislamiento multi-tenant integral sin evidencia.
