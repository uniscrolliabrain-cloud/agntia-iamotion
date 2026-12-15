# IA Motion — catálogo de 200 efectos visuales programables

Decisión del usuario (15-12-2026): «en IA Motion metas estos 200 efectos explicados y los vamos a hacer así programados, parametrizables, combinables y reutilizables, como si fueran filtros». IA Motion es el lugar de esta biblioteca, no World. Los 72 conceptos previos se conservan; los 128 restantes amplían el inventario. Nombres descriptivos y técnicos, no estándares universales. Catálogo de diseño, no implementación ni inventario certificado de código existente.

## Contrato de diseño propuesto
Cada filtro tendrá identificador estable, versión, entradas y salidas tipadas, parámetros con tipo/unidad/rango/default, dependencias, restricciones, demostración y receta reproducible. Parámetros comunes: enabled, intensidad 0–1, inicio/duración, easing, seed, máscara, mezcla, orden, resolución/fps y espacio de color. Tiempo explícito y entradas de audio/gesto/cámara grabables; semilla fija para replay. Los filtros de imagen reciben frames; los de geometría requieren malla/escena; los de interacción reciben eventos o una pista grabada; los temporales requieren historial; no prometer que todos funcionan sobre un único frame plano. Composición mediante cadena o grafo tipado, validación de compatibilidad, alpha, color lineal, profundidad, sincronización y límites de memoria. Adaptadores candidatos CSS/SVG/Canvas, WebGL/WebGPU, Three.js y Unreal; exportación audiovisual por render y codificación. Seleccionar tecnologías tras auditar IA Motion; no duplicar motores. Presets y combinaciones versionables; preview y export con tolerancias explícitas; fallback sin movimiento, control de destellos y rendimiento. Certificación por fixtures, frames de referencia, pruebas de parámetros y combinaciones, recibos y benchmark. No se asignan todavía rangos específicos definitivos ni se implementan filtros.

## Catálogo
### 1. 3D y perspectiva

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-001 | Cinematic Exploded View | Desmonta un objeto en piezas suspendidas y vuelve a ensamblarlo | separación, eje, rotación, orden | mallas 3D |
| FX-002 | Impossible Geometry | Pliega arquitecturas y altera la orientación aparente | ángulo, cámara, pivote | escena 3D |
| FX-003 | Recursive Portal | Muestra mundos anidados dentro de ventanas atravesables | profundidad, apertura, recursión | render a textura |
| FX-004 | Helical Gallery | Distribuye imágenes en doble hélice navegable | radio, paso, giro | planos 3D |
| FX-005 | Hyperdimensional Morphing | Proyecta figuras 4D cambiantes sobre 3D | rotación 4D, escala, proyección | geometría |
| FX-006 | Cinematic Depth Parallax | Separa planos con niebla y movimiento de cámara | profundidad, desplazamiento, niebla | capas |
| FX-007 | Dolly Zoom | Mantiene sujeto a escala mientras cambia perspectiva del fondo | focal, distancia, objetivo | cámara |
| FX-008 | Orbit Reveal | Descubre un objeto recorriéndolo circularmente | radio, arco, elevación | cámara |
| FX-009 | Isometric Assembly | Construye una escena por módulos isométricos | orden, altura, intervalo | mallas |
| FX-010 | Forced Perspective | Alinea objetos para crear una figura imposible desde un punto | punto de vista, tolerancia, escala | escena |
| FX-011 | Depth Extrusion | Convierte siluetas en volúmenes extruidos | espesor, bisel, profundidad | malla |
| FX-012 | Voxel Assembly | Reconstruye un volumen mediante cubos | resolución, orden, dispersión | instancias |
| FX-013 | Slice Stack | Representa un volumen mediante cortes paralelos | número, espaciado, eje | planos |
| FX-014 | 3D Card Flip | Revela reverso con giro físico y sombras | eje, ángulo, perspectiva | capas |
| FX-015 | Surface Unfolding | Despliega caras de una malla como origami | bisagras, secuencia, ángulo | malla |
| FX-016 | Perspective Warp | Deforma una imagen sobre un plano proyectivo | esquinas, horizonte, intensidad | homografía |
| FX-017 | Depth Map Flythrough | Anima una fotografía con profundidad estimada | mapa, recorrido, relleno | capas |
| FX-018 | Tunnel Flythrough | Recorre túnel con anillos y luces | velocidad, curvatura, radio | escena |
| FX-019 | Kaleidoscopic Space | Replica geometría por simetría espacial | sectores, reflexión, giro | shader |
| FX-020 | Anamorphic Projection | Recompone una imagen deformada desde un punto de vista | cámara, superficie, calibración | proyección |

