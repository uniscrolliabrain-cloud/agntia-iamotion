// Governed C8 executors for the talking-template pipeline: list catalog, preview scene, render scene.
import { z } from 'zod';
import {
  MOTION_TEMPLATE_CATALOG_VERSION, listMotionTemplates,
} from '../factory/templates/catalog.js';
import { compileMotionIntent, formatIntentError } from '../factory/templates/intent.js';
import { compileTemplateScene, sampleTemplateScene, type CompiledTemplateScene } from '../factory/templates/scene.js';
import { renderTemplateFramePng } from '../factory/templates/render.js';
import { encodeBase64, jsonOutput, sha256Hex } from './output.js';
import type { MotionExecutionContext } from './behavior-executor.js';
import type { MotionRenderPort } from './workflow-executors.js';
import type { MotionTemplatesPort } from './capability-package.js';

export interface TemplateExecutorsHost {
  templates?: MotionTemplatesPort;
  render?: MotionRenderPort;
}

const JobId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,199}$/);
const TemplateListInput = z.strictObject({});
const TemplatePreviewInput = z.strictObject({
  intent: z.unknown(),
  samples: z.array(z.strictObject({ timeMs: z.number().finite().min(0).max(300000) })).min(1).max(64),
  format: z.enum(['json', 'png']).default('json'),
  width: z.number().int().min(16).max(1024).optional(),
  height: z.number().int().min(16).max(1024).optional(),
});
const TemplateRenderInput = z.strictObject({
  intent: z.unknown(),
  width: z.number().int().min(16).max(4096).optional(),
  height: z.number().int().min(16).max(4096).optional(),
  alpha: z.boolean().default(false),
  byteBudget: z.number().int().min(1).max(95 * 1024 * 1024).optional(),
  atTimeMs: z.number().finite().min(0).max(300000).optional(),
});

function requirePrincipal(ctx: MotionExecutionContext) {
  if (!ctx.tenantId?.trim() || !ctx.actorId?.trim() || !ctx.idempotencyKey?.trim()) throw Error('IAMOTION_PRINCIPAL_REQUIRED');
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonicalize(item)]));
  }
  return value;
}
const canonicalText = (value: unknown) => JSON.stringify(canonicalize(value));

async function effectReceipt(
  capabilityId: string, ctx: MotionExecutionContext, input: unknown, output: unknown,
  effect: { kind: 'read' | 'write'; target: string; reversible: boolean },
) {
  return {
    schemaVersion: 1, capabilityId, catalogVersion: MOTION_TEMPLATE_CATALOG_VERSION,
    tenantId: ctx.tenantId, actorId: ctx.actorId,
    idempotencyKeySha256: await sha256Hex(`${ctx.tenantId}\n${ctx.actorId}\n${ctx.idempotencyKey}`),
    inputSha256: await sha256Hex(canonicalText(input)),
    outputSha256: await sha256Hex(canonicalText(output)),
    effect,
  };
}

function issueDetail(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue ? `${issue.path.join('.') || 'input'} ${issue.message}` : 'input inválido';
}

/** Read the versioned template catalog. Requires a template grant for capability motion.templates.list. */
export function createMotionTemplatesListExecutor(host: TemplateExecutorsHost) {
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    const input = TemplateListInput.parse(raw ?? {});
    if (!host.templates) throw Error('IAMOTION_TEMPLATE_PORT_UNAVAILABLE');
    if (!await host.templates.authorize(ctx, 'motion.templates.list', '*', MOTION_TEMPLATE_CATALOG_VERSION)) throw Error('IAMOTION_TEMPLATE_DENIED');
    ctx.signal.throwIfAborted();
    const templates = listMotionTemplates();
    const body = { schemaVersion: 1, catalogVersion: MOTION_TEMPLATE_CATALOG_VERSION, templates };
    ctx.signal.throwIfAborted();
    if (!await host.templates.authorize(ctx, 'motion.templates.list', '*', MOTION_TEMPLATE_CATALOG_VERSION)) throw Error('IAMOTION_TEMPLATE_REVOKED');
    const receipt = await effectReceipt('motion.templates.list', ctx, input, body, { kind: 'read', target: 'template-catalog', reversible: true });
    return { outcome: 'confirmed' as const, output: jsonOutput({ ...body, receipt }) };
  };
}

