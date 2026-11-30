# M09 — MotionPlan v0
Contrato propuesto, no API existente. Entrada exclusivamente declarativa.
```ts
type MotionPlan = {
 schemaVersion: 1;
 catalogVersion: string;
 policyVersion: string;
 scopeId: string;
 generation: number;
 tracks: readonly {
  id: string;
  targetSlot: string;
  primitiveId: string;
  startMs: number;
  durationMs: number;
  easingId: string;
  params: unknown;
  fallbackId: string;
 }[];
}
```
Validación en etapas: envelope, límites de tamaño y profundidad, esquema discriminado de params por primitiveId, resolución de slots, rangos finitos, conflictos de canal, presupuesto, preferencias y compatibilidad. IDs únicos; generación monotónica por scope. Rechazar propiedades desconocidas en contratos cerrados. No aceptar selectores DOM arbitrarios, scripts, CSS remoto, funciones, URLs libres ni referencias a objetos del runtime. El catálogo registra operadores puros y adaptadores locales auditables. Canonicalizar antes de hash; distinguir hash de plan de firma/autorización. Un hash no concede permisos.
Ejemplo: title.rename → slot title.text → replace.crossfade → 220ms → gentle → swap. El texto nuevo procede del plan semántico, no de params de movimiento.
Versionado: negociación explícita de capacidades; versión incompatible degrada a estático. No migrar silenciosamente semántica desconocida. Conservar razón de rechazo sin datos privados.