### 2. Partículas y energía

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-021 | Living Particle Portrait | Reconstruye un rostro con puntos reactivos a voz o movimiento | densidad, atracción, audio | partículas |
| FX-022 | Dither Explosion | Disuelve una figura en trama de puntos dispersos | umbral, patrón, fuerza | shader |
| FX-023 | Magnetic Ferrofluid | Forma púas metálicas que reaccionan a campos | intensidad, viscosidad, frecuencia | superficie |
| FX-024 | Sand Disintegration | Convierte figura en granos arrastrados por viento | tamaño, gravedad, viento | partículas |
| FX-025 | Living Neural Network | Anima nodos y conexiones con pulsos luminosos | nodos, enlaces, velocidad | grafo |
| FX-026 | Gravitational Particle Field | Curva trayectorias por centros de atracción | masa, radio, amortiguación | partículas |
| FX-027 | Dust Reveal | Revela imagen entre polvo suspendido | densidad, luz, turbulencia | partículas |
| FX-028 | Ember Trail | Deja brasas que se enfrían en movimiento | temperatura, vida, viento | emisor |
| FX-029 | Electric Arc | Une puntos mediante descargas ramificadas | voltaje visual, ramas, jitter | líneas |
| FX-030 | Energy Vortex | Enrolla partículas en un torbellino luminoso | radio, torsión, velocidad | campo |
| FX-031 | Firefly Swarm | Genera luciérnagas con destellos asincrónicos | cantidad, brillo, frecuencia | partículas |
| FX-032 | Starfield Warp | Estira estrellas al acelerar cámara | velocidad, longitud, densidad | partículas |
| FX-033 | Confetti Physics | Lanza piezas que giran y caen con resistencia | masa, gravedad, colores | emisor |
| FX-034 | Ash Dissolve | Quema visualmente bordes y dispersa cenizas | umbral, borde, viento | máscara |
| FX-035 | Snow Accumulation | Acumula copos sobre superficies | tasa, fusión, gravedad | simulación |
| FX-036 | Particle Ribbon | Agrupa partículas en cintas fluidas | ancho, torsión, persistencia | campo |
| FX-037 | Shockwave Ring | Expande anillo que empuja partículas | radio, fuerza, atenuación | campo |
| FX-038 | Comet Tail | Genera estela luminosa decreciente detrás de un sujeto | vida, brillo, longitud | emisor |
| FX-039 | Orbital Dust | Distribuye polvo en órbitas elípticas | excentricidad, densidad, velocidad | partículas |
| FX-040 | Magnetic Filaments | Dibuja líneas de campo alrededor de polos | polos, densidad, curvatura | campo |

