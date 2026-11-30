# Contrato de primitivas

Propuesta de esquema, no API existente.

```ts
type MotionPrimitive = {
 id: string; version: number;
 target: "grapheme"|"word"|"line"|"block"|"label"|"component";
 intent: string;
 durationMs: number; delayMs: number;
 easingId: string;
 properties: readonly string[];
 interruption: "settle"|"cancel"|"retarget";
 fallbackId: string;
 layoutRisk: "none"|"paint"|"layout";
}
```

El catálogo es cerrado por versión. Validar identificadores, rangos, propiedades permitidas y compatibilidad del destino. Resolver preferencias de movimiento antes de compilar. No admitir JS, CSS arbitrario ni callbacks remotos. El renderer recibe parámetros normalizados.

Conflictos: dos pistas que escriben la misma propiedad requieren composición explícita o exclusión; prioridad semántica vence a decoración; un cambio de geometría durante selección se aplaza o se materializa sin transición. El scheduler no debe bloquear publicación por esperar el fin de una animación.

Pruebas: contrato inválido, fuente sin eje variable, texto árabe, emoji compuesto, cambio de tamaño, cancelación, reduced motion, contraste, selección y copia, actualización durante animación. Verificar identidad y contenido final exactos.
