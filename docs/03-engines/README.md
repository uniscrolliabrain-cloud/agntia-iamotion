# Motores
Mapa de familias exportadas por [src/index.ts](../../src/index.ts). La API efectiva reside en los tipos y esquemas de cada módulo.

| Familia | Fuente bajo src/ | Función |
|---|---|---|
| Activos y RAG | factory/assets/ | Catálogo, ontología, evidencia, retrieval, contexto |
| Comportamientos | factory/behaviors/ | Gramática, candidatos, sampler |
| Gráficos | factory/graphics/ | Composición, layout, texto, datos, cues, recetas |
| Materiales | factory/materials/ | Superficie, contraste, óptica y ambiente |
| Geometría | factory/graphics/annular-mesh.ts, organic-mesh.ts, analytics-sculpture.ts | Mallas y representación volumétrica |
| Partículas | factory/graphics/particles/ | Simulación, layout, interacción, campo orgánico |
| Física | factory/graphics/spring-dynamics.ts | Resorte analítico amortiguado |
| Render | factory/renderers/ | Recetas Blender y exportación |
| Cine | factory/graphics/cinematic-sequence.ts | Secuencias y muestreo de cámaras |
| Espacio | factory/spatial/ | Topografía, navegación, museo, constructor, fractales, aprendizaje |
| Experiencia | factory/spatial/experience-*.ts | Director, mixer, grabación y runtime |
| Instrumentos | factory/spatial/instrument-composition.ts, visual-modulation.ts, visual-reactivity.ts | Capas, señales y eventos |
| Edición | sdk/non-destructive-runtime.ts, visual-edit-runtime.ts, motion-document.ts | Revisiones y edición |
| Grafo | factory/graphics/composition-graph.ts, composition-modulation.ts, optical-compositor.ts | Dependencias, restricciones, señales y mezcla |
| Sesiones | sdk/composition-session.ts, aesthetic-session.ts, studio-project-session.ts | Coordinación de planes y recursos |
| Adaptadores | sdk/visual-presenter.ts, geometry-target.ts | Aplicación reversible al cliente |

Registro consultable: [capability-registry](../../src/sdk/capability-registry.ts). Una entrada registrada no equivale a certificación. No confundir demostración sintética con producto integrado.

## Referencia técnica
- [Índice de 100 referencias públicas](MODULES.md)
- [Contratos y fronteras](CONTRACTS.md)
- [Rutas de composición](RECIPES.md)
