# RepresentationPlan v0 — contrato propuesto
```ts
type RepresentationPlan = {
 schemaVersion: 1;
 policyVersion: string;
 messageId: string;
 revision: number;
 blocks: readonly {
  id: string;
  kind: string;
  dataRefs: readonly string[];
  props: unknown;
  fallbackKind: string;
  reasonCodes: readonly string[];
  motionIntent?: string;
 }[];
}
```
kind y fallbackKind deben resolverse en catálogo cerrado; props se valida con esquema discriminado por kind; referencias deben pertenecer al contexto autorizado. Validar tamaño, profundidad, unicidad, ausencia de ciclos y compatibilidad de patches. Prohibir código arbitrario y URLs no validadas. No confiar en etiquetas de autorización propuestas por modelo.
Acciones: descriptor de capacidad, parámetros tipados, contexto causal, estado de autorización resuelto por padre. Interacción local no equivale a efecto externo. Presenter emite plan; IAMotion recibe slots visuales y motionIntent validado, no permisos ni datos innecesarios. Versiones incompatibles degradan a texto seguro. No es API existente.
