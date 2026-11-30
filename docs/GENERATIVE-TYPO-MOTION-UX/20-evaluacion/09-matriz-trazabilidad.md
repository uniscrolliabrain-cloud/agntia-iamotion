# Matriz de trazabilidad
| Requisito | Diseño | Patchset candidato | Evidencia requerida |
|---|---|---|---|
| integridad Unicode | M05 parser | A01 | fuzz particiones UTF8/graphemes |
| publicación estable | M05 buffer | A02 | reloj virtual, gaps y cancelación |
| fidelidad representacional | M06 | A03 | fixtures datos incompletos y unidades |
| foco y scroll | M07 | A04 | E2E teclado y anclas |
| curvas finitas | M04 | I02 | propiedades matemáticas |
| DAG determinista | M04/M08 | I03 | ciclos, conflictos, deadlines |
| cancelación visual | M08 | I04 | generaciones y suspensión |
| accesibilidad | M09 | I05,A04 | reduced motion, lector y teclado |
| catálogo mínimo | M10 | I06 | referencias y fixtures |
| degradación | M09 | I07 | benchmark y limpieza |
| distribución | M11 | I08,A05 | artefacto y build consumidor |
| autoridad operativa | M09/M11 | A07 | recibos reales, unknown, permisos |
| laboratorio | M11 | A06 | escenarios sintéticos |
| rollout | M11 | A08 | gate padre y aceptación |
Todos pendientes de evidencia ejecutada. I00/A00 deben resolver rutas, owners y símbolos reales antes de fijar diffs. La matriz no sustituye tests ni certifica código existente.
