# MT04 — Catálogo maestro de 100 elementos funcionales IAMotion
2026-12-10 UTC. Baseline TYPO-MOTION 19d33d628d8fc23ebbcc638c5a142931d8728713. MT01–03 son fuentes normativas de campaña. Catálogo objetivo consolidado, no transcripción literal del chat perdido ni inventario exhaustivo de todas las funciones del repositorio. Diez familias de diez elementos son una decisión editorial revisable. No 100 ejecutores, ni 100 IDs registrados.
## Convenciones y gates
IDs de catálogo IAM-001..100 son referencias documentales estables, NO IDs de C8. C=candidato de operación acotada invocable; P=primitiva local; I=infraestructura/estado local; R=receta; L=política/gate; H=operación o responsabilidad que necesita host; S=SOP compuesto propuesto. C puede ser descartado, combinado o reformulado por MT05/06 según IO, efectos, utilidad, permisos y coste; H no se exporta sin puerto aprobado. Default disabled; no capacidad de este catálogo certificada.
SRC=símbolo o implementación fuente observada (no PASS); PARTIAL=base material o integración parcial, deuda abierta; DESIGN=especificación, no implementación acreditada. Fuentes: F=src/factory; Q=src/factory/graphics/conversation; UX=docs/GENERATIVE-TYPO-MOTION-UX; E=docs/GENERATIVE-EDITORIAL-COMPOSITION; O2.6/O3.6=UX/26-engineering handoffs; MTxx=docs/CAPABILITY-INSTALLATION. Rutas de documentación apuntan a diseño, no a código. Dependencias numéricas son orden funcional propuesto, no grafo de imports ni contrato C8 final. Guion=no dependencia de catálogo obligatoria identificada.
Gate requerido por fila: T=validación de esquema/inputs/outputs y límites negativos; D=fixtures deterministas, serialización, límites y cancelación pertinente; B=navegador/percepción, reduced motion, foco, rendimiento y cleanup pertinentes; H=autorización host, dos tenants, efectos/recibos/claim/puertos y pruebas específicas; K=build/typecheck, tarball, contrato original fijado y consumidor limpio. Cada candidato C además requiere T+D+K y C1 del padre antes de activación. Gate primario no excluye los restantes que correspondan. NO_RUN para todos los gates de este MT. MT03 contiene evidencias de archivos de tests y CI roja.
## Resumen verificable
C=32; P=19; H=13; I=24; L=5; R=4; S=3. Total 100. SRC=73; PARTIAL=7; DESIGN=20. No contar SRC como tested. Validación estructural de esta tabla: 100 nombres únicos, IDs consecutivos, todas dependencias internas apuntan a IDs previos; no verifica código ni grafo real.

## 1. Tipografía cinética y streaming — MT07; I01/I02/I03/A01/A02
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-001 | Preparar texto gráfico | C | SRC | F/graphics/text.ts#prepareGraphicsText | — | T |
| IAM-002 | Compilar movimiento editorial | C | SRC | F/graphics/editorial-motion.ts#compileEditorialMotion | 001 | D |
| IAM-003 | Muestrear movimiento tipográfico | P | SRC | F/graphics/editorial-motion.ts#sampleEditorial | 002 | B |
| IAM-004 | Planificar comportamiento tipográfico | C | SRC | F/graphics/text-behavior.ts#planGraphicsTextBehavior | 001 | D |
| IAM-005 | Resolver fuente autorizada | H | SRC | F/graphics/fonts.ts#resolveGraphicsFont | 001 | H |
| IAM-006 | Segmentar y conservar grafemas en streaming | P | PARTIAL | UX/07-streaming/03-parser-incremental.md; F/graphics/editorial-motion.ts | 001 | D |
| IAM-007 | Buffer de llegada semántica | H | DESIGN | UX/07-streaming/04-buffer-scheduler.md; A02 | 006 | H |
| IAM-008 | Render incremental de slots estables | I | DESIGN | UX/07-streaming/05-renderer-incremental.md; A04 | 007 | B |
| IAM-009 | Planificar cascadas acotadas | P | SRC | Q/temporal-core.ts#planCascade | — | D |
| IAM-010 | Fallback texto legible sin ornamento | L | DESIGN | UX/16-accesibilidad/01-politica-universal.md; O3.6 | 001, 008 | B |

