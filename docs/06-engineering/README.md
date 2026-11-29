# Ingeniería
Usar Node 24 y pnpm 11.25.0 (CI observado). Desde raíz:
```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm build
pnpm build:knowledge
pnpm test
pnpm build:demo
pnpm verify:install
pnpm verify:capabilities
pnpm audit:library
pnpm smoke:pipeline
```
Pruebas canónicas en tests/**/*.test.mjs. Copias de recuperación no se ejecutan. Evidencia: [Verify 46252032132](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/46252032132), head d49d1c99, 217/217, build y pipeline sintético verdes, 46 capacidades generadas. Ocho entradas añadidas después; validar nuevamente. No extender resultados a commits posteriores.

Gates: contratos y autoridad; determinismo y rollback; paridad incremental; render y aceptación humana; rendimiento; instalación y compatibilidad. Cada entrega registra SHA, comando, resultado y límites. No certificar por existencia de código. No secretos, datos privados ni activos sin derechos. No force-push ni merge sin autorización. main publicada; campaign/visual-excellence-integration candidata.
