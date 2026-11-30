# M08 — Gramática de coreografías semánticas
Especificación propuesta, fase 1 determinista. Una coreografía vincula un evento semántico autorizado a un conjunto finito de pistas visuales. No genera hechos ni decisiones empresariales.
## Taxonomía
Entrada: reveal de párrafo, aparición de evidencia, inserción de tarjeta, apertura de inspector.
Actualización: sustitución de título, actualización de KPI, incorporación de fila, corrección explícita.
Actividad: espera de respuesta, recepción incremental, ejecución observada, aprobación pendiente.
Terminal: confirmado, rechazado, fallido, cancelado, resultado desconocido. Cada uno conserva etiqueta textual; desconocido no equivale a fallo.
Interacción: foco, selección, expansión, navegación, edición, validación local.
Ambiental: respiración, gradiente, partículas; subordinada a lectura y rendimiento.
## Operadores
sequence(A,B), parallel(A,B), offset(A,ms), stagger(group,step,budget), gate(predicate,A), fallback(A,B), cancel(scope), settle(scope). Predicados cerrados sobre estado observable; no eval ni código remoto. Compilar DAG acíclico con orden estable. Un gate de estado externo espera evento real, no un temporizador que simule éxito.
## Ejemplo de respuesta
Commit de introducción → aparición de evidencia cuando datos mínimos válidos → interpretación cuando disponible. Las flechas expresan dependencias semánticas, no obligación de esperar animaciones. Si la interpretación llega antes, conservar orden causal o publicar en bloque independiente según contrato. La información crítica tiene publicación inmediata.
