# AV01 — Cinematografía y render
2026-12-12 UTC. Base f59424ee86414f7400f98fe31ceae363431aa0ea. Código fd0658632dcc11312a0d692ec7073aece3522738; entorno y versionado 54f14caf61f3d9a9ca0325530afb1e49e81b957c. TYPO-MOTION. @agntia/motion 0.0.1-alpha.5 privado, mantiene 11 candidatos C8, no agrega contratos ni autoridad.
## Implementado
- Validación analítica del punto más cercano al target de la trayectoria de cámara interpolada en espacio de parámetro eased; detectar cámara degenerada durante compilación, no tarde en render. Reduced motion usa cámara final exacta y detached. Verificación ambient duplicate IDs adelantada.
- Selección de tomas por reloj racional BigInt, intervalos semiabiertos; sin cambios de cronología de solapamiento. Render sink: cancelación pre/post cada frame y al terminar close, close una vez tras admisión, AggregateError conserva error primario y secundario. No interrumpe render/close bloqueado a mitad; el sink debe cooperar. Presupuesto rechazado antes de adquirir sink.
- Seis tests focales: trayectoria, duplicados ambient, 24/25/30/60 fps, cámara reducida, abort último frame/close/pre, doble fallo. No se eliminan pruebas anteriores.
- Fixture sintético AV01: usa compileCinematicSequence/renderCinematicFrames, dos tomas, 250 ms crossfade, 42 frames a 24 fps, 540x960, 1.75 s. SVG sink de laboratorio surface/editorial/ambient, no proyección de cámara 3D ni renderer general, no audio. Dos ejecuciones con hashes de frames iguales; gate FFmpeg/librsvg/libx264, ffprobe y decodificación 42 frames, artifact de CI. No confundir reproducibilidad de frames con bytes MP4 entre entornos.
## Evidencia
Primera CI [49029073131](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/49029073131): typecheck/general/consumer 37/37/Chromium verdes, AV01_FRAME_SEQUENCE_IDENTICAL 42, falló ffmpeg command not found (exit127), sin artifact. Fix instala FFmpeg y fuentes DejaVu en runner y valida decoder librsvg; no añade dependencia npm al SDK. Cambio de versión evita identidad alpha.4 reutilizada.
[CI nueva](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/49029173289), [Verify](https://github.com/uniscrolliabrain-cloud/agntia-iamotion/actions/runs/49029173300) verde según última consulta. Última consulta: completed / success; Set up job=success; Run actions/checkout@v4=success; Run actions/setup-node@v4=success; Run pnpm/action-setup@v4=success; Run pnpm install --frozen-lockfile=success; Run pnpm typecheck=success; Run pnpm test:conversation=success; Run pnpm test=success; Run pnpm pack --pack-destination /tmp=success; Run actions/checkout@v4=success; Run bash integration/capability-export-c8/verify-consumer.sh .c8-parent=success; Run node lab/scripts/profile-conversation.mjs=success; Run bash lab/scripts/verify-conversation-browser.sh=success; Install audiovisual fixture toolchain=success; Run bash lab/scripts/verify-cinematic-fixture.sh "/home/runner/work/_temp/iamotion-av01"=success; Run actions/upload-artifact@v4=success; Run actions/upload-artifact@v4=success; Post Run actions/checkout@v4=success; Post Run pnpm/action-setup@v4=success; Post Run actions/setup-node@v4=success; Post Run actions/checkout@v4=success; Complete job=success.
2026-12-12T21:35:27.4310692Z ℹ tests 86
2026-12-12T21:35:27.4311373Z ℹ pass 86
2026-12-12T21:35:27.4311639Z ℹ fail 0
2026-12-12T21:35:27.4312241Z ℹ skipped 0
2026-12-12T21:35:31.1498335Z ℹ tests 227
2026-12-12T21:35:31.1499091Z ℹ pass 227
2026-12-12T21:35:31.1499334Z ℹ fail 0
2026-12-12T21:35:31.1499839Z ℹ skipped 0
2026-12-12T21:35:33.0545375Z 712a991a633ed3b4d44fb9cfc99925514ac894403a341cc29f4885eb0927fb10  /tmp/tmp.PGWIkdLZbI/pack/agntia-motion-0.0.1-alpha.5.tgz
2026-12-12T21:35:35.7602172Z C8_REBUILD_AND_REPACK_IDENTICAL
2026-12-12T21:35:37.9641689Z ℹ tests 37
2026-12-12T21:35:37.9642137Z ℹ pass 37
2026-12-12T21:35:37.9642295Z ℹ fail 0
2026-12-12T21:35:37.9642631Z ℹ skipped 0
2026-12-12T21:36:26.3092405Z AV01_FRAME_SEQUENCE_IDENTICAL 42
2026-12-12T21:36:27.4888114Z AV01_MP4_VERIFIED
2026-12-12T21:36:28.6184199Z SHA256 digest of uploaded artifact zip is fbfa60c7e52cbfe2d80c2edee1c6feda18132b01f44caa3392fb45076936aadd
2026-12-12T21:36:28.9999523Z Artifact iamotion-av01-54f14caf61f3d9a9ca0325530afb1e49e81b957c.zip successfully finalized. Artifact ID 16639834801
2026-12-12T21:36:29.0000345Z Artifact iamotion-av01-54f14caf61f3d9a9ca0325530afb1e49e81b957c has been successfully uploaded! Final size is 98346 bytes. Artifact ID is 16639834801
2026-12-12T21:36:30.1874730Z SHA256 digest of uploaded artifact zip is da82f4fb8f2763870892f15f3296b01b0badc9ffc5d0e369ab80487690993bb0
2026-12-12T21:36:30.5738822Z Artifact iamotion-c8-candidate-54f14caf61f3d9a9ca0325530afb1e49e81b957c.zip successfully finalized. Artifact ID 16640073471
2026-12-12T21:36:30.5739838Z Artifact iamotion-c8-candidate-54f14caf61f3d9a9ca0325530afb1e49e81b957c has been successfully uploaded! Final size is 131052 bytes. Artifact ID is 16640073471
## Pendientes
Confirmar gate audiovisual y artifact exacto si sigue en ejecución. No declarar MP4 verificado antes. AV02: cerrar escenas/mallas/partículas y renderer efectivo de geometría, priorizar resultados observables. Después AV03 multimedia y audio, AV04 Studio funcional; ver STUDIO-PRODUCTION-EXECUTION.md. A08 e integración/producción pendientes. No modificar main ni padre, no deploy, no nuevos proveedores. No evaluar calidad artística sin visualizar resultado.
