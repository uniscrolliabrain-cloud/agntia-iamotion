# Patchsets IAMotion — propuesta granular
Rutas candidatas, no existentes verificadas. Antes de editar, localizar módulos equivalentes y adaptar sin duplicación.
| ID | Cambio | Dependencia | Gate |
|---|---|---|---|
| TM-I00 | inventario exports, catálogo, compilador y tests; fijar HEAD | ninguna | mapa de símbolos y propietarios |
| TM-I01 | contratos MotionPlan y primitive registry; src/typo-motion/contracts/ candidato | I00 | esquemas negativos y compatibilidad |
| TM-I02 | curvas, interpolación y reloj virtual | I01 | extremos, determinismo, NaN |
| TM-I03 | compilador DAG y conflictos | I02 | ciclos, deadlines, hash |
| TM-I04 | scheduler, cancelación, generaciones | I03 | reloj virtual y replay |
| TM-I05 | adaptador browser y fallback estático | I04 | navegador, reduced motion |
| TM-I06 | catálogo mínimo reveal/replace/emphasis/activity | I05 | referencias y fixtures |
| TM-I07 | quality governor y telemetría local | I05 | degradación y limpieza |
| TM-I08 | exports y artefacto reproducible | I06,I07 | build, typecheck, test, consumidor Vite 5 |
Cada patchset: cambios acotados, tests junto al código, rollback por revert, sin refactor transversal. No implementar las 64 variantes antes de validar núcleo. Gate existente confirmado en package.json: pnpm build, pnpm typecheck, pnpm test. No ejecutados aquí.