## 2. Composición editorial generativa — MT08; G01–G09/P01/P02/P04
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-011 | Validar proyecto de composición | C | SRC | F/graphics/composition.ts#validateCompositionProject | — | T |
| IAM-012 | Resolver layout gráfico | C | SRC | F/graphics/layout.ts#resolveGraphicsLayout | 011 | D |
| IAM-013 | Instanciar template conversacional base | C | SRC | Q/template-engine.ts#instantiateConversationTemplate | 009 | D |
| IAM-014 | Instanciar familia extendida | C | SRC | Q/extended-templates.ts#instantiateExtendedTemplate | 013 | D |
| IAM-015 | Compilar plan conversacional | C | SRC | Q/plan.ts#instantiateConversationPlan | 013 | D |
| IAM-016 | Compromiso editorial progresivo | I | DESIGN | E/E04/01-incremental-rendering.md; G04 | 008, 015 | B |
| IAM-017 | Gramática editorial semántica | R | DESIGN | E/E02/02-editorial-grammar.md; G05 | 011 | D |
| IAM-018 | Selección representacional acotada | H | DESIGN | E/E05/03-bounded-search.md; P04; Presenter | 017 | H |
| IAM-019 | Transformación preservando contenido | C | DESIGN | E/E06/01-transformation-algebra.md; G08 | 011, 015 | D |
| IAM-020 | Enriquecimiento post-respuesta revisionado | H | DESIGN | E/P01/02-patch-contract.md; P01 | 016, 019 | H |

## 3. Cinematografía y coreografías — MT09; I02/I03/I04/I06
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-021 | Compilar secuencia cinematográfica | C | SRC | F/graphics/cinematic-sequence.ts#compileCinematicSequence | — | D |
| IAM-022 | Muestrear fotograma cinematográfico | P | SRC | F/graphics/cinematic-sequence.ts#sampleCinematicFrame | 021 | D |
| IAM-023 | Compilar partitura conversacional | C | SRC | Q/score-compiler.ts#compileConversationScore | 009 | D |
| IAM-024 | Vincular pistas de comportamiento | C | SRC | F/graphics/behavior-tracks.ts#bindCompositionBehaviors | 011 | D |
| IAM-025 | Muestrear fotograma compuesto | P | SRC | F/graphics/behavior-tracks.ts#sampleCompositionFrame | 024 | D |
| IAM-026 | Expansión de comportamiento | C | SRC | F/behaviors/grammar.ts#expandBehavior | — | D |
| IAM-027 | Composición de comportamientos | C | SRC | F/behaviors/grammar.ts#composeBehaviors | 026 | D |
| IAM-028 | Planificar cues audiovisuales | C | SRC | F/graphics/cues.ts#planGraphicsCues | 021 | D |
| IAM-029 | Muestrear timeline de comportamiento | P | SRC | F/behaviors/sampler.ts#sampleBehaviorTimeline | 027 | D |
| IAM-030 | Renderizar secuencia por sink autorizado | H | SRC | F/graphics/cinematic-sequence.ts#renderCinematicFrames | 021, 022 | H |

## 4. Percepción y continuidad visual — MT09; I04/I05/I07/P03
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-031 | Campo perceptivo de viewport | P | SRC | Q/perceptual-core.ts#samplePerceptualField | — | B |
| IAM-032 | Orquestación de escenas y generaciones | I | SRC | Q/orchestrator.ts#createConversationOrchestrator | 023, 031 | B |
| IAM-033 | Renderizado dual Arrival/Discovery | I | SRC | Q/dual-rendering.ts#createDualRendering | 031, 032 | B |
| IAM-034 | Sesión cinematográfica conversacional | I | SRC | Q/session.ts#createConversationCinematicSession | 033 | B |
| IAM-035 | Adaptador navegador y observers | I | SRC | Q/browser-adapter.ts#createConversationBrowserAdapter | 034 | B |
| IAM-036 | Continuidad interbloque | P | SRC | Q/interblock.ts#planInterblockContinuity | 009, 023 | D |
| IAM-037 | Reloj de continuidad local | I | SRC | Q/continuity-clock.ts#createContinuityClock | 036 | B |
| IAM-038 | Arbitraje de canales y handoff gradual | L | PARTIAL | Q/orchestrator.ts; Q/dual-rendering.ts; O3.6 | 032, 033 | B |
| IAM-039 | Cache y scheduling disperso acotado | I | PARTIAL | Q/orchestrator.ts; Q/template-registry.ts; O2.6 | 032, 035 | B |
| IAM-040 | Conservación de foco y reduced motion | L | PARTIAL | Q/browser-adapter.ts; UX/16-accesibilidad/01-politica-universal.md | 035, 038 | B |

