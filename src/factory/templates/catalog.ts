// Versioned, machine-readable template catalog. Source of truth for talking-template creation.
// External LLMs read this catalog through motion.templates.list and send back a validated intent.
import { z } from 'zod';
import { EffectStepSchema } from '../graphics/effect-chain.js';

export const MOTION_TEMPLATE_CATALOG_VERSION = '1';

const Id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/u);
const EffectId = z.enum(['FX-182', 'FX-183', 'FX-184', 'FX-185', 'FX-189', 'FX-192', 'FX-194', 'FX-195', 'FX-200']);
export const templateEngineNames = [
  'logo', 'reel-intro', 'neon-title', 'glass-text', 'breathing-icon', 'transition', 'cover',
  'bounce-trail', 'ambient', 'editorial-quote', 'lower-third', 'kpi', 'process',
] as const;
export type TemplateEngine = typeof templateEngineNames[number];
export const templateAspects = ['16:9', '9:16', '1:1', '4:3'] as const;
export type TemplateAspect = typeof templateAspects[number];

const ParamId = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,47}$/u);
const paramBase = { id: ParamId, label: z.string().min(1).max(80), description: z.string().min(1).max(240) };
export const TemplateParamSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...paramBase, type: z.literal('number'), default: z.number().finite(),
    min: z.number().finite(), max: z.number().finite(), step: z.number().finite().positive().optional(),
    unit: z.string().min(1).max(24).optional() }),
  z.strictObject({ ...paramBase, type: z.literal('integer'), default: z.number().int(),
    min: z.number().int(), max: z.number().int(), unit: z.string().min(1).max(24).optional() }),
  z.strictObject({ ...paramBase, type: z.literal('boolean'), default: z.boolean() }),
  z.strictObject({ ...paramBase, type: z.literal('enum'), default: z.string().min(1).max(40),
    values: z.array(z.string().min(1).max(40)).min(1).max(12) }),
  z.strictObject({ ...paramBase, type: z.literal('string'), default: z.string().max(240),
    maxLength: z.number().int().min(1).max(240) }),
]);
export type MotionTemplateParam = z.infer<typeof TemplateParamSchema>;