function resolveSize(scene: CompiledTemplateScene, width: number | undefined, height: number | undefined, fallbackWidth: number) {
  let w = width ?? Math.round((height ?? 0) * scene.width / scene.height);
  if (width === undefined && height === undefined) w = fallbackWidth;
  if (!Number.isFinite(w) || w < 16) w = 16;
  let h = height ?? Math.round(w * scene.height / scene.width);
  if (!Number.isFinite(h) || h < 16) h = 16;
  return { width: Math.round(w), height: Math.round(h) };
}

/** Preview a template applied to a validated intent. PNG images include the resolved effect chain. */
export function createMotionTemplatePreviewExecutor(host: TemplateExecutorsHost) {
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    const parsed = TemplatePreviewInput.safeParse(raw);
    if (!parsed.success) throw Error(`IAMOTION_TEMPLATE_PREVIEW_INVALID: ${issueDetail(parsed.error)}`);
    const input = parsed.data;
    const compiled = compileMotionIntent(input.intent);
    if (!compiled.ok) throw Error(formatIntentError(compiled.error));
    const resolved = compiled.resolved;
    if (!host.templates) throw Error('IAMOTION_TEMPLATE_PORT_UNAVAILABLE');
    if (!await host.templates.authorize(ctx, 'motion.templates.preview', resolved.templateId, resolved.catalogVersion)) throw Error('IAMOTION_TEMPLATE_DENIED');
    ctx.signal.throwIfAborted();
    const scene = compileTemplateScene(resolved);
    let width = 0, height = 0;
    if (input.format === 'png') {
      if (input.samples.length > 4) throw Error('IAMOTION_PREVIEW_IMAGE_BUDGET: máximo 4 muestras PNG por petición');
      const size = resolveSize(scene, input.width, input.height, 192);
      width = size.width; height = size.height;
      if (width > 1024 || height > 1024) throw Error('IAMOTION_PREVIEW_IMAGE_BUDGET: ancho y alto máximos de 1024 px');
      if (width * height * input.samples.length > 262144) {
        throw Error(`IAMOTION_PREVIEW_IMAGE_BUDGET: ${width}x${height}x${input.samples.length} supera 262144 píxeles; baja muestras o tamaño`);
      }
    }
    const frames: unknown[] = [];
    for (const sample of input.samples) {
      ctx.signal.throwIfAborted();
      const sampled = sampleTemplateScene(scene, sample.timeMs);
      const frame: Record<string, unknown> = {
        timeMs: sample.timeMs, progress: Number(sampled.progress.toFixed(6)), elements: sampled.elements,
      };
      if (input.format === 'png') {
        const rendered = renderTemplateFramePng(scene, sampled, width, height, { effects: scene.effects });
        frame.image = {
          mime: 'image/png', width: rendered.width, height: rendered.height, bytes: rendered.png.length,
          sha256: await sha256Hex(rendered.png), base64: encodeBase64(rendered.png),
        };
      }
      frames.push(frame);
    }
    ctx.signal.throwIfAborted();
    if (!await host.templates.authorize(ctx, 'motion.templates.preview', resolved.templateId, resolved.catalogVersion)) throw Error('IAMOTION_TEMPLATE_REVOKED');
    const body = {
      schemaVersion: 1, templateId: resolved.templateId, templateName: resolved.templateName,
      catalogVersion: resolved.catalogVersion, format: input.format,
      ...(input.format === 'png' ? { width, height } : {}),
      effects: scene.effects.map((step) => ({ id: step.id, enabled: step.enabled, intensity: step.intensity })),
      effectsSource: scene.effectsSource, samples: frames,
    };
    const receipt = await effectReceipt('motion.templates.preview', ctx, input, body, { kind: 'read', target: 'template-catalog', reversible: true });
    return { outcome: 'confirmed' as const, output: jsonOutput({ ...body, receipt }) };
  };
}

