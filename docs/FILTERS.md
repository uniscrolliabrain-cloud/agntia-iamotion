# Filtros visuales — Ola 4 (alpha.4)

Estado: **154/200 implementados** como kernels puros sobre frame
RGBA en JS (sin DOM/canvas/WebGL), **46/200 declarados** con
adaptador y motivo exacto. El catálogo de diseño sigue siendo
`docs/vision/2026-12-15-CATALOGO-200-FILTROS-VISUALES.md`; el estado
implementado/declarado se deriva del registro de kernels
(`src/sdk/filter-implementations.ts`), nunca se afirma por separado:
`buildMotionFilterCatalog` falla si un filtro está en ambos lados o en
ninguno.

## Contrato FX tipado (`src/sdk/filter-contract.ts`)

Cada filtro: id estable (FX-001..200), versión 1.0.0, familia, señales de
entrada/salida (`frame`, `secondary-frame`, `history`, `event`,
`audio` implementadas; `mesh/scene/camera/depth/text/vector/simulation/
surface` declaradas), parámetros específicos del catálogo tipados con
tipo/unidad/rango/default, y contrato común: seed, máscara
(none/alpha/luminance/inverse-luminance/frame), mezcla (mix + blendMode
normal/screen/multiply/overlay/add), orden, startMs/durationMs/easing,
color `srgb|linear` y alpha `straight|premultiplied` convertidos en la
frontera (los kernels trabajan en sRGB straight), reduced-motion =
congelar tiempo en el inicio del nodo, anti-destellos = tope de delta de
luminancia media contra frame anterior/entrada con blend-back, y
presupuesto perf por clase de coste (`estimatedMsPerMegapixel`).
Parámetro desconocido o fuera de rango: deniega, no se recorta en silencio.

## Operaciones C8 (`src/sdk/filter-executors.ts`)

`filter.apply` (un nodo), `filter.chain` (cadena/grafo tipado) y
`filter.preview` (mismo grafo sobre frame reducido), mismo patrón
gobernado que Olas 1-3: caller refs-only (resourceId+revision+seed/timeMs
acotados), puerto host opcional `filters` que resuelve specification
(frame, grafo de nodos, historial/eventos/audio grabados) y policy
(allowedFilterIds, maxPixels, maxNodes, maxMemoryBytes, maxCostUnits,
maxLuminanceDelta, reducedMotion), identidad contra ctx, vigencia antes y
revalidación después, `output={result,evidence}` con checksum del frame,
checksums por nodo, memoria/coste estimados y métricas en evidence. Sin
puerto: `IAMOTION_FILTER_PORT_UNAVAILABLE`. Filtro declarado:
`IAMOTION_FILTER_NOT_IMPLEMENTED:<id>:<adapter>`. Señal ausente
(historial/evento/audio/secundario): `IAMOTION_FILTER_SIGNAL_UNAVAILABLE`.
Grafo: DAG por construcción (entradas = 'source' o nodos anteriores; la
segunda entrada es el frame secundario del nodo), compatibilidad de
señales validada antes de tocar un píxel, límites de nodos/memoria
estimada/coste en policy.

Alcance honesto de los implementados: son la versión frame del efecto.
Transiciones usan `secondaryFrame` del host (sin él, disuelven a
transparente); temporales usan `historyFrames`; interacción usa la pista
de eventos grabada; audio usa muestras de energía grabadas. Galerías de
una sola fuente operan sobre teselas/copias del frame; las que exigen
múltiples assets en escena quedan declaradas. ASCII usa fuente bitmap 3x5
propia; el resto de tipografía exige rasterizador y queda declarada.

## Implementados por familia

| # | familia | implementados |
|---|---|---|
| 1 | 3D y perspectiva | 6/20 |
| 2 | Partículas y energía | 19/20 |
| 3 | Fluidos y deformación | 18/20 |
| 4 | Transiciones cinematográficas | 16/20 |
| 5 | Óptica y materiales | 19/20 |
| 6 | Tipografía | 8/20 |
| 7 | Interacción | 19/20 |
| 8 | Galerías y composición | 14/20 |
| 9 | Generativos y físicos | 16/20 |
| 10 | Estética digital y postproducción | 19/20 |

Certificación: fixture determinista 32x24
(`tests/fixtures/filter-reference.mjs`, seed 42, timeMs 500, defaults) con
checksum de frame de salida por filtro implementado
(`tests/fixtures/filter-checksums.json`), prueba de parámetros extremos
(min/max de cada parámetro, intensidad 0/1) y combinación en cadena por
familia en `tests/capability-ola4.test.mjs`.

## Pendientes exactos (46/200, declarados, no fingidos)