/** Parse a #rrggbb colour into 0-255 channels. */
export function hexToRgb(hex: string): readonly [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function toLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
/** WCAG relative luminance of a #rrggbb colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}
/** WCAG contrast ratio between two #rrggbb colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const first = relativeLuminance(a), second = relativeLuminance(b);
  const high = Math.max(first, second), low = Math.min(first, second);
  return (high + 0.05) / (low + 0.05);
}

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/u, 'color must use #rrggbb lowercase hex');

export const MotionTemplateSchema = z.strictObject({
  id: Id,
  name: z.string().min(1).max(80),
  description: z.string().min(1).max(500),
  examples: z.array(z.string().min(1).max(160)).min(2).max(8),
  tags: z.array(z.string().min(1).max(32)).max(8),
  engine: z.enum(templateEngineNames),
  aspect: z.enum(templateAspects),
  durationMs: z.strictObject({ default: z.number().int().min(300).max(60000), min: z.number().int().min(300).max(60000), max: z.number().int().min(300).max(60000) }),
  text: z.strictObject({ required: z.boolean(), default: z.string().max(400), maxLength: z.number().int().min(1).max(400), label: z.string().min(1).max(80) }),
  palette: z.strictObject({ background: hexColor, primary: hexColor, secondary: hexColor, accent: hexColor }),
  params: z.array(TemplateParamSchema).max(8),
  effects: z.array(EffectStepSchema).max(4),
  allowedEffects: z.array(EffectId).min(1),
  operations: z.array(z.string().min(1).max(64)).min(2),
}).superRefine((template, ctx) => {
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
  if (!(template.durationMs.min <= template.durationMs.default && template.durationMs.default <= template.durationMs.max)) issue('durationMs default out of range');
  if (template.text.required && template.text.default.trim().length === 0) issue('required text needs a non-empty default');
  if (template.text.default.length > template.text.maxLength) issue('text default exceeds maxLength');
  const seen = new Set<string>();
  for (const param of template.params) {
    if (seen.has(param.id)) issue(`duplicate param ${param.id}`);
    seen.add(param.id);
    if (param.type === 'number' && (param.default < param.min || param.default > param.max || param.min >= param.max)) issue(`param ${param.id} default out of range`);
    if (param.type === 'integer' && (param.default < param.min || param.default > param.max || param.min >= param.max)) issue(`param ${param.id} default out of range`);
    if (param.type === 'enum' && !param.values.includes(param.default)) issue(`param ${param.id} default not in values`);
    if (param.type === 'string' && param.default.length > param.maxLength) issue(`param ${param.id} default exceeds maxLength`);
  }
  const allowed = new Set(template.allowedEffects);
  if (allowed.size !== template.allowedEffects.length) issue('duplicate allowed effect');
  for (const step of template.effects) if (!allowed.has(step.id as z.infer<typeof EffectId>)) issue(`default effect ${step.id} not allowed`);
  if (contrastRatio(template.palette.primary, template.palette.background) < 3) issue('default text/background contrast below 3');
  if ((template.engine === 'lower-third' || template.engine === 'transition') && contrastRatio(template.palette.primary, template.palette.secondary) < 3) {
    issue('default text/panel contrast below 3');
  }
  for (const required of ['motion.templates.preview', 'motion.templates.render']) {
    if (!template.operations.includes(required)) issue(`operations must include ${required}`);
  }
});

export type MotionTemplate = z.infer<typeof MotionTemplateSchema>;

const allEffects = ['FX-182', 'FX-183', 'FX-184', 'FX-185', 'FX-189', 'FX-192', 'FX-194', 'FX-195', 'FX-200'] as const;
const baseOps = ['motion.templates.preview', 'motion.templates.render'];

const rawTemplates: readonly unknown[] = [
  {
    id: 'logo-vivo', name: 'Logo vivo',
    description: 'Presenta una marca con una marca gráfica que aparece, respira y se asienta. El texto queda debajo con una línea de acento.',
    examples: ['logo vivo que respira', 'mi logo aparece y late', 'logo con marca y pulso suave'],
    tags: ['logo', 'marca', 'intro'], engine: 'logo', aspect: '16:9',
    durationMs: { default: 3000, min: 1200, max: 8000 },
    text: { required: true, default: 'TU MARCA', maxLength: 32, label: 'Marca' },
    palette: { background: '#0f0c24', primary: '#f4f0e6', secondary: '#7c5cff', accent: '#2dc4b6' },
    params: [
      { id: 'pulse', label: 'Latido', description: 'Amplitud del pulso de la marca tras aparecer.', type: 'number', default: 0.35, min: 0, max: 1, step: 0.05, unit: '×' },
      { id: 'markScale', label: 'Tamaño de marca', description: 'Escala del símbolo gráfico.', type: 'number', default: 1, min: 0.6, max: 1.2, step: 0.05, unit: '×' },
    ],
    effects: [{ id: 'FX-183', intensity: 0.12, size: 1, seed: 7 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'intro-reel', name: 'Intro de reel',
    description: 'Apertura vertical para reel: barras de color que entran en cascada, titular grande con empuje y línea de acento.',
    examples: ['intro para reel vertical', 'apertura de reel con barras', 'reel que empieza con golpe'],
    tags: ['reel', 'vertical', 'intro'], engine: 'reel-intro', aspect: '9:16',
    durationMs: { default: 2200, min: 1200, max: 6000 },
    text: { required: true, default: 'NUEVO VIDEO', maxLength: 24, label: 'Titular' },
    palette: { background: '#140b2c', primary: '#ffffff', secondary: '#ee5484', accent: '#f5b454' },
    params: [
      { id: 'bars', label: 'Barras', description: 'Cantidad de barras de color que entran.', type: 'integer', default: 3, min: 2, max: 6, unit: 'barras' },
      { id: 'punch', label: 'Golpe', description: 'Intensidad del empuje del titular.', type: 'number', default: 0.5, min: 0, max: 1, step: 0.05, unit: '×' },
    ],
    effects: [{ id: 'FX-182', distance: 3, intensity: 0.3 }, { id: 'FX-189', spacing: 4, intensity: 0.2 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'nombre-neon', name: 'Nombre neón',
    description: 'Texto luminoso tipo letrero de neón sobre fondo oscuro, con halo de color, parpadeo breve y entrada suave.',
    examples: ['nombre de neón', 'texto con luz de neón', 'letrero luminoso animado'],
    tags: ['neón', 'texto', 'título'], engine: 'neon-title', aspect: '16:9',
    durationMs: { default: 2800, min: 1200, max: 8000 },
    text: { required: true, default: 'NOCHE', maxLength: 16, label: 'Nombre' },
    palette: { background: '#070a16', primary: '#e9fbff', secondary: '#ff4d9d', accent: '#35f0ff' },
    params: [
      { id: 'glow', label: 'Halo', description: 'Tamaño y fuerza del halo luminoso.', type: 'number', default: 0.7, min: 0, max: 1, step: 0.05, unit: '×' },
      { id: 'flicker', label: 'Parpadeo', description: 'Fuerza del parpadeo durante la entrada.', type: 'number', default: 0.35, min: 0, max: 1, step: 0.05, unit: '×' },
    ],
    effects: [{ id: 'FX-182', distance: 2, intensity: 0.25 }, { id: 'FX-195', threshold: 0.68, intensity: 0.15 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'texto-cristal', name: 'Texto cristal',
    description: 'Panel translúcido tipo vidrio sobre fondo con manchas de color suave; el texto sube y se posa dentro del panel.',
    examples: ['texto cristal', 'tarjeta de vidrio con texto', 'frase con efecto vidrio'],
    tags: ['cristal', 'texto', 'tarjeta'], engine: 'glass-text', aspect: '16:9',
    durationMs: { default: 3000, min: 1200, max: 8000 },
    text: { required: true, default: 'Diseño claro', maxLength: 40, label: 'Texto' },
    palette: { background: '#1a1638', primary: '#f7f5ff', secondary: '#7c5cff', accent: '#7fe3d4' },
    params: [
      { id: 'panelWidth', label: 'Ancho del panel', description: 'Proporción del ancho ocupada por el panel.', type: 'number', default: 0.72, min: 0.5, max: 0.9, step: 0.02, unit: '×' },
      { id: 'parallax', label: 'Paralaje', description: 'Movimiento lento de las manchas de fondo.', type: 'number', default: 0.4, min: 0, max: 1, step: 0.05 },
    ],
    effects: [{ id: 'FX-183', intensity: 0.1, size: 1, seed: 11 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'icono-respira', name: 'Icono que respira',
    description: 'Símbolo centrado que late con un ritmo regular. Admite anillo, círculo o rombo y una etiqueta corta debajo.',
    examples: ['icono que respira', 'icono circular que late', 'símbolo con pulso suave'],
    tags: ['icono', 'pulso', 'marca'], engine: 'breathing-icon', aspect: '1:1',
    durationMs: { default: 2600, min: 800, max: 8000 },
    text: { required: false, default: '', maxLength: 24, label: 'Etiqueta' },
    palette: { background: '#101226', primary: '#f7f4ea', secondary: '#2a8f93', accent: '#f5b454' },
    params: [
      { id: 'rhythm', label: 'Ritmo', description: 'Duración de un ciclo de respiración.', type: 'integer', default: 2400, min: 1000, max: 5000, unit: 'ms' },
      { id: 'shape', label: 'Forma', description: 'Figura del icono.', type: 'enum', default: 'ring', values: ['ring', 'circle', 'diamond'] },
    ],
    effects: [],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'transicion', name: 'Transición',
    description: 'Barrido de una escena a otra con un panel de color, un filo de acento y texto opcional que aparece al final.',
    examples: ['transición entre escenas', 'cortinilla con barrido', 'pasar de una escena a otra'],
    tags: ['transición', 'barrido', 'escena'], engine: 'transition', aspect: '16:9',
    durationMs: { default: 1200, min: 500, max: 4000 },
    text: { required: false, default: 'Siguiente', maxLength: 24, label: 'Texto' },
    palette: { background: '#14102c', primary: '#fdf8ee', secondary: '#5a3fd6', accent: '#2dc4b6' },
    params: [
      { id: 'direction', label: 'Dirección', description: 'Lado desde el que entra la nueva escena.', type: 'enum', default: 'left', values: ['left', 'right', 'up', 'down'] },
      { id: 'edge', label: 'Filo', description: 'Grosor del filo de acento.', type: 'number', default: 0.4, min: 0, max: 1, step: 0.05, unit: '×' },
    ],
    effects: [{ id: 'FX-185', threshold: 0.66, intensity: 0.35, axis: 'x', maxLength: 96 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'portada', name: 'Portada',
    description: 'Portada editorial con antetítulo, titular grande alineado a la izquierda, bloque de acento, rejilla fina y línea que crece.',
    examples: ['portada editorial', 'carátula para un artículo', 'portada con titular y antetítulo'],
    tags: ['portada', 'editorial', 'titular'], engine: 'cover', aspect: '4:3',
    durationMs: { default: 3200, min: 1200, max: 8000 },
    text: { required: true, default: 'Idea principal', maxLength: 48, label: 'Titular' },
    palette: { background: '#121026', primary: '#f6f1e4', secondary: '#e05d7a', accent: '#f2b34c' },
    params: [
      { id: 'kicker', label: 'Antetítulo', description: 'Texto pequeño sobre el titular.', type: 'string', default: 'EDICIÓN 01', maxLength: 24 },
      { id: 'grid', label: 'Rejilla', description: 'Muestra líneas finas de rejilla.', type: 'boolean', default: true },
    ],
    effects: [{ id: 'FX-192', levels: 10, intensity: 0.18 }, { id: 'FX-183', intensity: 0.1, size: 1, seed: 5 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'objeto-salto-estela', name: 'Objeto que salta con estela',
    description: 'Pelota que avanza dando saltos, con estela de posiciones anteriores, sombra en el suelo y texto opcional arriba.',
    examples: ['objeto que salta con estela', 'pelota que rebota y deja rastro', 'icono que bota con huella'],
    tags: ['objeto', 'salto', 'estela'], engine: 'bounce-trail', aspect: '16:9',
    durationMs: { default: 2400, min: 1000, max: 6000 },
    text: { required: false, default: 'Salta', maxLength: 24, label: 'Texto' },
    palette: { background: '#0e1530', primary: '#f5f7ff', secondary: '#ff7a59', accent: '#5fe0c8' },
    params: [
      { id: 'bounces', label: 'Saltos', description: 'Número de saltos a lo largo del recorrido.', type: 'integer', default: 3, min: 1, max: 5, unit: 'saltos' },
      { id: 'trail', label: 'Estela', description: 'Cantidad de rastros que deja el objeto.', type: 'integer', default: 6, min: 0, max: 10, unit: 'pasos' },
    ],
    effects: [{ id: 'FX-182', distance: 2, intensity: 0.3 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'fondo-ambiental', name: 'Fondo ambiental',
    description: 'Fondo vivo con degradado que se mueve y partículas suaves a la deriva. Sin texto por defecto.',
    examples: ['fondo ambiental suave', 'fondo con partículas y degradado', 'fondo vivo para un texto'],
    tags: ['fondo', 'ambiente', 'partículas'], engine: 'ambient', aspect: '16:9',
    durationMs: { default: 4000, min: 1000, max: 8000 },
    text: { required: false, default: '', maxLength: 32, label: 'Texto' },
    palette: { background: '#0b1024', primary: '#eef2ff', secondary: '#4c6fff', accent: '#27d3c1' },
    params: [
      { id: 'particles', label: 'Partículas', description: 'Cantidad de puntos flotantes.', type: 'integer', default: 18, min: 0, max: 48 },
      { id: 'drift', label: 'Deriva', description: 'Dirección y fuerza del desplazamiento horizontal.', type: 'number', default: 0, min: -1, max: 1, step: 0.1 },
      { id: 'attraction', label: 'Atracción', description: 'Fuerza con la que los puntos van hacia el centro.', type: 'number', default: 0, min: 0, max: 1, step: 0.05 },
    ],
    effects: [{ id: 'FX-183', intensity: 0.12, size: 1, seed: 3 }],
    allowedEffects: [...allEffects],
    operations: ['spatial.gradient', ...baseOps],
  },
  {
    id: 'flujo-particulas', name: 'Flujo de partículas',
    description: 'Partículas que cruzan la pantalla en una dirección, como corriente de puntos sobre un degradado vivo. Receta flow del catálogo.',
    examples: ['flujo de partículas', 'partículas que cruzan la pantalla', 'fondo con corriente de puntos'],
    tags: ['fondo', 'flujo', 'partículas'], engine: 'ambient', aspect: '16:9',
    durationMs: { default: 3600, min: 1000, max: 8000 },
    text: { required: false, default: '', maxLength: 32, label: 'Texto' },
    palette: { background: '#0d1226', primary: '#f2f7ff', secondary: '#ff5d8f', accent: '#ffd166' },
    params: [
      { id: 'particles', label: 'Partículas', description: 'Cantidad de puntos flotantes.', type: 'integer', default: 24, min: 0, max: 48 },
      { id: 'drift', label: 'Deriva', description: 'Dirección y fuerza del desplazamiento horizontal.', type: 'number', default: 1, min: -1, max: 1, step: 0.1 },
      { id: 'attraction', label: 'Atracción', description: 'Fuerza con la que los puntos van hacia el centro.', type: 'number', default: 0, min: 0, max: 1, step: 0.05 },
    ],
    effects: [{ id: 'FX-183', intensity: 0.12, size: 1, seed: 9 }],
    allowedEffects: [...allEffects],
    operations: ['spatial.gradient', ...baseOps],
  },
  {
    id: 'campo-atraccion', name: 'Campo de atracción',
    description: 'Partículas que se atraen hacia el centro y se repliegan en ciclos, con efecto térmico. Receta attraction del catálogo.',
    examples: ['campo de atracción', 'partículas que se atraen al centro', 'remolino de puntos'],
    tags: ['fondo', 'atracción', 'partículas'], engine: 'ambient', aspect: '1:1',
    durationMs: { default: 3200, min: 1000, max: 8000 },
    text: { required: false, default: '', maxLength: 32, label: 'Texto' },
    palette: { background: '#0a0c18', primary: '#fff3e0', secondary: '#ff8a3d', accent: '#ffd23f' },
    params: [
      { id: 'particles', label: 'Partículas', description: 'Cantidad de puntos flotantes.', type: 'integer', default: 32, min: 0, max: 48 },
      { id: 'drift', label: 'Deriva', description: 'Dirección y fuerza del desplazamiento horizontal.', type: 'number', default: 0, min: -1, max: 1, step: 0.1 },
      { id: 'attraction', label: 'Atracción', description: 'Fuerza con la que los puntos van hacia el centro.', type: 'number', default: 0.8, min: 0, max: 1, step: 0.05 },
    ],
    effects: [{ id: 'FX-200', palette: 'inferno', intensity: 0.3 }],
    allowedEffects: [...allEffects],
    operations: ['spatial.gradient', ...baseOps],
  },
  {
    id: 'cita-editorial', name: 'Cita editorial',
    description: 'Frase grande entre comillas que aparece por líneas; atribución opcional abajo a la derecha.',
    examples: ['cita editorial', 'frase destacada con atribución', 'texto grande con comillas'],
    tags: ['cita', 'editorial', 'texto'], engine: 'editorial-quote', aspect: '16:9',
    durationMs: { default: 4200, min: 1500, max: 10000 },
    text: { required: true, default: 'La claridad también es una forma de velocidad.', maxLength: 220, label: 'Cita' },
    palette: { background: '#12132a', primary: '#f4ead8', secondary: '#8a6cff', accent: '#f0b35c' },
    params: [
      { id: 'attribution', label: 'Atribución', description: 'Autor o fuente de la cita. Vacío para omitir.', type: 'string', default: '', maxLength: 48 },
    ],
    effects: [{ id: 'FX-194', dark: [18, 14, 40], light: [246, 232, 200], contrast: 1.1, intensity: 0.25 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'tercio-inferior', name: 'Tercio inferior',
    description: 'Rótulo en la parte baja con nombre y cargo: barra de color que entra desde la izquierda con filo de acento.',
    examples: ['tercio inferior con nombre', 'rótulo de nombre y cargo', 'etiqueta en la parte baja'],
    tags: ['rótulo', 'nombre', 'inferior'], engine: 'lower-third', aspect: '16:9',
    durationMs: { default: 3000, min: 1200, max: 8000 },
    text: { required: true, default: 'Nombre Apellido', maxLength: 40, label: 'Nombre' },
    palette: { background: '#101226', primary: '#f7f4ea', secondary: '#1d6f73', accent: '#f5b454' },
    params: [
      { id: 'role', label: 'Cargo', description: 'Segunda línea bajo el nombre.', type: 'string', default: 'Supervisión', maxLength: 40 },
    ],
    effects: [],
    allowedEffects: ['FX-183', 'FX-194'],
    operations: [...baseOps],
  },
  {
    id: 'kpi', name: 'Tarjeta KPI',
    description: 'Dato destacado: número grande, etiqueta y barras que crecen por etapas dentro de una tarjeta.',
    examples: ['tarjeta de KPI', 'número grande con etiqueta', 'dato destacado con barras'],
    tags: ['kpi', 'dato', 'tarjeta'], engine: 'kpi', aspect: '16:9',
    durationMs: { default: 3000, min: 1200, max: 8000 },
    text: { required: true, default: '135', maxLength: 12, label: 'Valor' },
    palette: { background: '#10172e', primary: '#f4f8ff', secondary: '#3f7be0', accent: '#39d9b4' },
    params: [
      { id: 'caption', label: 'Etiqueta', description: 'Texto que acompaña al valor.', type: 'string', default: 'Operaciones verificadas', maxLength: 48 },
    ],
    effects: [{ id: 'FX-184', cell: 8, angleDeg: 45, intensity: 0.2 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
  {
    id: 'proceso', name: 'Proceso en tres pasos',
    description: 'Tres nodos unidos por una línea; la línea avanza y cada nodo se enciende en orden. Las etiquetas se separan por comas.',
    examples: ['proceso de tres pasos', 'diagrama de etapas animado', 'flujo de trabajo en tres nodos'],
    tags: ['proceso', 'diagrama', 'etapas'], engine: 'process', aspect: '16:9',
    durationMs: { default: 3600, min: 1500, max: 10000 },
    text: { required: true, default: 'Captura, Análisis, Entrega', maxLength: 90, label: 'Etapas' },
    palette: { background: '#0c1226', primary: '#eef5ff', secondary: '#4f8cff', accent: '#ffce54' },
    params: [],
    effects: [{ id: 'FX-189', spacing: 4, intensity: 0.2 }],
    allowedEffects: [...allEffects],
    operations: [...baseOps],
  },
];

export const motionTemplateCatalog: Readonly<{ schemaVersion: 1; catalogVersion: string; templates: readonly MotionTemplate[] }> = {
  schemaVersion: 1,
  catalogVersion: MOTION_TEMPLATE_CATALOG_VERSION,
  templates: rawTemplates.map((raw) => {
    const parsed = MotionTemplateSchema.safeParse(raw);
    if (!parsed.success) {
      const id = (raw as { id?: string })?.id ?? 'unknown';
      throw Error(`IAMOTION_TEMPLATE_CATALOG_INVALID:${id}:${parsed.error.issues[0]?.message ?? 'invalid'}`);
    }
    return parsed.data;
  }),
};

/** Clone of the full versioned catalog for machine consumption. */
export function listMotionTemplates(): MotionTemplate[] {
  return structuredClone(motionTemplateCatalog.templates) as MotionTemplate[];
}

/** Clone of one template by id, or undefined when absent. */
export function getMotionTemplate(id: string): MotionTemplate | undefined {
  const found = motionTemplateCatalog.templates.find((template) => template.id === id);
  return found ? structuredClone(found) as MotionTemplate : undefined;
}