### 3. Fluidos y deformación

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-041 | Fluid Simulation | Mezcla tintas con advección y difusión | viscosidad, difusión, fuerza | fluido |
| FX-042 | Liquid Chrome | Deforma metal líquido reflectante | rugosidad, tensión, entorno | shader |
| FX-043 | Venom Button | Extiende tentáculos viscosos desde un botón | radio, adherencia, retorno | máscara |
| FX-044 | Metaball Morphing | Fusiona esferas por campos escalares | radio, umbral, separación | campo |
| FX-045 | Gravitational Lens | Curva visualmente contenido alrededor de un centro | radio, fuerza, centro | shader |
| FX-046 | Water Refraction | Distorsiona imagen con ondas de agua | amplitud, longitud, refracción | shader |
| FX-047 | Fabric Physics | Deforma una imagen como tejido suspendido | rigidez, masa, anclajes | malla |
| FX-048 | Organic Breathing | Expande superficies con ritmo respiratorio | amplitud, periodo, fase | deformación |
| FX-049 | Ink in Water | Dispersa tinta en penachos de densidad variable | difusión, gravedad, color | fluido |
| FX-050 | Oil Slick | Forma película de colores interferenciales | espesor, turbulencia, paleta | shader |
| FX-051 | Ripple Interference | Superpone ondas circulares que interfieren | fuentes, frecuencia, fase | campo |
| FX-052 | Gelatin Wobble | Hace oscilar volumen blando al impacto | rigidez, amortiguación, masa | malla |
| FX-053 | Elastic Stretch | Estira y recupera silueta con resorte | elongación, tensión, retorno | deformación |
| FX-054 | Melting Surface | Derrite bordes en gotas descendentes | temperatura visual, goteo, gravedad | máscara |
| FX-055 | Smoke Advection | Transporta humo por flujo turbulento | densidad, vorticidad, disipación | fluido |
| FX-056 | Bubble Membrane | Simula película de jabón deformable | tensión, espesor, iridiscencia | shader |
| FX-057 | Heat Haze | Distorsiona aire sobre una fuente caliente | turbulencia, altura, amplitud | shader |
| FX-058 | Rubber Lens | Estira imagen localmente con retorno elástico | radio, fuerza, amortiguación | shader |
| FX-059 | Viscous Drip | Desplaza gotas lentas y uniones viscosas | viscosidad, tamaño, gravedad | máscara |
| FX-060 | Ocean Displacement | Deforma superficie con espectro de olas | viento, amplitud, escala | malla |

### 4. Transiciones cinematográficas

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-061 | Inception Folding | Pliega el escenario para revelar otro | pivote, ángulo, secuencia | escena |
| FX-062 | Tenet Reverse Motion | Invierte temporalmente movimientos y reconstrucciones | tramo, velocidad, mezcla | tiempo |
| FX-063 | Cinematic Match Cut | Alinea formas equivalentes entre escenas | anclas, escala, duración | dos capas |
| FX-064 | Seamless Camera Travel | Conecta escenas atravesando objetos o ventanas | ruta, focal, velocidad | cámara |
| FX-065 | Shattered Reality | Fragmenta una superficie para descubrir otra | fragmentos, impulso, borde | malla |
| FX-066 | Time Freeze | Congela sujetos mientras cambia la cámara | instante, arco, duración | escena |
| FX-067 | Volumetric Fog Reveal | Descubre contenido al disipar niebla iluminada | densidad, luz, umbral | volumen |
| FX-068 | Infinite Zoom | Encadena imágenes anidadas en zoom continuo | escala, anclas, ritmo | capas |
| FX-069 | Iris Wipe | Abre diafragma geométrico sobre la escena | apertura, lados, centro | máscara |
| FX-070 | Light Leak Transition | Cruza escenas con fuga luminosa óptica | exposición, color, dirección | composición |
| FX-071 | Whip Pan | Enlaza planos por barrido rápido con desenfoque | dirección, velocidad, blur | cámara |
| FX-072 | Rack Focus | Traslada foco entre sujetos a distinta profundidad | distancias, apertura, curva | profundidad |
| FX-073 | Luma Dissolve | Revela por luminancia ordenada | umbral, suavidad, inversión | máscara |
| FX-074 | Directional Smear | Arrastra píxeles en dirección del cambio | vector, longitud, mezcla | shader |
| FX-075 | Page Curl | Enrolla una superficie como hoja | radio, eje, rigidez | malla |
| FX-076 | Doorway Reveal | Usa marco de puerta como máscara tridimensional | apertura, recorrido, profundidad | escena |
| FX-077 | Shadow Wipe | Hace viajar sombra que sustituye escenas | luz, borde, dirección | máscara |
| FX-078 | Morph Cut | Interpola siluetas y rasgos entre planos | correspondencias, curva, mezcla | warp |
| FX-079 | Split Screen Merge | Fusiona divisiones de imagen alineadas | divisiones, posición, ritmo | capas |
| FX-080 | Temporal Echo | Superpone instantes anteriores en transición | retardo, copias, opacidad | tiempo |