| ID | filtro | familia | adaptador | señal | motivo |
|---|---|---|---|---|---|
| FX-001 | Cinematic Exploded View | 3D y perspectiva | mesh | mesh | Desmontar en piezas exige mallas 3D con partes identificadas. |
| FX-002 | Impossible Geometry | 3D y perspectiva | webgl-scene | scene | Arquitectura imposible exige escena 3D y cámara. |
| FX-003 | Recursive Portal | 3D y perspectiva | webgl-scene | scene | Portales recursivos exigen render a textura de escenas anidadas. |
| FX-004 | Helical Gallery | 3D y perspectiva | webgl-scene | scene | Galería helicoidal exige múltiples planos 3D navegables. |
| FX-005 | Hyperdimensional Morphing | 3D y perspectiva | mesh | mesh | Proyección 4D exige geometría generada, no un frame. |
| FX-006 | Cinematic Depth Parallax | 3D y perspectiva | depth-layers | depth | Parallax cinematográfico exige capas con profundidad real, no un proxy de luminancia. |
| FX-007 | Dolly Zoom | 3D y perspectiva | camera | camera | Dolly zoom exige cámara y sujeto en escena. |
| FX-008 | Orbit Reveal | 3D y perspectiva | camera | camera | Orbit reveal exige recorrido de cámara alrededor de un objeto. |
| FX-009 | Isometric Assembly | 3D y perspectiva | mesh | mesh | Ensamblaje isométrico exige módulos/mallas de escena. |
| FX-010 | Forced Perspective | 3D y perspectiva | webgl-scene | scene | Perspectiva forzada exige escena alineada a un punto de vista. |
| FX-015 | Surface Unfolding | 3D y perspectiva | mesh | mesh | Despliegue de caras exige malla con bisagras. |
| FX-017 | Depth Map Flythrough | 3D y perspectiva | depth-layers | depth | Flythrough exige mapa de profundidad estimado y relleno de oclusiones. |
| FX-018 | Tunnel Flythrough | 3D y perspectiva | webgl-scene | scene | Túnel exige escena 3D con anillos y luces. |
| FX-020 | Anamorphic Projection | 3D y perspectiva | camera | camera | Proyección anamórfica exige calibración cámara/superficie. |
| FX-023 | Magnetic Ferrofluid | Partículas y energía | surface-simulation | surface | Ferrofluido exige simulación de superficie (WebGL), no un warp de frame. |
| FX-047 | Fabric Physics | Fluidos y deformación | mesh | mesh | Tejido exige malla con anclajes y física de tela. |
| FX-060 | Ocean Displacement | Fluidos y deformación | mesh | mesh | Desplazamiento oceánico exige superficie/malla con espectro de olas. |
| FX-064 | Seamless Camera Travel | Transiciones cinematográficas | camera | camera | Viaje de cámara continuo entre escenas exige escena y ruta. |
| FX-066 | Time Freeze | Transiciones cinematográficas | webgl-scene | scene | Congelar sujetos mientras la cámara se mueve exige escena 3D. |
| FX-072 | Rack Focus | Transiciones cinematográficas | depth-layers | depth | Rack focus exige profundidad por sujeto, no un proxy de luminancia. |
| FX-076 | Doorway Reveal | Transiciones cinematográficas | webgl-scene | scene | Marco de puerta tridimensional exige escena. |
| FX-096 | Mirror Hall | Óptica y materiales | webgl-scene | scene | Reflejos entre superficies exigen escena con rebotes. |
| FX-101 | Kinetic Typography | Tipografía | text-rasterizer | text | Tipografía cinética exige texto con beats y rasterización de fuente. |
| FX-103 | Variable Font Morphing | Tipografía | text-rasterizer | text | Ejes de fuente variable exigen fuente variable y rasterizador. |
| FX-105 | Extruded Typography | Tipografía | mesh | mesh | Letras sólidas exigen extrusión de glifos a malla. |
| FX-106 | Text Particle Reconstruction | Tipografía | text-rasterizer | text | Partículas que escriben exigen destinos de glifo rasterizados. |
| FX-107 | Typography Tunnel | Tipografía | webgl-scene | scene | Túnel tipográfico exige letras en escena navegable. |
| FX-108 | Generative Calligraphy | Tipografía | vector | vector | Caligrafía generativa exige trazos vectoriales con presión. |
| FX-109 | Glyph Scramble | Tipografía | text-rasterizer | text | Scramble de glifos exige texto y fuente. |
| FX-111 | Text Along Path | Tipografía | vector | vector | Texto sobre curva exige glifos y ruta vectorial. |
| FX-112 | Letter Cascade | Tipografía | text-rasterizer | text | Cascada de letras exige glifos individuales con física. |
| FX-113 | Typography Wave | Tipografía | text-rasterizer | text | Onda tipográfica exige caracteres posicionados. |
| FX-117 | Typewriter Glitch | Tipografía | text-rasterizer | text | Typewriter glitch exige texto secuencial y fuente. |
| FX-119 | Text Orbit | Tipografía | webgl-scene | scene | Palabras orbitando un sujeto exigen escena. |
| FX-128 | Spatial Window Expansion | Interacción | webgl-scene | scene | Ventana espacial envolvente exige entorno 3D y cámara. |
| FX-142 | Spherical Gallery | Galerías y composición | webgl-scene | scene | Galería esférica exige múltiples imágenes en escena. |
| FX-143 | Cylindrical Gallery | Galerías y composición | webgl-scene | scene | Galería cilíndrica exige múltiples imágenes en escena. |
| FX-146 | Floating Image Cloud | Galerías y composición | webgl-scene | scene | Nube de imágenes exige múltiples assets a distancias reales. |
| FX-147 | Möbius Gallery | Galerías y composición | webgl-scene | scene | Cinta de Möbius exige geometría de escena. |
| FX-158 | Layered Storyboard | Galerías y composición | depth-layers | depth | Storyboard encadenado exige múltiples viñetas con profundidad. |
| FX-159 | Carousel Orbit | Galerías y composición | webgl-scene | scene | Carrusel orbital exige contenidos en escena alrededor de un centro. |
| FX-172 | Marching Cubes | Generativos y físicos | mesh | mesh | Marching cubes extrae una malla de un campo escalar 3D. |
| FX-178 | Cloth Tear | Generativos y físicos | simulation | simulation | Rotura de tejido exige simulación de tela con tensión. |
| FX-179 | Rigid Body Cascade | Generativos y físicos | simulation | simulation | Cascada de cuerpos rígidos exige motor de física/colisiones. |
| FX-180 | Soft Body Collision | Generativos y físicos | simulation | simulation | Colisión de cuerpos blandos exige simulación volumétrica. |
| FX-187 | Wireframe Reconstruction | Estética digital y postproducción | mesh | mesh | Reconstrucción wireframe exige aristas de malla. |
