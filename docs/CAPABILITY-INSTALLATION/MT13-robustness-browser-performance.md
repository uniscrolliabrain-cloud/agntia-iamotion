# MT13 — Robustez, navegador real y perfil de rendimiento
2026-12-12 UTC. Base 053ecf92feaa75c462308d1c7ed4efe808c869f6. Código e0301c606e66c0cb009117b5a3429fb860ed262f y SHA probado d618d17b62e57145f9f399146d9caf34b8d4eb9c. Rama TYPO-MOTION. Estado LOCAL_IMPLEMENTED / CI_GREEN / CHROMIUM_FIXTURE_PASS / HOST_PENDING.
## Fronteras reforzadas
- candidate.mjs: distingue validación de salida de entrada; presupuesto previo a serializar strings, claves y arrays grandes; verificación de marca/estado de AbortSignal mediante getter intrínseco, sin invocar getters propios del objeto recibido. Contexto no es autorización ni permite cancelar cómputo síncrono a mitad.
- Identidad npm y versión exactas @agntia/motion 0.0.1-alpha.0; permisos no vacíos ni duplicados. Manifiesto debe ser explícito y normalizado sin diferencias por el validador real del padre; rechaza stripping, defaults silenciosos y discrepancias entre manifest/capabilities. Validador inyectado es dependencia de confianza, no mecanismo de autorización; MT14 debe mantener identidad/versión sincronizadas y preparar contrato de entrega. No se toca padre ni registro.
- Cinco tests C8 añadidos: metadatos/identidad, AbortSignal adulterado, ciclos/límites, seis familias a 128 slots en cuatro presupuestos, cadena de 128 cues determinista. 15/15 consumidor. Adaptador sigue source-only fuera del tarball.
## Gate Chromium
- lab/conversation-browser-fixture.html, lab/scripts/verify-conversation-browser.{mjs,sh}: Vite local, playwright-core@1.56.1 instalado aislado sin scripts, Chrome preinstalado en runner. No nuevas dependencias/lock del producto. Chromium 158.0.8127.88, fixture sintético con DOM real: arrival settle, discovery/reverse scroll, texto visible, foco/draft/selección, parada de RAF, reduced motion, stale generation/dispose; sin page errors. Gate PASS en CI.
- No prueba navegador físico móvil, lector de pantalla, selección de texto libre, nested roots, tall slots, callbacks stale de observer, todo el DOM o integración real de workspaces. No afirmar WCAG.
## Perfil sintético Node
lab/scripts/profile-conversation.mjs: 5 calentamientos, 30 compilaciones por cardinalidad, tick sparse 0..400ms cada16ms. No assertion de tiempo, ni budget C11 declarado cumplido.
|Slots|Compile P50 ms|Compile P95 ms|Tick P95 ms|
|---:|---:|---:|---:|
|3|0.049|0.136|0.050|
|12|0.085|0.159|0.030|
|40|0.151|0.430|0.094|
|128|0.210|0.549|0.058|
Una ejecución CI Node24, fixture editorial, no heap/layout/render/transporte/latencia E2E; no extrapolar SLA. Presupuestos CPU/memoria y reproducibilidad integral siguen pendientes.
## CI
[TYPO-MOTION verification](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/48998383421), job 150708943655 completed/success: frozen install, typecheck, conversación 86/86, general 221/221 (incluye 86), pack, checkout padre y consumidor 15/15, perfil y Chromium PASS. 0 fallos/skip. SHA256 tarball ab42b2671988b05c387b1b3a6e472797b5c310147644e8041577e0ea6b05fe12, mismo hash observado en MT12 (no cambios al motor empaquetado en MT13; no gate reproducibilidad formal). [Verify](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/48998383439), job 150708943884 completed/success en todas las etapas. 236 casos distintos general+consumer, más gate Chromium. Evidencia del código, no push documental posterior.
## Ledger
MT01–13 entregados; MT14 NEXT SDK/Agntia Code/A08 handoff y empaquetado candidato. Pendientes: auditor independiente, pruebas reales host C1/C5 dos tenants/PDP/claim/receipt/rollback, manifest aprobado, integración Presenter y workspace real P06/05, accesibilidad y rendimiento E2E, transporte, release reproducible. No certificar producción, activar, registrar ni desplegar. Padre/main intactos.
