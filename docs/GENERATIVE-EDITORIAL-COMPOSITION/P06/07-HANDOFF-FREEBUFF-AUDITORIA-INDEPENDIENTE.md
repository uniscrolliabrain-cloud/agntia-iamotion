# MISIÓN — Auditoría y certificación independiente de TYPO-MOTION

## 1. Repositorio y alcance

- Repositorio: `uniscrolliabrain-cloud/agntia-iamotion`
- Rama candidata: `TYPO-MOTION`
- Rama de referencia: `main`
- Repositorio padre: `uniscrolliabrain-cloud/agente`

Tu misión es ejecutar una auditoría técnica exhaustiva de la rama TYPO-MOTION, determinar su estado real y evaluar si está preparada para integrarse en main.

**Eres exclusivamente auditor y certificador. No eres implementador.**

## 2. Restricciones absolutas

- No modificar código fuente, tests, fixtures, contratos ni configuraciones.
- No corregir errores aunque sean triviales.
- No modificar package.json ni lockfiles.
- No crear commits ni hacer push.
- No hacer merge, rebase ni eliminar ramas.
- No modificar el repositorio padre.
- No desplegar nada.
- No acceder a secretos ni credenciales de producción.
- No alterar el entorno operativo de Agntia Code.
- Trabajar sobre un checkout aislado. Los artefactos generados por instalación, compilación y pruebas son admisibles, pero no deben alterar archivos versionados.

Si encuentras un error, diagnostícalo y documenta la corrección propuesta sin aplicarla.

## 3. Contexto arquitectónico

TYPO-MOTION desarrolla un motor de composición generativa y renderizado cinematográfico para AgntiaPro.

Incluye:

- Tipografía cinética y streaming.
- Coreografías multipista.
- Renderizado dual: Live Arrival y Cinematic Scroll.
- Campo perceptivo del viewport.
- Construcción y deconstrucción visual reversible.
- Templates precompilados y versionados.
- Scheduler y arbitraje de animaciones.
- Studio de dirección artística.
- Composición editorial generativa GECE.
- Enriquecimiento posterior a la respuesta.
- Reutilización futura de componentes de los workspaces empresariales.

No confundas las capacidades documentadas o planificadas con las efectivamente implementadas.

IAMotion gobierna la expresión visual. Presenter gobierna la representación semántica. Kernel y Runtime conservan la autoridad sobre las operaciones empresariales.

## 4. Documentación prioritaria

Lee el README del repositorio y especialmente:

- `docs/GENERATIVE-TYPO-MOTION-UX/26-engineering/`
- `docs/GENERATIVE-TYPO-MOTION-UX/25-cinematic-generative-ux/C07-ingenieria/`
- `docs/GENERATIVE-EDITORIAL-COMPOSITION/E09/`
- `docs/GENERATIVE-EDITORIAL-COMPOSITION/P06/`

Utiliza los handoffs, matrices de patchsets y criterios de aceptación como referencia para la auditoría.

## 5. Fase A — Baseline reproducible

Registra:

- SHA exacto de main y TYPO-MOTION.
- Merge base.
- Commits ahead/behind.
- Estado inicial del checkout.
- Archivos añadidos, modificados y eliminados.
- Versiones de Node, pnpm y sistema operativo.
- Dependencias y requisitos de ejecución.
- Posibles conflictos de integración.

La última comparación conocida indicaba 275 commits por delante de main, ninguno por detrás y 254 archivos afectados. Verifica estas cifras, no las des por válidas automáticamente.

## 6. Fase B — Ejecución de pruebas

