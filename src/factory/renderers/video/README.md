# video

Estado: scaffold, no implementación ni conexión.

El render local de `web/raster.ts` solo produce PNG y SVG. Los formatos `mp4`, `webm` y `glb` no están soportados por el renderer local y el host los rechaza con `IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED`. El puerto de render por fotogramas y la codificación con FFmpeg siguen como contrato sin implementar.