## 5. Interacción y navegación espacial — MT11; G08/P02/P03/P06
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-041 | Compilar coreografía espacial | C | SRC | F/graphics/spatial-choreography.ts#compileSpatialChoreography | — | D |
| IAM-042 | Muestrear transición espacial | P | SRC | F/graphics/spatial-choreography.ts#sampleSpatialChoreography | 041 | B |
| IAM-043 | Layout de tiles espaciales | C | SRC | F/graphics/spatial-layout.ts#layoutSpatialTiles | 012 | D |
| IAM-044 | Transición de tiles | I | SRC | F/graphics/spatial-layout.ts#SpatialTransition | 043 | B |
| IAM-045 | Marcador de cámara espacial | P | SRC | F/spatial/navigation.ts#spatialBookmark | — | D |
| IAM-046 | Interpolar cámara espacial | P | SRC | F/spatial/navigation.ts#interpolateSpatialCamera | 045 | B |
| IAM-047 | Nivel semántico por distancia | P | SRC | F/spatial/navigation.ts#spatialSemanticLevel | 045 | D |
| IAM-048 | Arbitraje de gestos y axis lock | I | DESIGN | E/P05/09-gesture-first-spatial-navigation.md; E/P06/02-technical-contracts.md | 040, 044 | B |
| IAM-049 | Recetas de navegación contextual | R | DESIGN | E/P02/01-navigation.md; E/P03/03-carousel-and-ribbon.md | 048 | B |
| IAM-050 | Superficies inline/expanded/workspace | H | DESIGN | E/P05/08-workspace-continuity.md; E/P06/05-workspace-component-reuse-mandate.md | 048, 049 | H |

## 6. Gráficos, datos y geometría — MT08/11; G01/G02/G10
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-051 | Validar formas | C | SRC | F/graphics/shapes.ts#validateShape | — | T |
| IAM-052 | Negociar morph de formas | C | SRC | F/graphics/shapes.ts#negotiateShapeMorph | 051 | D |
| IAM-053 | Serializar forma SVG | C | SRC | F/graphics/shapes.ts#serializeShapeSvg | 051 | T |
| IAM-054 | Preparar barras con dataset autorizado | H | SRC | F/graphics/data.ts#prepareBarChart | 011 | H |
| IAM-055 | Preparar escultura analítica autorizada | H | SRC | F/graphics/analytics-sculpture.ts#prepareRevenueSculpture | 054 | H |
| IAM-056 | Generar malla orgánica | C | SRC | F/graphics/organic-mesh.ts#buildOrganicMesh | — | D |
| IAM-057 | Generar malla anular | C | SRC | F/graphics/annular-mesh.ts#buildAnnularMesh | — | D |
| IAM-058 | Simular campo de partículas | I | SRC | F/graphics/particles/simulate.ts#ParticleField | — | B |
| IAM-059 | Layout y dibujo de partículas | P | SRC | F/graphics/particles/layout.ts#layoutParticles; F/graphics/particles/render.ts#drawParticleField | 058 | B |
| IAM-060 | Compilar receta de partículas | C | SRC | F/graphics/recipes.ts#compileParticleRecipe | 058 | D |

