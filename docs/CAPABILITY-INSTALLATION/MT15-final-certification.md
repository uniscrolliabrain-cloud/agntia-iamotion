# MT15 — Cierre de campaña IAMotion / certificación técnica acotada
2026-12-12 UTC. Rama TYPO-MOTION. Baseline recuperación MT01 6a5ebc2c059dabd6386df5b6f645c138601d1a4d. SHA código/pack probado 9086cd3ff5a7e30f29537186cd08926411f84263; ledger documental 6f1ef8338da3d28f6212e7b555ea0a49e3567feb. Estado MT01–15 DELIVERED / LOCAL_CANDIDATE_GO / PRODUCTION_NO_GO. No cambios padre/main, no merge, deploy, registro ni activación.
## Evidencias finales
- [TYPO-MOTION verification](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/48999670672), job 150713120642 completed/success; [Verify](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/48999670710) completed/success. Frozen install, typecheck, 86/86 conversación (incluidos en general), 221/221 general, 16/16 consumidor instalado C8, 0 fallos/skip. 237 casos distintos general+consumer, más smoke Chromium 158.0.8127.88 y typecheck consumidor original. Rebuild dist independiente y dos packs idénticos en mismo checkout/toolchain; no garantía hermética universal.
- @agntia/motion 0.0.1-alpha.1 private. Tarball SHA256 b0939c92d2df89067a719f07f1eff559c8c8aace512e595f1a3510128907ae7d; coincide con primera CI c704af6a. [Artifact 16626724597](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/48999670672/artifacts/16626724597), ZIP SHA256 52fadeaef5672b0905728a022f8cfca260ff8f7133b790186ecbaf88476ce969, 127666 bytes, expires 2027-01-11T16:50:28Z, metadata verified; no descarga/extracción independiente del ZIP en este turno. SHA del tarball obtenido de logs; verificar al descargar. Incluye SHA256SUMS y provenance.txt según script exitoso. No release npm pública.
- Padre fijado c80ec7f23141e13dc2391158fa5b9933b86e966b, cuatro fuentes C8 originales, no mock de validador. Consumer typecheck con CapabilityPackage original. 3 operaciones puras adaptadas, fixture no autorizado, sin credenciales ni efectos. No C1/C5 del padre ejecutados.
- Perfil Node P95 compilación 3/12/40/128 slots: 0.094/0.159/0.343/0.498 ms; tick 0.054/0.041/0.061/0.060 ms. 30 ensayos por cardinalidad, sintético; no SLA, E2E, memoria, C11 ni medición navegador completo.
## Ledger de entregas
| MT | Entrega | Estado acotado |
|---|---|---|
|01–05|Contratos, patrones hermanos, inventario, catálogo y decisiones 32 candidatos|Documental; no pruebas en aquellos MT|
|06|3 ejecutores C8, reparación TS/pnpm/materiales, consumidor|PASS local sintético|
|07|Grafemas y texto legible|PASS fixtures|
|08|Proyección editorial incremental|PASS fixtures|
|09|Handoff perceptivo y arbitraje|PASS fixtures y smoke posterior|
|10|Artefactos versionados, digest y caché|PASS fixtures|
|11|Gestos y continuidad, cámara/foco|PASS fixtures|
|12|Dirección artística/óptica/ambiente|PASS fixtures|
|13|Endurecimiento C8, perfil y Chromium real|PASS ámbito sintético|
|14|SDK Node-only, declaraciones y tarball reproducible|PASS CI final, sustituye estado pending del informe histórico|
|15|Matriz completa, evidencia, veredicto, handoff|DELIVERED|
MT15-capability-evidence.json: 100 IDs únicos consecutivos, 32 C / 19 P / 13 H / 24 I / 5 L / 4 R / 3 S. 37 filas tienen referencias de evidencia relacionada de campaña (no 37 capacidades certificadas), resto baseline MT04 no reauditable como PASS individual; 3 C8 adaptados, 29 restantes (8 F, 6 A, 8 A/H, 2 H, 3 L, 2 D), 68 otras clases. 0 registrados, activados, certificados productivos. Estado histórico MT04/05 no sobrescrito. Los informes antiguos MT03–06 contienen fechas de portada inconsistentes; usar timestamps de commits/CI como evidencia, no inferir fechas de ejecución de portada.
## Bloqueos y siguiente campaña
1. A08/owner: manifiesto explícito aprobado, digest original, allowlist, registro y bundle por empresa; pruebas C1/C4/C5 con dos tenants, denegación rol/tenant, aprobación, claim, recibos, revocación y rollback. NO_GO hasta evidencia real. Leer MT14-A08-CODE-HANDOFF.md; no adoptar fixture sintético.
2. Divergencia: antes de MT15 hijo 308 ahead/2 behind main; las 2 main-only afectan docs/integration/AGENTE-INSTALL-HANDOFF-2026-12-03.md. No merge ni reconciliación automática; revisar la rama declarativa previa y resolver port durable. Revalidar SHA al integrar. No confundir tarball con implementación del instalador A08.
3. Ampliar vertical C8 con los 8 F puros (001,002,011,043,051,052,053,063) después de revisar utilidad, IO y agrupar donde corresponda; no prometer 29 ejecutores nuevos ni inflar el catálogo. Cada nuevo candidato necesita contrato y test propio. Los 3 L permanecen locales, los D no son endpoints.
4. Presenter/Agntia Code: reutilizar componente real del padre según P06/05, mismo recurso/tenant, ruta, gesto reversible, restauración real, no llamadas C8 por frame; port autorizado de publicación/rollback. Host y browser no son equivalentes a test fixture.
5. Auditor externo independiente, accesibilidad real y dispositivos, pruebas C11 E2E/memoria, presupuesto transporte/CPU, coverage de biblioteca legacy y revisión de seguridad. No declarar certificación de todo el producto.
## Veredicto
GO para consumir localmente el tarball candidato exacto en ambiente aislado y comenzar integración gobernada. NO_GO para producción, instalación/activación empresarial automática o afirmar 100 capacidades ejecutables. Campaña de 15 macroturnos cerrada en su alcance, no producto completo.
