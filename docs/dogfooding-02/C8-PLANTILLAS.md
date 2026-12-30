# IAMotion C8 — plantillas para crear hablando (2026-12-30)

Fase 1. Motor y catálogo listos para que un LLM externo traduzca frases a intenciones válidas. Sin interfaz de usuario final, sin paso LLM dentro de este repo, sin proveedores, sin instalación en `agente`, sin Pages y sin producción. Rama `freebuf`.

## Qué puede hacer hoy de verdad un usuario

El usuario dice una frase («mi logo aparece y late», «intro para reel vertical», «ponme un tercio inferior con mi nombre»). Un LLM externo, que conoce esta tecnología, hace de traductor:

1. Lee el catálogo con `motion.templates.list`. Recibe las 15 plantillas con su nombre, para qué sirven, frases que las activan, parámetros editables con límites, valores por defecto, efectos y operaciones.
2. Elige plantilla y prepara una **intención** (contrato `MotionIntent`): plantilla, texto, colores, velocidad, intensidad y formato de salida.
3. Pide una **previsualización** con `motion.templates.preview`. Recibe la escena muestreada en 1 a 64 instantes y, si pide `format: "png"`, una imagen PNG determinista por muestra con los efectos ya aplicados. Así la persona ve moverse lo que pidió antes de renderizar.
4. Pide un **render** con `motion.templates.render`. El motor valida la intención, compila la escena real compuesta y encola un trabajo en la cola del host. El trabajo se completa cuando el proceso anfitrión llama a `drain()`.
5. Consulta el trabajo con `motion.jobs.read`: estado, progreso, error y artefactos. El artefacto PNG o SVG queda en el almacén del host (con el backend local, en `artifacts/<jobId>.<ext>`).

Lo que ya sale **hoy** de verdad: **PNG** de la escena real compuesta con efectos de raster, y **SVG** vectorial saneado. La misma intención da siempre la misma salida (mismos bytes), en la misma versión del catálogo (`1`).

## Las 15 plantillas

| id | Nombre | Formato | Duración por defecto | Efectos por defecto | Para qué |
| --- | --- | --- | --- | --- | --- |
| `logo-vivo` | Logo vivo | 16:9 | 3000 ms | FX-183 | Marca que aparece, respira y se asienta con texto debajo |
| `intro-reel` | Intro de reel | 9:16 | 2200 ms | FX-182, FX-189 | Apertura vertical con barras en cascada y titular grande |
| `nombre-neon` | Nombre neón | 16:9 | 2800 ms | FX-182, FX-195 | Letrero luminoso con halo y parpadeo breve |
| `texto-cristal` | Texto cristal | 16:9 | 3000 ms | FX-183 | Panel translúcido sobre manchas de color suaves |
| `icono-respira` | Icono que respira | 1:1 | 2600 ms | ninguno | Símbolo que late con ritmo; anillo, círculo o rombo |
| `transicion` | Transición | 16:9 | 1200 ms | FX-185 | Barrido entre escenas con filo de acento |
| `portada` | Portada | 4:3 | 3200 ms | FX-192, FX-183 | Portada editorial con antetítulo, titular, rejilla y línea |
| `objeto-salto-estela` | Objeto que salta con estela | 16:9 | 2400 ms | FX-182 | Pelota que avanza a saltos con estela y sombra |
| `fondo-ambiental` | Fondo ambiental | 16:9 | 4000 ms | FX-183 | Degradado vivo con partículas suaves; sin texto por defecto |
| `flujo-particulas` | Flujo de partículas | 16:9 | 3600 ms | FX-183 | Receta `flow` del catálogo: corriente de puntos |
| `campo-atraccion` | Campo de atracción | 1:1 | 3200 ms | FX-200 | Receta `attraction` del catálogo: puntos atraídos al centro |
| `cita-editorial` | Cita editorial | 16:9 | 4200 ms | FX-194 | Frase grande entre comillas con atribución opcional |
| `tercio-inferior` | Tercio inferior | 16:9 | 3000 ms | ninguno | Rótulo con nombre y cargo; entra desde la izquierda |
| `kpi` | Tarjeta KPI | 16:9 | 3000 ms | FX-184 | Valor grande, etiqueta y barras que crecen por etapas |
| `proceso` | Proceso en tres pasos | 16:9 | 3600 ms | FX-189 | Tres nodos unidos; la línea avanza y cada nodo se enciende |

