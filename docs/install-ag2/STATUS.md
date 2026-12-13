# AG2 — instalación efectiva (2026-12-13)
Estado: NO DONE. Fase 1 exclusivamente.
## Trabajo acumulado
Hijo: 96797e7 empaquetado con consumidor aislado; cb5bae9 política pnpm; da26caa exports; ac22f7a extremos exactos de interpolación.
Padre: 44e3035 instalador; cfc760a adaptador C8; d4cc7f1 pruebas; 9c367a2 CI; 243a522 aislamiento; 90e0411, ab3322a, be596db actualizaciones de pin.
Evidencia positiva: https://github.com/uniscrolliabrain-cloud/agente/actions/runs/49114456640 — compilación, suite del hijo, instalación temporal real en padre y tests del adaptador simulado.
Artefacto: 16676905174. No equivale a instalación persistente.
## Mandato actualizado
Padre cdcf51c: CI persiste tarball, manifest de procedencia, package.json y lockfile en rama de campaña únicamente, sin force push; ejecución aún no verificada.
Convergencia: 243 commits por delante de main en inspección actual. C8 exige pin, digest y verificación de artefacto; package-tools transmite cancelación y resultado explícito.
## Pendientes obligatorios
Verificar commit persistente y checkout limpio, conectar bootstrap real al registro y ejecutores, resolver activo autorizado desde empresa compilada; probar capacidad real mediante runtime gobernado, receipt y eventos nativos. La compilación pura actualmente no produce receipt de efecto; no inventar escritura ni receipt. Resolver persistencia del artefacto en puerto nativo antes de declarar efecto. PR a convergencia con CI; no sobrescribir cambios concurrentes. No ampliar familias de capacidades ni fase 2.