## 7. Materiales y dirección artística — MT12; I06/ST01/P05
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-061 | Compilar escena estética | C | SRC | F/graphics/aesthetic-runtime.ts#compileAestheticScene | — | D |
| IAM-062 | Muestrear escena estética | P | SRC | F/graphics/aesthetic-runtime.ts#sampleAestheticScene | 061 | B |
| IAM-063 | Resolver capas ópticas | C | SRC | F/materials/optical-layer.ts#resolveOpticalLayers | — | D |
| IAM-064 | Traducir pose óptica a CSS | P | SRC | F/materials/optical-layer.ts#opticalCss | 063 | B |
| IAM-065 | Material de superficie y transición | P | SRC | F/materials/surface.ts#surfaceTarget/sampleSurface/surfaceCss | — | B |
| IAM-066 | Gradiente vivo | P | SRC | F/graphics/spatial-choreography.ts#sampleLivingGradient | — | B |
| IAM-067 | Campo ambiental y blending | P | SRC | F/materials/ambient-field.ts#sampleAmbientField/blendAmbientFrames/ambientCss | — | B |
| IAM-068 | Presets estéticos conversacionales | R | SRC | Q/effects.ts#effectPresets | 023 | B |
| IAM-069 | Compilar y muestrear efecto ornamental | P | SRC | Q/effects.ts#compileConversationEffect/sampleConversationEffect | 068 | B |
| IAM-070 | Negociar compatibilidad de renderer | L | SRC | F/graphics/capabilities.ts#negotiateGraphicsRenderer | 061 | T |

## 8. Studio y autoría — MT10/12; ST01–ST06/G09/G11/P05
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-071 | Crear sesión estética local | I | SRC | src/sdk/aesthetic-session.ts#createAestheticSession | 021, 061 | B |
| IAM-072 | Crear documento Studio tipado | C | SRC | Q/studio.ts#createStudioDocument | 068 | T |
| IAM-073 | Autoría Studio y edición | I | SRC | Q/studio.ts#createConversationStudio | 072 | B |
| IAM-074 | Preview dual de Studio | I | SRC | Q/studio-preview.ts#mountStudioPreview | 034, 073 | B |
| IAM-075 | Compilar publicación local versionada | C | SRC | Q/studio-publication.ts#publishStudioTemplate | 072, 073 | D |
| IAM-076 | Registro de templates versionados | I | SRC | Q/template-registry.ts#createTemplateRegistry | 013, 075 | D |
| IAM-077 | Vincular artefacto precompilado | C | SRC | Q/precompiled-plan.ts#bindPrecompiledPlan | 076 | D |
| IAM-078 | Store revisionado de documento | I | SRC | src/sdk/motion-document.ts#createMotionDocumentStore | — | D |
| IAM-079 | Publicar artefacto durable autorizado | H | DESIGN | E/P05/05-library-and-distribution.md; O3.6 | 075, 078 | H |
| IAM-080 | Flujo de dirección artística y revisión | S | DESIGN | E/E08/05-studio-experiment-workflow.md; ST06 | 074, 079 | H |

## 9. Biblioteca visual y conocimiento — MT12/14; G07/G09/G11
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-081 | Catálogo visual y búsqueda | I | SRC | F/assets/catalog.ts#VisualCatalog | — | T |
| IAM-082 | Lectura de asset por manifest | H | SRC | src/sdk/visual-library.ts#readVisualAsset | 081 | H |
| IAM-083 | Compilar conocimiento RAG de assets | C | SRC | F/assets/rag-compiler.ts#compileRag | 081 | D |
| IAM-084 | Índice léxico scoped | I | SRC | F/assets/retrieval.ts#ScopedLexicalIndex | 083 | T |
| IAM-085 | Índice híbrido scoped | I | SRC | F/assets/hybrid-retrieval.ts#ScopedHybridIndex | 083, 084 | H |
| IAM-086 | Recuperar técnicas estéticas | C | SRC | F/graphics/aesthetic-runtime.ts#retrieveAestheticTechniques | 081 | D |
| IAM-087 | Compilar manual Living Skill | C | SRC | src/sdk/living-skill.ts#compileLivingSkill | 081 | T |
| IAM-088 | Catálogo de capacidades SDK y conocimiento | I | SRC | src/sdk/capability-registry.ts#capabilityRegistry/buildMotionKnowledge | 087 | T |
| IAM-089 | Biblioteca de recetas interactivas | R | DESIGN | E/P02/07-template-contract.md; 48 recetas candidatas | 076, 081 | D |
| IAM-090 | Flujo de propuesta visual mediante LLM | H | PARTIAL | src/llm/proposal-runner.ts (barrel); src/llm/port.ts; motion.spec.propose | 083, 086 | H |