Cada plantilla tiene su paleta por defecto con contraste de lectura comprobado (≥ 3.0) y parámetros editables con rango seguro. Ejemplos de parámetros: `pulse` en `logo-vivo` (0–1, por defecto 0.35), `bars` en `intro-reel` (2–6), `direction` en `transicion` (`left`, `right`, `up`, `down`), `particles`, `drift` y `attraction` en las de fondo, `attribution` en `cita-editorial`, `role` en `tercio-inferior`, `caption` en `kpi`.

## Contrato de intención

Entrada ya interpretada por el LLM externo. No hay LLM dentro de este repo.

```json
{
  "templateId": "logo-vivo",
  "text": "Mi Marca",
  "colors": { "primary": "#fff7e8", "accent": "#ffcc55" },
  "speed": 1,
  "intensity": 0.6,
  "format": "png",
  "durationMs": 3000,
  "params": { "pulse": 0.4 },
  "effects": [{ "id": "FX-183", "intensity": 0.2 }]
}
```

- Obligatorios: `templateId` y `format` (`png`, `svg`, `mp4`, `webm`, `webp`).
- `text`: obligatorio en las plantillas que lo marcan; longitud máxima por plantilla; los espacios sobrantes se normalizan.
- `colors`: cualquier subconjunto de `primary`, `secondary`, `accent`, `background` en `#rrggbb`. Se comprueba contraste texto/fondo ≥ 3.0 (y texto/panel en `tercio-inferior` y `transicion`).
- `speed`: 0.25–3 (1 es normal). `intensity`: 0–1 (0.6 por defecto). `durationMs`: dentro del rango de la plantilla.
- `params`: solo los de la plantilla elegida, con tipo y rango.
- `effects`: 1–4 pasos de los 9 efectos implementados, solo los permitidos por la plantilla. Si se omite, se usan los efectos por defecto de la plantilla.

Si algo se sale, el motor devuelve un error claro y corregible (`IAMOTION_…` con campo, valor esperado y pista), nunca un resultado feo silencioso:

| Código | Cuándo | Qué hacer |
| --- | --- | --- |
| `IAMOTION_TEMPLATE_UNKNOWN` | `templateId` no existe | Consultar `motion.templates.list` |
| `IAMOTION_INTENT_TEXT_REQUIRED` / `_TOO_LONG` | Texto vacío o demasiado largo | Ajustar el texto al máximo de la plantilla |
| `IAMOTION_INTENT_COLOR_INVALID` | Color que no es `#rrggbb` | Usar formato hexadecimal |
| `IAMOTION_INTENT_COLOR_CONTRAST` | Texto y fondo (o panel) sin contraste ≥ 3.0 | Cambiar `primary`, `background` o `secondary` |
| `IAMOTION_INTENT_SPEED_OUT_OF_RANGE` / `_INTENSITY_OUT_OF_RANGE` | Fuera de 0.25–3 / 0–1 | Ajustar al rango |
| `IAMOTION_INTENT_FORMAT_UNSUPPORTED` | Formato desconocido | Usar `png`, `svg` (hoy) o `mp4`, `webm`, `webp` (preparados) |
| `IAMOTION_INTENT_DURATION_OUT_OF_RANGE` | Fuera del rango de la plantilla | Ajustar duración |
| `IAMOTION_INTENT_PARAM_UNKNOWN` / `_INVALID` / `_OUT_OF_RANGE` / `_TOO_LONG` | Parámetro no declarado, tipo incorrecto, fuera de rango o texto largo | Ver límites en el catálogo |
| `IAMOTION_INTENT_EFFECT_INVALID` / `_UNSUPPORTED` | Paso inválido o efecto no permitido en la plantilla | Usar efectos permitidos con sus parámetros |
| `IAMOTION_INTENT_INVALID` | Forma incorrecta o campo extra | Seguir el contrato |

## Qué produce la previsualización y el render

**Previsualización** (`motion.templates.preview`):

