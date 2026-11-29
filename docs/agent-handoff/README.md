# Relevo IAMotion — M24.1 — 2026-11-29

## Punto de recuperación
Repositorio uniscrolliabrain-cloud/agntia-iamotion. Rama activa campaign/visual-excellence-integration. Snapshot de código e6b4ec0649ad5f17f394c7e6620a3297b1784afd, rama backup/iamotion-m24-1-20261129. No fusionar main ni modificar agente sin autorización. El snapshot es código publicado, no certificación de calidad. Continuar consolidación C1, no ampliar motores.

## Mandato del fundador
Construir ingeniería visual real, no una colección de demos ni documentación interminable. Agntia estética propia: cerámica volumétrica, marfil, violeta, oro champán, luz suave, papel editorial, tipografía Fraunces/Manrope. Las interfaces actuales son referencia de identidad, no techo de calidad. Glassmorphism y partículas permitidos selectivamente; evitar abuso, no prohibir capacidad. Infográficos vivos con volumen, deformación, datos y movimiento; iconos vivos; texto cinemático; presentaciones; navegación espacial como museo interactivo de la empresa. La mesa DJ es instrumento de autoría, no prioridad actual. Congelar UI y avanzar runtime. El agente propone recetas; ejecución determinista, autorizada y verificable. No duplicar kernel/cognición de Agente. Fase 1 fábrica visual; fase 2 inteligencia multisensorial multi-tenant futura, no implementar aún.

## Lectura obligatoria
AGENTS.md, CODEX-START.md, knowledge/agntia-aesthetic/, docs/01-motion-factory/, docs/aesthetic-engineering/, src/index.ts, package.json, tests/. Contrastar código real antes de asumir que una capacidad está integrada. El trabajo de Codex y del otro agente está en la rama conjunta; no sobrescribir sus aportaciones.

## Mapa de motores
- Biblioteca visual: library/catalog, cards, taxonomy; procedencia y derechos pendientes. No promover assets automáticamente.
- Materiales: surface, contrast, optical-layer, ambient-field (verificar presencia en rama conjunta; si falta, recuperar selectivamente desde campaign/agntia-aesthetic-engineering).
- Geometría: annular-mesh, organic-mesh, analytics-sculpture, organic-field, Blender sculpture; comprobar presencia y recuperar faltantes sin sustituir código mejor. No asumir que todos los módulos de la rama estética fueron transferidos.
- Spatial: topography/navigation, architecture, constructor y constructor-transition, fractal-composition/navigation/patterns, meta-catalog/meta-view, exhibit-catalog, automation-sculpture, process-installation. Representan espacios, entidades, relaciones, recetas y navegación; autoridad de referencias y alcance. Museo es interfaz funcional, no metaverso decorativo.
- Learning: learning-tour, learning-sandbox, learning-session; recorridos, experimentos sintéticos, repaso espaciado. No datos reales sin autorización.
- Experience: immersive-experience, experience-director, experience-mixer, mixer-editor, experience-recording, mixer-presets, instrument-composition, visual-modulation, visual-reactivity, experience-runtime. Director con reloj explícito; siete canales; presets; capas; DAG de señales; eventos con cooldown y deduplicación; grabación y replay.
- SDK: capability-registry, capability-audit, living-skill, visual-presenter, geometry-target, studio-project-session. Adaptadores, capacidades, contratos y registro de edición. No confundir registro con certificación.
- M22: non-destructive-runtime conserva original, pila ordenada, revisión, transacciones, historial limitado 256, validación final opcional; visual-edit-runtime aporta transformaciones, material, visibilidad, profundidad.
- M23.1–3: composition-graph valida DAG, recursos, jerarquía, máscaras, pose mundial, límites; caché de pose por nodo, invalidación transitiva, revisiones. Restricciones anchor/align/distance/orbit/face en orden declarado. Cambios topológicos recompilan todo.
- M23.4: optical-compositor mezcla RGBA lineal, seis modos, cobertura/inversión de máscara, grupos aislados. Es referencia matemática por muestra, no GPU ni imagen completa.
- M23.5: composition-modulation reutiliza visual-modulation, mide distancia y propiedades de escena base, vincula señales a transformaciones/opacidad. No feedback dinámico aún.
- M23.6: composition-session conecta pila no destructiva, grafo, modulación y óptica; commit/sample/snapshot/dispose. Opacidad local y visibilidad heredada en capas. No caché incremental efectiva en sesión aún.
- M24.1: spring-dynamics solución analítica de oscilador amortiguado 3D, regímenes sub/crítico/sobre, retarget con continuidad, reducedMotion. Sin colisiones ni cuerpos acoplados.