Inspecciona primero los scripts y después ejecuta, cuando sean aplicables:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test:conversation
pnpm test
pnpm pack --pack-destination /tmp
```

Ejecuta también los scripts de auditoría, lint y verificación existentes que sean pertinentes y no tengan efectos externos.

Revisa el workflow:

`.github/workflows/typo-motion-verification.yml`

Registra por comando:

- Comando exacto.
- SHA evaluado.
- Exit code.
- Duración.
- Número de pruebas ejecutadas.
- PASS, FAIL, SKIP y NOT_RUN.
- Errores completos relevantes.
- Causa probable y evidencia.

Si un comando falla, continúa con las verificaciones independientes que todavía puedan ejecutarse. No confundas pruebas bloqueadas con pruebas superadas.

## 7. Fase C — Diagnóstico diferencial

Ejecuta las verificaciones equivalentes sobre main utilizando otro checkout aislado.

Distingue:

- Fallos preexistentes en main.
- Regresiones introducidas por TYPO-MOTION.
- Errores de dependencias o entorno.
- Errores de compilación.
- Tests incorrectos.
- Defectos reales de implementación.
- Funcionalidades todavía no implementadas.

No atribuyas a TYPO-MOTION un fallo que ya existe en main sin demostrarlo.

## 8. Fase D — Auditoría del motor

Inspecciona exhaustivamente:

`src/factory/graphics/conversation/`

Y todos los tests:

`test/conversation-*.test.mjs`

Evalúa especialmente:

1. Contratos TypeScript y Zod.
2. Compilación determinista de partituras.
3. Detección de ciclos y conflictos entre pistas.
4. Límites temporales y cascadas.
5. Registro de templates y resolución exacta de versiones.
6. Inmutabilidad de artefactos precompilados.
7. Renderizado dual y transferencia de autoridad visual.
8. Interrupción, cancelación y generaciones obsoletas.
9. Scroll reversible.
10. Scheduler y trabajo fuera del viewport.
11. IntersectionObserver y ResizeObserver.
12. Limpieza de listeners, referencias y recursos.
13. Reduced motion y accesibilidad.
14. Arbitraje entre animaciones simultáneas.
15. Studio, publicación y previsualización.
16. Exportaciones y distribución del paquete.
17. Compatibilidad con los motores gráficos preexistentes.

Presta especial atención a los problemas de integración entre módulos desarrollados en distintos macroturnos.

## 9. Fase E — Navegador y rendimiento

Si existe infraestructura suficiente, ejecuta las pruebas reales disponibles en navegador.

Evalúa:

- Escenas de 3, 12, 40 y 128 elementos.
- Conversaciones largas.
- Llegada progresiva de contenido.
- Scroll rápido y reversible.
- Interrupciones durante animaciones.
- Cambios de viewport.
- Consumo de memoria.
- Coste por frame.
- Trabajo innecesario fuera de pantalla.
- Estabilidad visual.
- Latencia hasta contenido legible.
- Comportamiento con reduced motion.
- Conservación del foco y la interacción.

Los objetivos de rendimiento documentados son hipótesis hasta que existan mediciones.

Si no hay infraestructura suficiente, marca estas pruebas como NOT_RUN y explica qué falta. Puedes utilizar scripts diagnósticos temporales fuera del código versionado, sin modificar el repositorio.

## 10. Fase F — Consolidación de patchsets

Revisa los paquetes existentes:

- I00–I08
- A00–A08
- ST00–ST06
- G00–G13
- T01–T07
- P01–P06

Determina para cada uno:

- Qué está implementado.
- Qué está parcialmente implementado.
- Qué existe únicamente como especificación.
- Qué está probado.
- Qué está bloqueado.
- Qué dependencias tiene.
- Qué trabajo se solapa con otros patchsets.
- Qué debe completarse antes de integrar.
- Qué puede permanecer experimental después de integrar.

No generes una arquitectura alternativa ni propongas reescribir el sistema sin evidencia técnica que lo justifique.

## 11. Fase G — Certificación para integración en main

Emite veredictos independientes para:

- Compilación.
- Regresión respecto a main.
- Motor determinista.
- Renderizado en navegador.
- Rendimiento.
- Accesibilidad.
- Distribución del paquete.
- Integración futura con agente.
- Preparación para merge.

Utiliza:

- **GO:** evidencia suficiente y criterios satisfechos.
- **GO_CONDITIONAL:** integración admisible bajo condiciones explícitas y verificables.
- **NO_GO:** defectos o riesgos bloqueantes.
- **NOT_CERTIFIED:** evidencia insuficiente.

Distingue entre la posibilidad de integrar una infraestructura experimental aislada y la certificación de todas sus capacidades para producción.

No ejecutes el merge.

## 12. Entregable final

Devuelve un único informe técnico consolidado que incluya:

1. Resumen ejecutivo.
2. Baseline y SHAs.
3. Matriz completa de comandos y resultados.
4. Comparación diferencial con main.
5. Inventario de capacidades realmente implementadas.
6. Hallazgos clasificados como P0, P1, P2 y P3.
7. Rutas exactas, líneas y evidencia de cada defecto.
8. Causa raíz probable.
9. Propuesta de corrección sin aplicar.
10. Patchsets de remediación ordenados por dependencias.
11. Estimación de macroturnos necesarios.
12. Veredicto de integración.
13. Handoff para el agente implementador.
14. Comprobación final de que ningún archivo versionado ha sido modificado.

Trabaja con autonomía y profundidad. No entregues pequeños informes intermedios ni solicites confirmación para cada prueba de solo lectura.

El objetivo es obtener evidencia suficiente para que otro agente pueda corregir los defectos, certificar TYPO-MOTION e integrarla en main sin desperdiciar el trabajo anterior.

**No cierres las posibilidades de dirección artística ni de orquestación creativa. Certifica la infraestructura que las sostiene.**
