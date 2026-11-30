# Patrones operativos iniciales
Valores candidatos no certificados.
| Patrón | Disparador | Pistas | Fallback |
|---|---|---|---|
| answer.open | primer bloque estable | opacity 120–180ms | instant |
| evidence.attach | evidencia validada | opacity 160ms | static |
| title.rename | título comprometido | crossfade 180–250ms | swap |
| metric.update | dato revisado | énfasis 180ms; valor final inmediato | static |
| table.append | fila válida | opacity 100ms por lote | append |
| approval.request | solicitud autorizada | énfasis breve no repetitivo | label |
| activity.wait | estado pendiente real | indicador indeterminado | texto |
| execution.confirm | evidencia confirmada | énfasis 150ms | label |
| execution.unknown | resultado incierto | sin celebración | texto explícito |
| response.cancel | cancelación | cancelar decoración | contenido parcial |
| inspector.expand | interacción local | geometría 180–300ms | instant |
| correction.apply | revisión explícita | marcador de cambio | texto corregido |
Cada patrón declara trigger, precondiciones, scope, presupuesto, política de interrupción, alternativa accesible y pruebas. No usar progreso porcentual sin métrica real. No reproducir celebraciones durante replay.