## Plan anterior (aplazado por decisión del fundador)
M24.2 deformación elástica de mallas: inspeccionar geometrías existentes; buffers tipados, topología inmutable, desplazamiento local, recuperación elástica, normales, límites, determinismo, pruebas de malla degenerada y continuidad. No crear UI. M24.3 morphing volumétrico; M24.4 fuerzas/partículas; M24.5 membranas; M24.6 colisiones; M24.7 ensamblaje/desintegración; M24.8 geometría por datos; M24.9 integración temporal; M24.10 adaptadores Blender/Three. M25 óptica GPU; M26 coreografía espacial; M27 cine temporal; M28 compilador/recetas/capacidades; M29 optimización; M30 convergencia SDK.

## Gates y deuda
No se ejecutaron las pruebas nuevas desde este chat. No afirmar build verde. Leer scripts reales, instalar lockfile congelado, typecheck/build/test, revisar exports y registro, pruebas de integración, renders y aceptación humana. Verificar que tests importan la ruta dist correcta. Detectar módulos de rama estética no transferidos. Resolver mediciones dinámicas por etapas sin ciclos, caché de sesión, máscaras geométricas, integración GPU, presupuesto de recursos, aislamiento tenant host, y persistencia. No prometer calidad visual sin render. Mantener fuente canónica en src, copias docs solo recuperación. Actualizar este checkpoint tras cada macroturno. No exponer secretos ni publicar recursos sin derechos. Priorizar código y pruebas, no reescribir arquitectura por gusto.

## Decisión vigente — congelación de capacidades
C1: build, typecheck, tests, SDK instalable y auditoría de capacidades. Workflow runtime-consolidation.yml. C2: corregir fallos reales, contratos, límites y rollback. C3: integración de motores existentes y paridad incremental. C4: fixtures visuales y aceptación humana. C5: rendimiento y empaquetado. No desarrollar nuevos motores sin necesidad demostrada. Snapshot docs verificado por lectura de SOURCE-COMMIT.txt; tests canónicos limitados a tests/**/*.test.mjs para evitar ejecutar duplicados de recuperación. CI publicado, resultado aún no verificado.

## C1 — evidencia CI
Verify run 46207098613, job 141172192334, PR merge 3e04aac (head 2c5a8c4eef0904ba11323e1f0ea3f495d0bf6200): instalación, typecheck, build, build:knowledge (46 capacidades), tests, build:demo, audit:library y pipeline sintético superados. No equivale a certificación visual ni a verificación del workflow separado runtime-consolidation. Continuar C2 contratos y límites, sin ampliar capacidades.

## C2 — endurecimiento contractual
Runtime no destructivo: validación inicial, presupuesto de parámetros en Zod, captura de callbacks, guardia de reentrada durante evaluación. Composition session: valida grafo antes de recorrer ancestros, exige correspondencia de jerarquía óptica y aplica opacidad de ancestros omitidos. Pruebas de regresión añadidas. CI de estos cambios pendiente. Los instrumentos siguen siendo callbacks confiables del host; no se garantiza rollback de efectos externos. Continuar C2 verificando CI y después C3 integración.
