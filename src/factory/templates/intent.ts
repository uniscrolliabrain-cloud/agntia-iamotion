// Intent contract: a natural-language request already interpreted by an external LLM.
// The engine validates it against template limits and never returns a silent bad result.
import { z } from 'zod';
import { EffectChainSchema, type EffectStep } from '../graphics/effect-chain.js';
import {
  MOTION_TEMPLATE_CATALOG_VERSION, contrastRatio, getMotionTemplate, hexToRgb, type MotionTemplate,
  type MotionTemplateParam, type TemplateAspect, type TemplateEngine,
} from './catalog.js';

export const intentFormats = ['png', 'svg', 'mp4', 'webm', 'webp'] as const;
export type IntentFormat = typeof intentFormats[number];
export type Rgb = readonly [number, number, number];

export const MotionColorName = z.enum(['primary', 'secondary', 'accent', 'background']);
export type MotionColorName = z.infer<typeof MotionColorName>;

/** Structural input contract. Semantic limits are checked against the chosen template. */
export const MotionIntentSchema = z.strictObject({
  templateId: z.string().min(1).max(64),
  text: z.string().max(400).optional(),
  colors: z.strictObject({
    primary: z.string().max(7).optional(), secondary: z.string().max(7).optional(),
    accent: z.string().max(7).optional(), background: z.string().max(7).optional(),
  }).optional(),
  speed: z.number().finite().optional(),
  intensity: z.number().finite().optional(),
  format: z.string().min(1).max(16),
  durationMs: z.number().int().optional(),
  params: z.record(z.string().max(48), z.union([z.number().finite(), z.string().max(240), z.boolean()])).optional(),
  effects: z.array(z.unknown()).max(16).optional(),
});
export type MotionIntentInput = z.infer<typeof MotionIntentSchema>;

export interface MotionIntentError {
  code: string;
  field: string;
  expected: string;
  hint: string;
}
export type MotionIntentResult = { ok: true; resolved: ResolvedMotionIntent } | { ok: false; error: MotionIntentError };

export interface ResolvedMotionIntent {
  schemaVersion: 1;
  catalogVersion: string;
  templateId: string;
  templateName: string;
  engine: TemplateEngine;
  aspect: TemplateAspect;
  format: IntentFormat;
  text: string;
  palette: { background: Rgb; primary: Rgb; secondary: Rgb; accent: Rgb };
  paletteHex: { background: string; primary: string; secondary: string; accent: string };
  speed: number;
  intensity: number;
  durationMs: number;
  params: Record<string, number | string | boolean>;
  effects: EffectStep[];
  effectsSource: 'template' | 'intent' | 'none';
}

const fail = (code: string, field: string, expected: string, hint: string): MotionIntentResult =>
  ({ ok: false, error: { code, field, expected, hint } });

/** One-line, actionable error text. Every failure is a correctable user/LLM mistake. */
export function formatIntentError(error: MotionIntentError): string {
  return `${error.code}: ${error.field} ${error.expected} (${error.hint})`;
}

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/u;

function validateParam(param: MotionTemplateParam, value: number | string | boolean): MotionIntentResult | undefined {
  const field = `params.${param.id}`;
  if (param.type === 'number' || param.type === 'integer') {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return fail('IAMOTION_INTENT_PARAM_INVALID', field, `debe ser un número`, `parámetro "${param.label}"`);
    }
    if (param.type === 'integer' && !Number.isInteger(value)) {
      return fail('IAMOTION_INTENT_PARAM_INVALID', field, `debe ser un entero`, `parámetro "${param.label}"`);
    }
    if (value < param.min || value > param.max) {
      return fail('IAMOTION_INTENT_PARAM_OUT_OF_RANGE', field, `debe estar entre ${param.min} y ${param.max}`, `parámetro "${param.label}"`);
    }
  } else if (param.type === 'boolean') {
    if (typeof value !== 'boolean') return fail('IAMOTION_INTENT_PARAM_INVALID', field, 'debe ser verdadero o falso', `parámetro "${param.label}"`);
  } else if (param.type === 'enum') {
    if (typeof value !== 'string' || !param.values.includes(value)) {
      return fail('IAMOTION_INTENT_PARAM_INVALID', field, `debe ser uno de: ${param.values.join(', ')}`, `parámetro "${param.label}"`);
    }
  } else if (param.type === 'string') {
    if (typeof value !== 'string') return fail('IAMOTION_INTENT_PARAM_INVALID', field, 'debe ser texto', `parámetro "${param.label}"`);
    if (value.length > param.maxLength) {
      return fail('IAMOTION_INTENT_PARAM_TOO_LONG', field, `debe tener ${param.maxLength} caracteres como máximo`, `parámetro "${param.label}"`);
    }
  }
  return undefined;
}