## 10. Integración, gobernanza y calidad — MT06/13/14/15; I07/I08/A00–A08/G12/G13
| Ref | Elemento | Clase | Estado | Fuente / símbolo | Dep. | Gate |
|---|---|---|---|---|---|---|
| IAM-091 | Estado e inventario de integración legacy | I | SRC | src/contracts.ts#capabilityNames; src/integration/host.ts#integrationStatus | — | T |
| IAM-092 | Adaptación de operaciones legacy y puertos | H | PARTIAL | src/integration/local-api.ts#createLocalVisualApi; src/integration/host.ts#requireAuthority | 091 | H |
| IAM-093 | Paquete declarativo e identificación de artefactos | I | PARTIAL | campaign/agente-install-code-20261203:integration/agente-module/manifest.json | 091 | K |
| IAM-094 | Adaptador C8 exacto y validación IO | I | DESIGN | MT01; padre packages/domain/src/capability-package.ts | 093 | K |
| IAM-095 | Instalación/activación y rollback por A08 | H | DESIGN | MT02; padre C8/A08 | 094 | H |
| IAM-096 | Presupuestos y fallback de latencia Fast | L | DESIGN | UX/17-rendimiento/01-presupuestos-y-degradacion.md; C11 | 035, 039 | B |
| IAM-097 | Fixtures y trazas de laboratorio | I | SRC | Q/laboratory.ts#createConversationSpecimen/specimenScrollTrace | 031 | B |
| IAM-098 | Diagnóstico de gates y evidencias | C | DESIGN | UX/20-evaluacion/09-matriz-trazabilidad.md; MT03 | 097 | K |
| IAM-099 | SOP de revisión, empaquetado y entrega | S | DESIGN | MT02; O2.6; O3.6 | 093, 094, 098 | K |
| IAM-100 | SOP de certificación con aislamiento real | S | DESIGN | MT01 C1/C5/C8; Freebuff handoff; G12/G13 | 095, 096, 099 | H |

## Correspondencia explícita con los 12 IDs Living Skill
aesthetic.scene→061; aesthetic.sample→062; cinematic.sequence→021; cinematic.frame→022; spatial.compile→041; spatial.sample→042; spatial.gradient→066; composition.bind→024; composition.sample→025; optical.resolve→063; optical.css→064; aesthetic.session→071. Conservar IDs/revisiones y API actual, no migrar registros automáticamente. Seis acciones legacy: motion.status→091; motion.assets.read→082/092; motion.spec.propose→090/092; motion.preview.request→074/092; motion.render.request→030/092; motion.jobs.read→092. Son correspondencias funcionales, no autorización ni equivalencia C8. Las 48 recetas P02 son subcatálogo de 089 y 049, no añadir 48 ejecutores. Las 5 direcciones GECE y 52 patchsets son fuentes de trabajo, no registros de capacidad.
## Primera vertical recomendada para MT05/06
Evaluar IAM-023 (compileConversationScore), IAM-015 (instantiateConversationPlan) e IAM-041 (compileSpatialChoreography). Solo candidatos, no IDs finales; priorizar función pura con IO JSON, sin host, sin callbacks/maps/DOM, coste acotado. Revisar cuerpos y tests antes de escoger conjunto definitivo; si solapan, reducir. Separar compilación de score de plan y no registrar funciones redundantes. Ninguna operación H, proveedor LLM, asset externo, render sink ni publicación durable en primera vertical. Contrato padre y permisos los decide A08/PDP; no introducir bypass. Resolver TS2308 y política esbuild de MT03 antes de atribuir build/test PASS.
## Ledger
MT01 DONE_STATIC; MT02 DONE_STATIC; MT03 DELIVERED_STATIC_PARTIAL; MT04 CATALOG_DELIVERED_STATIC (100/100 referencias objetivo); MT05 NEXT contratos candidatos; MT06–15 PENDING. 0 C8 certificados, 0 registrados, 0 habilitados. B01 A08/C5; B02 divergencia/instalador; B03 Freebuff; B04 CI rojo; B05 port publicación; B06 cobertura legacy parcial. No se modificó código, padre, main ni ramas hermanas. Próximo: MT05 delimitar IO, efectos, cancelación, permisos pendientes y pruebas por candidato; documentar exclusiones y agrupaciones. No prometer cien endpoints ni convertir recetas en herramientas.