- `samples`: 1–64 instantes `{timeMs}`. En `format: "json"` cada muestra trae `progress` y los elementos dibujados (`elements`).
- En `format: "png"`: máximo 4 muestras por petición y 262 144 píxeles en total (`width × height × muestras`). Tamaño por defecto 192 px de ancho con alto según el formato de la plantilla; `width`/`height` entre 16 y 1024 px admiten lectura a más resolución con menos muestras. Cada muestra añade `image: {mime, width, height, bytes, sha256, base64}`.
- Los efectos resueltos (de la intención o de la plantilla) se aplican a la imagen. La salida dice `effects` y `effectsSource` (`template`, `intent` o `none`).
- La previsualización funciona también con intenciones cuyo formato final es vídeo (`mp4`, `webm`, `webp`): la persona puede ver el movimiento antes de que exista el vídeo.

**Render** (`motion.templates.render`):

- Valida la intención y la plantilla con permiso. Compila la escena real compuesta (no la tarjeta simple del render de exportación anterior).
- `format: "png"`: escena rasterizada con la cadena de efectos; opcional `alpha: true` para quitar el fondo.
- `format: "svg"`: escena vectorial saneada (sin `script`, `foreignObject` ni `href` externo), con `width`/`height` pedidos y `viewBox` de la escena. El SVG usa texto real con fuente del sistema; el PNG usa una fuente bitmap propia incluida en el código (mayúsculas, sin tildes: `ñ → N`, `á → A`).
- **Efectos y SVG:** los efectos de raster no se aplican al SVG. Si la intención pide efectos explícitos y el formato es `svg`, se rechaza con `IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG`. Si los efectos vienen por defecto de la plantilla, el SVG sale sin ellos y la respuesta lo declara con `effectsSkipped: true` y `effects: []` (no es silencioso).
- Tamaño por defecto 640 px de ancho (alto según formato); máximo 2048 px por lado y 1 048 576 píxeles; `byteBudget` por defecto 8 MiB (máximo del renderer local). `atTimeMs` elige el instante del cuadro; por defecto el final de la animación.
- `mp4`, `webm` y `webp` se rechazan con error claro: `IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED: format mp4 todavía no está disponible; formatos activos: png, svg`. No se crea trabajo.
- El PNG renderizado es byte a byte igual al cuadro de la previsualización PNG del mismo instante y tamaño. Está probado.
- Idempotencia: misma clave `x-idempotency-key` y misma intención y opciones devuelven el mismo `jobId`; misma clave con datos distintos da `IAMOTION_RENDER_IDEMPOTENCY_CONFLICT`. El `jobId` derivado es `job-` + los 24 primeros caracteres hexadecimales de SHA-256 sobre `[tenantId, actorId, idempotencyKey]`.

**Efectos conectados:** los 9 efectos ejecutables (FX-182, FX-183, FX-184, FX-185, FX-189, FX-192, FX-194, FX-195, FX-200) están conectados a previsualización y render por dos vías:

1. Plantillas: cadena resuelta (intención o valores por defecto), aplicada en `motion.templates.preview` (PNG) y en `motion.templates.render` (PNG vía cola).
2. Operaciones existentes: `motion.preview.request` y `motion.render.request` aceptan el campo opcional `effects` (1–16 pasos) solo con `format: "png"`; sin el campo, la salida es la de antes.

## Gobierno C8

