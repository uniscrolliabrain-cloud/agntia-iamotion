# Patchsets padre — propuesta condicionada
No ejecutar hasta reconciliar campañas VIVA, AGNTES, FRACTAL y CODE con responsables. Inventariar Presenter real, transporte y contratos AG-UI antes de fijar rutas.
| ID | Cambio | Dependencia | Gate |
|---|---|---|---|
| TM-A00 | localizar rutas y owners, fijar HEAD, matriz de colisiones | ninguna | handoff aprobado |
| TM-A01 | envelope y parser incremental adaptado al transporte existente | A00 | secuencias, Unicode, cancelación |
| TM-A02 | buffer semántico y commit scheduler | A01 | deadlines, backpressure |
| TM-A03 | catálogo representacional y selector mínimo | A02 | fidelidad y fallback |
| TM-A04 | reconciliación de bloques y estado local | A03 | foco, scroll, patches |
| TM-A05 | consumir artefacto IAMotion versionado | I08,A04 | build web y UI Lab |
| TM-A06 | laboratorio sintético con recetas y perfiles | A05 | fixtures visuales |
| TM-A07 | bridge de estados operativos reales | A04 | unknown/confirmed y permisos |
| TM-A08 | feature flag y rollout controlado | A06,A07 | gate padre y aceptación |
No crear segundo bus, runtime, autorización o transporte paralelo. No sustituir chat actual antes de validar adaptador. Comandos existentes: pnpm gate, pnpm --filter @agente/web build, pnpm --filter @agente/ui-lab typecheck. Confirmar scripts en HEAD de ejecución.