### 5. Óptica y materiales

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-081 | Chromatic Refraction | Descompone luz al atravesar cristal | dispersión, índice, espesor | shader |
| FX-082 | Dynamic Caustics | Proyecta reflejos concentrados de agua o cristal | escala, velocidad, intensidad | luz |
| FX-083 | Iridescent Shader | Cambia color con ángulo de visión | espesor, paleta, ángulo | shader |
| FX-084 | Emissive Edge Lighting | Ilumina bordes que reaccionan al movimiento | ancho, emisión, pulso | shader |
| FX-085 | Volumetric God Rays | Dibuja haces luminosos en atmósfera | densidad, posición, dispersión | volumen |
| FX-086 | Anisotropic Metal | Orienta reflejos de metal cepillado | rugosidad, dirección, metalicidad | shader |
| FX-087 | Subsurface Scattering | Simula luz bajo cera o piel | radio, color, grosor | material |
| FX-088 | Fresnel Halo | Refuerza iluminación rasante de siluetas | potencia, color, intensidad | shader |
| FX-089 | Thin Film Interference | Simula bandas cromáticas de película fina | espesor, índice, espectro | shader |
| FX-090 | Prismatic Bloom | Expande altas luces con separación cromática | umbral, radio, dispersión | post |
| FX-091 | Bokeh Aperture | Genera discos desenfocados con forma de diafragma | foco, apertura, lados | profundidad |
| FX-092 | Lens Flare | Proyecta reflejos internos de lente | fuente, intensidad, fantasmas | post |
| FX-093 | Anamorphic Streak | Estira luces en bandas cinematográficas | longitud, umbral, color | post |
| FX-094 | Moving Gobo | Proyecta patrones de sombra animados | textura, giro, contraste | luz |
| FX-095 | Neon Pulse | Recorre contornos con emisión pulsante | frecuencia, color, caída | shader |
| FX-096 | Mirror Hall | Multiplica reflejos entre superficies | rebotes, separación, rugosidad | escena |
| FX-097 | X-Ray Material | Revela capas internas semitransparentes | opacidad, profundidad, color | material |
| FX-098 | Pearlescent Finish | Combina reflejo suave y nacarado angular | rugosidad, matiz, intensidad | material |
| FX-099 | Holographic Diffraction | Genera bandas espectrales direccionales | rejilla, ángulo, intensidad | shader |
| FX-100 | Soft Contact Shadows | Ancla elementos mediante sombras de proximidad | radio, distancia, opacidad | post |

### 6. Tipografía

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-101 | Kinetic Typography | Sincroniza palabras con narración y ritmo | beats, escala, curva | texto |
| FX-102 | ASCII Video Shader | Reconstruye vídeo mediante caracteres | rejilla, alfabeto, contraste | shader |
| FX-103 | Variable Font Morphing | Interpola ejes de fuentes variables | peso, ancho, inclinación | texto |
| FX-104 | Typographic Fluid | Derrite letras y las hace fluir | viscosidad, fuerza, umbral | máscara |
| FX-105 | Extruded Typography | Convierte letras en sólidos con materiales | profundidad, bisel, luz | malla |
| FX-106 | Text Particle Reconstruction | Organiza partículas para escribir palabras | densidad, atracción, orden | partículas |
| FX-107 | Typography Tunnel | Distribuye letras en un túnel navegable | radio, paso, velocidad | escena |
| FX-108 | Generative Calligraphy | Traza letras con variaciones orgánicas | presión, jitter, ritmo | vectores |
| FX-109 | Glyph Scramble | Reemplaza caracteres hasta revelar mensaje | alfabeto, tasa, orden | texto |
| FX-110 | Text Mask Video | Rellena letras con vídeo dinámico | escala, máscara, posición | capas |
| FX-111 | Text Along Path | Hace recorrer caracteres por curvas | ruta, espaciado, velocidad | vectores |
| FX-112 | Letter Cascade | Revela letras en secuencias de caída | intervalo, gravedad, rebote | texto |
| FX-113 | Typography Wave | Propaga ondas entre caracteres | amplitud, fase, frecuencia | texto |
| FX-114 | Outline Trace | Dibuja contornos progresivamente | ancho, progreso, dirección | vectores |
| FX-115 | Split Glyph | Divide letras en fragmentos móviles | cortes, distancia, eje | máscara |
| FX-116 | Text Stretch Field | Deforma texto según campo espacial | campo, intensidad, anclajes | malla |
| FX-117 | Typewriter Glitch | Combina escritura secuencial con sustituciones breves | ritmo, error, semilla | texto |
| FX-118 | Layered Type Shadow | Repite siluetas tipográficas en profundidad | capas, separación, color | capas |
| FX-119 | Text Orbit | Hace orbitar palabras alrededor de un sujeto | radio, giro, orientación | escena |
| FX-120 | Ink Bleed Type | Expande tinta de las letras sobre papel | difusión, textura, umbral | shader |

