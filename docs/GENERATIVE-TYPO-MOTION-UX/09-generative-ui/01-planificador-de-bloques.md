# Selección de bloques UX

## Estrategia híbrida
1. Preferir estructuras tipadas y datos de herramientas autorizadas.
2. Reconocer patrones sintácticos deterministas: tablas, listas, código, títulos.
3. Clasificar intención semántica: comparar, localizar, explorar, simular, aprobar, inspeccionar, planificar.
4. Generar candidatos de catálogo y validar requisitos de datos.
5. Aplicar restricciones duras: permisos, procedencia, accesibilidad, dispositivo, presupuesto temporal y compatibilidad.
6. Elegir candidato por utilidad contextual y coste; si hay empate o incertidumbre, preferir representación simple y reversible.

Puntuación propuesta: utilidad + fidelidad + legibilidad − coste cognitivo − latencia − inestabilidad. Los pesos deben calibrarse con pruebas; no constituyen una métrica validada. Los filtros duros preceden siempre a la puntuación.

## Matriz
Comparación homogénea → tabla; tendencia con series válidas → gráfico; entidades con imágenes pertinentes → fichas; proceso con dependencias → diagrama; proceso con estados reales → timeline; parámetros con función verificable → simulador; acción autorizada → formulario; datos insuficientes → texto. No inferir valores numéricos faltantes ni fabricar imágenes de evidencia.

## Compromiso progresivo
Los candidatos se construyen fuera del árbol visible. Reservar espacio únicamente cuando dimensiones y tipo sean razonablemente conocidos. Publicar un bloque al satisfacer su contrato mínimo. Si llega nueva información, actualizar por clave estable. No convertir retroactivamente párrafos ya leídos en tarjetas sin acción explícita o continuidad garantizada.

## Interacción
Las acciones se declaran por identificador de capacidad, esquema de entrada y referencia de contexto. El cliente no concede permisos. Validación y ejecución corresponden al sistema padre. Separar estado local de simulación de efectos empresariales reales.

## Frontera IAMotion
El planificador semántico pertenece a Presenter; IAMotion ofrece catálogo de comportamientos, compilación de timeline y adaptadores visuales. Este documento define interfaz conceptual, no autoriza duplicación ni implementación de fase 2.