/** Validate an external-LLM interpretation against the template catalog. Deterministic; no network. */
export function compileMotionIntent(raw: unknown): MotionIntentResult {
  const parsed = MotionIntentSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path?.length ? issue.path.join('.') : 'intent';
    const expected = issue?.code === 'unrecognized_keys' ? `no admite campos extra: ${(issue.keys ?? []).join(', ')}` : 'forma inválida';
    return fail('IAMOTION_INTENT_INVALID', field, expected, 'revisa el contrato MotionIntent');
  }
  const input = parsed.data;
  const template: MotionTemplate | undefined = getMotionTemplate(input.templateId);
  if (!template) {
    return fail('IAMOTION_TEMPLATE_UNKNOWN', 'templateId', `"${input.templateId}" no existe`, 'usa motion.templates.list para ver las plantillas disponibles');
  }

  // Text
  const rawText = typeof input.text === 'string' ? input.text.replace(/\s+/gu, ' ').trim() : undefined;
  let text: string;
  if (rawText === undefined || rawText.length === 0) {
    if (template.text.required) {
      return fail('IAMOTION_INTENT_TEXT_REQUIRED', 'text', 'es obligatorio para esta plantilla', `plantilla "${template.name}"`);
    }
    text = template.text.default;
  } else {
    if (rawText.length > template.text.maxLength) {
      return fail('IAMOTION_INTENT_TEXT_TOO_LONG', 'text', `admite ${template.text.maxLength} caracteres como máximo`, `plantilla "${template.name}"`);
    }
    text = rawText;
  }

  // Colours
  const paletteHex: ResolvedMotionIntent['paletteHex'] = { ...template.palette };
  if (input.colors) {
    for (const key of ['primary', 'secondary', 'accent', 'background'] as const) {
      const value = input.colors[key];
      if (value === undefined) continue;
      if (!COLOR_PATTERN.test(value)) {
        return fail('IAMOTION_INTENT_COLOR_INVALID', `colors.${key}`, 'debe ser un color #rrggbb', 'por ejemplo #f4f0e6');
      }
      paletteHex[key] = value.toLowerCase();
    }
  }
  const ratio = contrastRatio(paletteHex.primary, paletteHex.background);
  if (ratio < 3) {
    return fail('IAMOTION_INTENT_COLOR_CONTRAST', 'colors', `contraste texto/fondo ${ratio.toFixed(2)} menor que 3.0`,
      'cambia primary o background para que el texto se lea');
  }
  if (template.engine === 'lower-third' || template.engine === 'transition') {
    const panelRatio = contrastRatio(paletteHex.primary, paletteHex.secondary);
    if (panelRatio < 3) {
      return fail('IAMOTION_INTENT_COLOR_CONTRAST', 'colors', `contraste texto/panel ${panelRatio.toFixed(2)} menor que 3.0`,
        'cambia primary o secondary para que el texto sobre el panel se lea');
    }
  }

  // Motion
  const speed = input.speed ?? 1;
  if (!(speed >= 0.25 && speed <= 3)) {
    return fail('IAMOTION_INTENT_SPEED_OUT_OF_RANGE', 'speed', 'debe estar entre 0.25 y 3', '1 es la velocidad normal');
  }
  const intensity = input.intensity ?? 0.6;
  if (!(intensity >= 0 && intensity <= 1)) {
    return fail('IAMOTION_INTENT_INTENSITY_OUT_OF_RANGE', 'intensity', 'debe estar entre 0 y 1', '0.6 es el valor por defecto');
  }
  if (!(intentFormats as readonly string[]).includes(input.format)) {
    return fail('IAMOTION_INTENT_FORMAT_UNSUPPORTED', 'format', `debe ser uno de: ${intentFormats.join(', ')}`, 'png y svg ya se renderizan; mp4, webm y webp están preparados');
  }
  const format = input.format as IntentFormat;
  const durationMs = input.durationMs ?? template.durationMs.default;
  if (durationMs < template.durationMs.min || durationMs > template.durationMs.max) {
    return fail('IAMOTION_INTENT_DURATION_OUT_OF_RANGE', 'durationMs', `debe estar entre ${template.durationMs.min} y ${template.durationMs.max} ms`, `plantilla "${template.name}"`);
  }

  // Template params
  const params: Record<string, number | string | boolean> = {};
  const declared = new Map(template.params.map((param) => [param.id, param]));
  for (const key of Object.keys(input.params ?? {})) {
    if (!declared.has(key)) {
      return fail('IAMOTION_INTENT_PARAM_UNKNOWN', `params.${key}`, 'no existe en esta plantilla',
        declared.size ? `parámetros válidos: ${[...declared.keys()].join(', ')}` : 'esta plantilla no tiene parámetros');
    }
  }
  for (const param of template.params) {
    const value = input.params?.[param.id] ?? param.default;
    const error = validateParam(param, value);
    if (error) return error;
    params[param.id] = value;
  }

  // Effects
  let effects: EffectStep[];
  let effectsSource: ResolvedMotionIntent['effectsSource'];
  if (input.effects !== undefined) {
    if (input.effects.length < 1 || input.effects.length > 4) {
      return fail('IAMOTION_INTENT_EFFECT_INVALID', 'effects', 'debe tener entre 1 y 4 efectos', 'omite effects para usar el conjunto por defecto de la plantilla');
    }
    const chain = EffectChainSchema.safeParse({ schemaVersion: 1, steps: input.effects });
    if (!chain.success) {
      const issue = chain.error.issues[0];
      const field = issue?.path?.length ? `effects.${issue.path.join('.')}` : 'effects';
      return fail('IAMOTION_INTENT_EFFECT_INVALID', field, 'paso de efecto inválido',
        'cada efecto usa solo sus propios parámetros dentro de su rango');
    }
    const allowed = new Set<string>(template.allowedEffects);
    for (const step of chain.data.steps) {
      if (!allowed.has(step.id)) {
        return fail('IAMOTION_INTENT_EFFECT_UNSUPPORTED', 'effects', `efecto ${step.id} no permitido en esta plantilla`,
          `permitidos: ${template.allowedEffects.join(', ')}`);
      }
    }
    effects = chain.data.steps as EffectStep[];
    effectsSource = 'intent';
  } else {
    effects = template.effects as EffectStep[];
    effectsSource = effects.length ? 'template' : 'none';
  }

  return {
    ok: true,
    resolved: {
      schemaVersion: 1, catalogVersion: MOTION_TEMPLATE_CATALOG_VERSION, templateId: template.id, templateName: template.name,
      engine: template.engine, aspect: template.aspect, format, text,
      palette: {
        background: hexToRgb(paletteHex.background) as Rgb, primary: hexToRgb(paletteHex.primary) as Rgb,
        secondary: hexToRgb(paletteHex.secondary) as Rgb, accent: hexToRgb(paletteHex.accent) as Rgb,
      },
      paletteHex, speed, intensity, durationMs, params, effects, effectsSource,
    },
  };
}
