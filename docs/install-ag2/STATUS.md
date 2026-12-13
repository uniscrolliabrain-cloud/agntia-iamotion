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

## Avance siguiente
CI https://github.com/uniscrolliabrain-cloud/agente/actions/runs/49115262675 verde; verificado package.json y vendor/iamotion-release.json en rama padre. SHA256 fe5814cf62ae64e03f18042eb5d55617d545d04f2abf017b6dd7202e9420e764. Padre 958d600 prueba de SDK real mediante packageExecutorTool con resolver sintético, no prueba de kernel. Padre 6f35088 CI limpio con lockfile congelado, digest fijo, tests y build:server; aún pendiente de resultado. Se retiraron permisos de escritura del CI. Bootstrap real localizado en EngineService constructor, pero falta resolución de activo desde empresa compilada y persistencia de resultado mediante mecanismo nativo. NO DONE.

## Certificación checkout limpio
Run 49115623131: integridad vendor, pnpm frozen-lockfile y pruebas del SDK real y adaptador PASS. build:server falla exclusivamente en iamotion-real.test.ts:25-26 TS18046 (resultado unknown). Padre 55adb64 añade estrechamiento de tipos sin relajar assertions. Pendiente nueva ejecución. No demuestra aún bootstrap, kernel, receipt, eventos ni convergencia.

## Realineación supervisor
Patrón y handoff: agente/repo-hijo/docs/repo-hijo. Nueva rama padre campaign/install-ag2-iamotion-main desde 253b17a7; commit 7d85db0 trasplanta exclusivamente SDK, dependencia, lock y adaptador/tests, movidos a tests/capacidades. Se conserva rama previa. Sin modificar app/service/index ni contratos compartidos. Pendiente montaje común AG1 (capability-installations.ts no existe en main inspeccionado), CI y PR a main. Capacidad pura sin efecto ficticio. NO DONE.