- **21 operaciones** en el manifiesto: las 18 de antes sin cambios de firma y 3 nuevas (`motion.templates.list`, `motion.templates.preview`, `motion.templates.render`). La living skill tiene 22 registros (21 operaciones + `aesthetic.session`).
- **Permisos por tenant, actor, capacidad, plantilla y revisión.** Con `createGrantedMotionHost`, cada concesión es `{tenantId, actorId, capabilityId, templateId, revision}`. Para `motion.templates.list` se usa `templateId: "*"` y la revisión del catálogo (`1`). Sin puerto `templates`: `IAMOTION_TEMPLATE_PORT_UNAVAILABLE`. Sin concesión: `IAMOTION_TEMPLATE_DENIED`. Si se revoca entre la comprobación inicial y la final: `IAMOTION_TEMPLATE_REVOKED`.
- **Idempotencia:** las tres operaciones exigen `tenantId`, `actorId` e `idempotencyKey`; el render reutiliza la clave para no duplicar trabajos y para detectar conflictos.
- **Recibo de efecto:** las tres operaciones devuelven `receipt` con `capabilityId`, `catalogVersion`, `tenantId`, `actorId`, `idempotencyKeySha256`, `inputSha256`, `outputSha256` y `effect` (`{kind, target, reversible}`). Efectos declarados en el manifiesto: listar y previsualizar son lectura de `template-catalog`; renderizar es escritura en `render-job-queue` (no reversible).
- **Consola interna:** `createLocalMotionApi` expone el manifiesto y las 21 operaciones por HTTP con `x-idempotency-key`. Los errores `IAMOTION_…` pueden llevar detalle tras `:` y la API lo devuelve en `detail`. Es una consola de diagnóstico, no un producto. La interfaz de usuario se hará en `agente`.

## Qué podrá hacer cuando se conecten vídeo y más cosas

- **Vídeo (`mp4`, `webm`)** y **`webp`**: el contrato de intención y los formatos ya los aceptan, y la previsualización funciona. El render se activará cuando exista un codificador; hoy rechaza con error claro. También se activará `alpha` en `webp` y el uso de efectos en más formatos si el codificador lo permite.
- **Más efectos:** los otros 191 efectos del catálogo de 200 siguen solo como diseño. Se conectarán por el mismo campo `effects` sin cambiar el contrato.
- **Más plantillas:** el catálogo es versionado; subir la versión y añadir entradas no rompe el contrato. Las concesiones fijan la revisión del catálogo.
- **Paso LLM traductor e interfaz final en `agente`:** cuando el paquete esté instalado en `agente`, su LLM externo leerá `motion.templates.list`, convertirá frases en intenciones y su interfaz llamará a previsualización, render y trabajos. Nada de eso se construye en este repo.

## Qué no debe prometerse todavía

- **No hay vídeo, GIF ni animación reproducible** todavía: solo PNG por instante y SVG por instante.
- **No hay 3D, GLB, edición libre tipo editor de vídeo, capas arbitrarias ni subida de imágenes o fuentes propias.** Cada plantilla tiene su estructura y sus parámetros acotados.
- **La tipografía es básica:** bitmap propia en PNG (mayúsculas y sin tildes en el dibujo) y fuente del sistema en SVG. No es una tipografía de marca ni hay fuentes incrustadas.
- **La calidad visual es honesta, no cinematográfica:** composiciones 2D deterministas con primitivas, brillos, degradados y partículas; no sustituye a After Effects ni a un estudio de diseño.
- **Solo 9 de los 200 efectos del catálogo hacen algo.**
- **El render local es de un solo proceso**, sin workers distribuidos ni bloqueo entre procesos sobre el mismo `storeDir`.
- **La API local no sirve binarios** (las imágenes viajan en base64 en la respuesta) **y no autentica por sí misma**: delega en `identify`.
- **No se implementó fase 2**, no hay proveedores externos, no está instalado en `agente` y no hay activación de producción. El CI remoto de GitHub no se ejecutó en esta sesión.

## Ejemplos de uso

```json
POST /v1/motion/motion.templates.list
{}

POST /v1/motion/motion.templates.preview
{
  "intent": { "templateId": "logo-vivo", "text": "Mi Marca", "format": "png" },
  "samples": [{ "timeMs": 0 }, { "timeMs": 1500 }, { "timeMs": 3000 }],
  "format": "png", "width": 192, "height": 108
}

POST /v1/motion/motion.templates.render
{
  "intent": { "templateId": "portada", "text": "Idea principal", "format": "png", "colors": { "accent": "#ffcc55" } },
  "width": 960, "height": 720
}
→ 202 { "status": "accepted", "externalRef": "job-…", "output": { … "receipt": { … } } }

POST /v1/motion/motion.jobs.read
{ "jobId": "job-…" }
```

Concesión mínima para las tres operaciones (tenant `t1`, actor `a1`):