### 7. Interacción

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-121 | Magnetic Cursor | Atrae elementos al puntero | radio, fuerza, amortiguación | entrada |
| FX-122 | Elastic Interface | Hace responder paneles con masa e inercia | masa, resorte, fricción | entrada |
| FX-123 | Gooey Navigation | Fusiona controles con bordes viscosos | radio, umbral, separación | máscara |
| FX-124 | Glass Morphing | Transforma paneles de cristal | geometría, blur, refracción | shader |
| FX-125 | Cursor Motion Trail | Deja estela visual siguiendo puntero | vida, ancho, color | entrada |
| FX-126 | Spotlight Reveal | Revela contenido bajo luz móvil | radio, suavidad, posición | máscara |
| FX-127 | Holographic Cards | Combina capas, reflejos y profundidad en tarjetas | inclinación, capas, brillo | capas |
| FX-128 | Spatial Window Expansion | Expande ventana a entorno envolvente | escala, cámara, profundidad | escena |
| FX-129 | Drag Inertia | Continúa movimiento después de soltar | masa, fricción, límite | entrada |
| FX-130 | Gesture Ripple | Emite ondas desde cada gesto | radio, duración, intensidad | entrada |
| FX-131 | Audio Reactive Panel | Modula panel por energía sonora | banda, ganancia, suavizado | audio |
| FX-132 | Focus Depth Shift | Desplaza plano seleccionado hacia observador | distancia, blur, curva | capas |
| FX-133 | Proximity Bloom | Intensifica brillo al acercarse | radio, umbral, emisión | entrada |
| FX-134 | Pressure Paint | Varía grosor de pintura con presión | presión, ancho, textura | entrada |
| FX-135 | Magnetic Snap | Atrae objetos a puntos de alineación | radio, resorte, anclas | entrada |
| FX-136 | Elastic Overscroll | Deforma borde al superar recorrido | límite, elasticidad, retorno | entrada |
| FX-137 | Interactive Scratch | Revela capa al raspar máscara | pincel, dureza, persistencia | máscara |
| FX-138 | Hover Peel | Levanta esquina de tarjeta al acercarse | radio, ángulo, rigidez | malla |
| FX-139 | Gaze Highlight | Ilumina objetivo por mirada o foco | tiempo, radio, intensidad | entrada |
| FX-140 | Gesture Particle Brush | Emite partículas a lo largo del gesto | tasa, velocidad, vida | partículas |