/** Validate an intent and dispatch a composed PNG or SVG render job to the host queue. */
export function createMotionTemplateRenderExecutor(host: TemplateExecutorsHost) {
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    const parsed = TemplateRenderInput.safeParse(raw);
    if (!parsed.success) throw Error(`IAMOTION_TEMPLATE_RENDER_INVALID: ${issueDetail(parsed.error)}`);
    const input = parsed.data;
    const compiled = compileMotionIntent(input.intent);
    if (!compiled.ok) throw Error(formatIntentError(compiled.error));
    const resolved = compiled.resolved;
    if (resolved.format !== 'png' && resolved.format !== 'svg') {
      throw Error(`IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED: format ${resolved.format} todavía no está disponible; formatos activos: png, svg`);
    }
    if (resolved.format === 'svg' && resolved.effectsSource === 'intent' && resolved.effects.length > 0) {
      throw Error('IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG: las plantillas en svg son vectoriales y no aplican efectos de raster; usa png o quita effects');
    }
    if (!host.templates) throw Error('IAMOTION_TEMPLATE_PORT_UNAVAILABLE');
    if (!await host.templates.authorize(ctx, 'motion.templates.render', resolved.templateId, resolved.catalogVersion)) throw Error('IAMOTION_TEMPLATE_DENIED');
    if (!host.render?.inspectTemplate || !host.render?.dispatchTemplate) throw Error('IAMOTION_RENDER_PORT_UNAVAILABLE');
    ctx.signal.throwIfAborted();
    const inspection = await host.render.inspectTemplate(ctx, { format: resolved.format });
    const capabilities = inspection?.capabilities;
    if (!inspection || !capabilities || !(capabilities.formats instanceof Set) || !(capabilities.alphaFormats instanceof Set) ||
        !Number.isInteger(capabilities.maxPixels) || capabilities.maxPixels <= 0 ||
        !Number.isInteger(capabilities.maxBytes) || capabilities.maxBytes <= 0 ||
        !Number.isInteger(capabilities.maxDimension) || capabilities.maxDimension <= 0 || typeof capabilities.renderer !== 'string') {
      throw Error('IAMOTION_RENDER_POLICY_INVALID');
    }
    if (!capabilities.formats.has(resolved.format)) {
      throw Error(`IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED: format ${resolved.format} no permitido por el renderer; activos: ${[...capabilities.formats].join(', ')}`);
    }
    if (input.alpha && !capabilities.alphaFormats.has(resolved.format)) {
      throw Error(`IAMOTION_RENDER_REJECTED_EXPORT_ALPHA_UNSUPPORTED: format ${resolved.format} no admite alpha`);
    }
    const scene = compileTemplateScene(resolved);
    const size = resolveSize(scene, input.width, input.height, 640);
    if (size.width > capabilities.maxDimension || size.height > capabilities.maxDimension) {
      throw Error(`IAMOTION_RENDER_REJECTED_EXPORT_BUDGET_EXCEEDED: ${size.width}x${size.height} supera ${capabilities.maxDimension}px por lado`);
    }
    if (size.width * size.height > capabilities.maxPixels) {
      throw Error(`IAMOTION_RENDER_REJECTED_EXPORT_BUDGET_EXCEEDED: ${size.width}x${size.height} supera ${capabilities.maxPixels} píxeles`);
    }
    const byteBudget = input.byteBudget ?? Math.min(8 * 1024 * 1024, capabilities.maxBytes);
    if (byteBudget > capabilities.maxBytes) {
      throw Error(`IAMOTION_RENDER_REJECTED_EXPORT_BUDGET_EXCEEDED: byteBudget supera ${capabilities.maxBytes} bytes`);
    }
    const applyEffects = resolved.format === 'png' && resolved.effects.length > 0;
    const effectsApplied = applyEffects ? resolved.effects.filter((step) => step.enabled && step.intensity > 0).map((step) => step.id) : [];
    const effectsSkipped = resolved.format === 'svg' && resolved.effectsSource === 'template' && resolved.effects.length > 0;
    const atTimeMs = input.atTimeMs ?? resolved.durationMs;
    ctx.signal.throwIfAborted();
    if (!await host.templates.authorize(ctx, 'motion.templates.render', resolved.templateId, resolved.catalogVersion)) throw Error('IAMOTION_TEMPLATE_REVOKED');
    const payload = {
      schemaVersion: 1, scene,
      options: { format: resolved.format, width: size.width, height: size.height, alpha: input.alpha, byteBudget, atTimeMs, applyEffects },
    };
    const dispatched = await host.render.dispatchTemplate(ctx, payload);
    const jobId = JobId.parse(dispatched?.jobId);
    const body = {
      schemaVersion: 1, status: 'requested', jobId, templateId: resolved.templateId, format: resolved.format,
      width: size.width, height: size.height, alpha: input.alpha, atTimeMs,
      renderer: capabilities.renderer, sourceRevision: inspection.currentRevision,
      effects: effectsApplied, effectsSkipped,
    };
    const receipt = await effectReceipt('motion.templates.render', ctx, input, body, { kind: 'write', target: 'render-job-queue', reversible: false });
    return { outcome: 'accepted' as const, externalRef: jobId, output: jsonOutput({ ...body, receipt }) };
  };
}
