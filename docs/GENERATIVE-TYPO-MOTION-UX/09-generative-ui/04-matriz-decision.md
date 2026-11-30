# Matriz de decisión por tarea
| Tarea | Candidato | Requisitos | Rechazo/fallback |
|---|---|---|---|
| comparar categorías | barras/tabla | métrica homogénea | unidades incompatibles → tabla separada |
| evolución | línea | eje temporal ordenado | fecha ausente → tabla |
| distribución | histograma | observaciones o bins válidos | muestra desconocida → texto |
| correlación | dispersión | pares numéricos | no afirmar causalidad |
| proporciones | barras apiladas | total y partes compatibles | denominador desconocido → tabla |
| dependencias | DAG | nodos/aristas | ciclos → grafo o explicación |
| proceso | flujo | pasos y relaciones | secuencia incierta → lista |
| progreso real | timeline | eventos autorizados | sin eventos → estado desconocido |
| geografía | mapa | localizadores válidos | sin coordenadas fiables → texto |
| presupuesto | simulador | fórmula y supuestos | fórmula ausente → tabla |
| configuración | formulario | esquema y restricciones | acción no autorizada → lectura |
| aprobación | tarjeta operativa | solicitud y actor autorizado | vencida → estado no accionable |
| documentos | colección | referencias y acceso | sin acceso → metadatos permitidos |
| indicadores | dashboard | métricas y ventanas coherentes | datos insuficientes → resumen |
## Reglas transversales
No duplicar toda la prosa en componentes. No introducir gráficos decorativos. No usar mapas para entidades sin dimensión espacial relevante. No confundir proyección con observación. No usar porcentajes sin denominador. No inventar imágenes, citas, ratings ni resultados de herramientas.