### 8. Galerías y composición

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-141 | Infinite Image Wall | Navega mosaico sin borde aparente | celdas, separación, reciclaje | capas |
| FX-142 | Spherical Gallery | Distribuye imágenes en esfera | radio, densidad, giro | escena |
| FX-143 | Cylindrical Gallery | Distribuye imágenes en cilindro navegable | radio, alturas, giro | escena |
| FX-144 | Image Accordion | Expande una imagen y contrae vecinas | ancho, curva, foco | capas |
| FX-145 | Before/After Hero | Compara dos estados con deslizador | posición, orientación, borde | máscara |
| FX-146 | Floating Image Cloud | Suspende imágenes a distancias variables | profundidad, deriva, densidad | escena |
| FX-147 | Möbius Gallery | Organiza imágenes en cinta retorcida | radio, torsión, paso | escena |
| FX-148 | Polymorphic Grid | Reconfigura mosaico dinámicamente | filas, columnas, interpolación | capas |
| FX-149 | Coverflow | Inclina imágenes laterales alrededor de foco | ángulo, separación, profundidad | capas |
| FX-150 | Stacked Deck | Abanica tarjetas superpuestas | giro, desplazamiento, orden | capas |
| FX-151 | Masonry Reflow | Reordena mosaico irregular con transición continua | ancho, hueco, curva | capas |
| FX-152 | Radial Menu Gallery | Expande contenido en abanico circular | radio, sectores, apertura | capas |
| FX-153 | Filmstrip Conveyor | Desplaza fotogramas como cinta de película | paso, velocidad, dirección | capas |
| FX-154 | Panorama Strip | Recorre imagen panorámica con cámara virtual | campo visual, giro, zoom | escena |
| FX-155 | Collage Shuffle | Recompone recortes con orden controlado | semilla, rotación, separación | capas |
| FX-156 | Contact Sheet Zoom | Amplía una celda desde hoja de contactos | rejilla, ancla, escala | capas |
| FX-157 | Image Mosaic Portrait | Reconstruye retrato mediante miniaturas | resolución, criterio, mezcla | shader |
| FX-158 | Layered Storyboard | Encadena viñetas con profundidad | orden, escala, duración | capas |
| FX-159 | Carousel Orbit | Hace girar contenidos alrededor de un centro | radio, velocidad, foco | escena |
| FX-160 | Voronoi Gallery | Divide lienzo en celdas que alojan imágenes | semilla, sitios, borde | máscara |

### 9. Generativos y físicos

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-161 | Reaction Diffusion | Evoluciona patrones celulares por reacción y difusión | feed, kill, difusión | simulación |
| FX-162 | Flow Field | Dibuja trayectorias sobre campo vectorial | escala, fuerza, densidad | campo |
| FX-163 | Fractal Worlds | Genera geometrías recursivas profundas | iteraciones, escala, fórmula | shader |
| FX-164 | Strange Attractors | Traza órbitas caóticas matemáticas | coeficientes, paso, semillas | simulación |
| FX-165 | Swarm Intelligence | Simula bandadas con reglas locales | cohesión, separación, alineación | simulación |
| FX-166 | Living Voronoi | Anima celdas por puntos móviles | sitios, velocidad, borde | shader |
| FX-167 | L-System Growth | Genera ramas mediante reglas recursivas | axioma, reglas, iteraciones | geometría |
| FX-168 | Differential Growth | Expande curvas como tejidos orgánicos | longitud, separación, paso | simulación |
| FX-169 | Cellular Automata | Evoluciona rejilla según vecinos | regla, semilla, iteraciones | simulación |
| FX-170 | Curl Noise | Mueve trazos en campos de ruido sin divergencia | escala, fuerza, octavas | campo |
| FX-171 | Domain Warping | Deforma coordenadas de patrones procedurales | amplitud, octavas, semilla | shader |
| FX-172 | Marching Cubes | Extrae superficies de campo escalar cambiante | resolución, umbral, campo | malla |
| FX-173 | Signed Distance Morph | Interpola formas por distancia firmada | forma, mezcla, suavidad | shader |
| FX-174 | Wave Function Pattern | Compone mosaicos por restricciones locales | reglas, semilla, tamaño | procedural |
| FX-175 | Space Colonization | Hace crecer ramas hacia puntos de atracción | radio, paso, densidad | geometría |
| FX-176 | Recursive Tessellation | Subdivide superficies geométricamente | profundidad, regla, giro | geometría |
| FX-177 | Pendulum Harmonograph | Dibuja curvas por osciladores amortiguados | frecuencias, fase, caída | vectores |
| FX-178 | Cloth Tear | Rompe tejido al superar tensión | umbral, rigidez, fuerza | simulación |
| FX-179 | Rigid Body Cascade | Encadena caídas y colisiones de cuerpos | masa, fricción, restitución | simulación |
| FX-180 | Soft Body Collision | Deforma volúmenes blandos al colisionar | rigidez, volumen, amortiguación | simulación |

