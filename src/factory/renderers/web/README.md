# web

Estado: implementado en local para un subconjunto acotado; probado con pruebas unitarias. Sin navegador, sin red y sin dominio de terceros.

- `png.ts`: codificador PNG sin dependencias (bloques DEFLATE almacenados, CRC32 y Adler32). Límite de 4096 px por lado.
- `raster.ts`: rasterizador 2D determinista de muestras de previsualización (`aesthetic.sample`, `cinematic.frame`, `spatial.sample`, `spatial.gradient`, `composition.sample`) y tarjeta de exportación local (`renderExportCard`) para PNG y SVG saneado.
- La previsualización PNG solo se activa con `motion.preview.request` y `format: "png"`; el presupuesto total es de 262 144 píxeles sumando todas las muestras (máximo 4 muestras).

Límites: no renderiza DOM, React, CSS real ni WebGL; no usa fuentes ni captura imágenes externas. No sustituye a un renderer de navegador.