```json
{
  "templates": [
    { "tenantId": "t1", "actorId": "a1", "capabilityId": "motion.templates.list", "templateId": "*", "revision": "1" },
    { "tenantId": "t1", "actorId": "a1", "capabilityId": "motion.templates.preview", "templateId": "logo-vivo", "revision": "1" },
    { "tenantId": "t1", "actorId": "a1", "capabilityId": "motion.templates.render", "templateId": "logo-vivo", "revision": "1" }
  ]
}
```

## Evidencia ejecutada en local

Todo sobre la rama `freebuf`, commit de código `8428957` (este documento añade solo documentación). Fecha 2026-12-30.

- `npx tsc -p tsconfig.json`: exit 0.
- Suite completa `node --test --test-isolation=none tests/*.test.mjs tests/contracts/*.test.mjs tests/integration/*.test.mjs`: **161 pruebas, 161 pasan, 0 fallan** (antes 151; se añadieron 10 de plantillas, render y API, y se actualizaron los conteos 18→21 y 19→22).
- `node scripts/build-living-skill.mjs`: **22 capacidades** generadas; todos los símbolos existen en `dist/index.js`.
- Consumidor aislado con `dist` real y host sintético (`scripts/consume-parent.mjs`): **21 operaciones**, `manifestDigest` `8760b545ef7aafe80b8bab2866c40b180b40e093c3918c82f8a0c4f2cc0ebb2e`, `outputDigest` `f130158eb2ac44e3a1a1b7e487a7cae4eaf84baa5d5c7ea9e3c1c3f2f2aee820`, 13 fotogramas cinematográficos, mismas salidas en dos llamadas.
- `pnpm pack:parent` en worktree limpio y aislado (commit `8428957`, pnpm 11.25.0): exit 0. `artifactDigest` `71564997f9c1aab047a69663d8a7dcf615093ee0578b7a5a4968a7d16fe4e6a8`, `manifestDigest` `8760b545ef7aafe80b8bab2866c40b180b40e093c3918c82f8a0c4f2cc0ebb2e`. El consumidor del tarball confirmó 21 operaciones. El tarball no se copió a `agente` ni se instaló en el padre.
- Pruebas nuevas que cubren lo prometido: catálogo y contrastes, 16 casos de error de intención, determinismo de escenas, PNG y SVG de las 15 plantillas con la fuente bitmap, los 9 efectos aplicados a plantilla y a operaciones existentes, igualdad byte a byte entre PNG de previsualización y PNG renderizado, permiso denegado y revocado, idempotencia y conflicto, persistencia y recarga, cancelación, rechazo claro de vídeo y errores HTTP de la API local.

No ejecutado: CI remota de GitHub, integración real en `agente` y render de vídeo.

## Límites conocidos

- El renderer local solo acepta `png` y `svg`; `webp`, `glb`, `webm` y `mp4` se rechazan con error claro.
- El SVG de plantilla no aplica efectos de raster (ver más arriba).
- El PNG usa fuente bitmap propia; no hay tildes dibujadas ni minúsculas (se normalizan a mayúsculas sin tilde).
- Cola de un proceso y un hilo lógico; sin bloqueo entre procesos sobre el mismo `storeDir`.
- La API local no sirve binarios ni autentica por sí misma.
- Los 9 efectos están conectados; los otros 191 siguen solo como catálogo de diseño.
- No hay fase 2.

## Rollback

Revertir los commits de esta tanda en la rama `freebuf`. No hay cambios de dependencias ni de lockfile. Archivos nuevos: `src/factory/templates/` (catálogo, intención, escena, render), `src/sdk/template-executors.ts`, `tests/contracts/templates.test.mjs`, `tests/integration/template-render.test.mjs`, este documento. Los cambios en `src/sdk/capability-package.ts`, `capability-registry.ts`, `granted-host.ts`, `workflow-executors.ts`, `src/factory/jobs/local-queue.ts`, `src/factory/renderers/web/raster.ts`, `src/integration/local-motion-api.ts`, `src/index.ts`, `scripts/pack-parent.mjs`, `scripts/consume-parent.mjs`, `.github/workflows/c8-capacidades.yml`, tests de conteo y READMEs se revierten con los mismos commits. El tarball anterior en `agente` sigue válido mientras no se revendorice.