### 10. Estética digital y postproducción

| ID | Efecto | Comportamiento visual | Parámetros específicos propuestos | Entrada/técnica |
|---|---|---|---|---|
| FX-181 | Datamoshing | Arrastra vectores temporales entre imágenes | bloques, persistencia, mezcla | tiempo |
| FX-182 | RGB Chromatic Split | Separa canales de color dinámicamente | distancia, ángulo, intensidad | shader |
| FX-183 | Cinematic Film Grain | Añade grano temporal cinematográfico | tamaño, fuerza, semilla | post |
| FX-184 | Halftone Morphing | Reconstruye imagen con puntos de tamaño variable | rejilla, ángulo, umbral | shader |
| FX-185 | Pixel Sorting | Reordena píxeles dentro de intervalos de luminancia | umbral, eje, longitud | shader |
| FX-186 | Holographic Scan | Reconstruye objeto con líneas de escaneo | paso, brillo, velocidad | shader |
| FX-187 | Wireframe Reconstruction | Transita de aristas a superficie sólida | progreso, grosor, emisión | malla |
| FX-188 | Point Cloud Rendering | Representa escena por puntos espaciales | densidad, tamaño, color | puntos |
| FX-189 | CRT Scanlines | Simula barrido y curvatura de pantalla antigua | frecuencia, curvatura, fósforo | shader |
| FX-190 | VHS Tracking | Introduce desplazamiento de líneas y ruido analógico | jitter, bandas, ruido | shader |
| FX-191 | Digital Block Glitch | Desplaza bloques con discontinuidades temporales | bloques, tasa, semilla | shader |
| FX-192 | Posterization | Reduce niveles tonales con estética gráfica | niveles, curva, mezcla | shader |
| FX-193 | Palette Quantization | Remapea colores a paleta limitada | paleta, distancia, dither | shader |
| FX-194 | Duotone Gradient | Mapea luminancia a dos colores | colores, contraste, mezcla | shader |
| FX-195 | Solarization | Invierte selectivamente tonos por umbral | umbral, curva, mezcla | shader |
| FX-196 | Edge Ink Outline | Convierte contornos en líneas de tinta | umbral, grosor, textura | shader |
| FX-197 | Motion Vector Trails | Acumula estelas siguiendo movimiento | vectores, caída, duración | tiempo |
| FX-198 | Slit Scan | Compone columnas procedentes de instantes sucesivos | eje, retardo, resolución | tiempo |
| FX-199 | Film Burn | Simula exposición irregular y bordes quemados | color, umbral, velocidad | post |
| FX-200 | Thermal Vision | Remapea intensidad o temperatura disponible a falso color | paleta, rango, mezcla | shader |

## Combinaciones de referencia
- Retrato vivo: Living Particle Portrait → Flow Field → Emissive Edge Lighting → Cinematic Film Grain.
- Logo cinematográfico: Wireframe Reconstruction → Cinematic Exploded View → Dither Explosion → Chromatic Refraction (usar ramas de escena y post compatibles).
- Galería espacial: Helical Gallery → Cinematic Depth Parallax → Rack Focus → Prismatic Bloom.
- Transición orgánica: Fluid Simulation como máscara → Luma Dissolve → Dynamic Caustics.
- Motion editorial: Kinetic Typography → Halftone Morphing → RGB Chromatic Split.
- Presets deben permitir modificar cada efecto, reordenar cuando sea compatible, desactivar y guardar combinaciones; no hornear una combinación como único filtro.

Referencias de exploración: https://tympanus.net/codrops/hub/all/ ; https://tympanus.net/codrops/hub/tutorials/ ; https://tympanus.net/codrops/2019/11/05/creative-webgl-image-transitions/ . No se han verificado en esta escritura.
