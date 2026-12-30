// Local governed render job queue. Deterministic single-process worker with optional disk persistence.
// It renders both legacy export cards and real composed template scenes (PNG with effects, sanitized SVG).
import { z } from 'zod';
import { ExportSpecSchema, type ExportFormat, type ExportSpec } from '../renderers/export-spec.js';
import { buildExportCardImage, renderExportCard } from '../renderers/web/raster.js';
import { encodePng } from '../renderers/web/png.js';
import { applyEffectChain, EffectChainSchema } from '../graphics/effect-chain.js';
import { sampleTemplateScene, type CompiledTemplateScene } from '../templates/scene.js';
import { renderTemplateFramePng, renderTemplateFrameSvg } from '../templates/render.js';
import type { MotionExecutionContext } from '../../sdk/behavior-executor.js';
import type { MotionJobsPort, MotionRenderInspection, MotionRenderPort, MotionTemplateRenderInspection } from '../../sdk/workflow-executors.js';
import { sha256Hex } from '../../sdk/output.js';

const JobId = z.string().regex(/^job-[a-f0-9]{24}$/);
const JobStatus = z.enum(['queued', 'running', 'succeeded', 'failed', 'cancelled']);
const Artifact = z.strictObject({ format: z.enum(['png', 'webp', 'svg', 'glb', 'webm', 'mp4']), bytes: z.number().int().min(1) });
const StoredJobSchema = z.strictObject({
  jobId: JobId, tenantId: z.string().min(1), actorId: z.string().min(1), idempotencyKey: z.string().min(1),
  canonicalSpec: z.string().min(1), spec: z.record(z.string(), z.unknown()),
  status: JobStatus, progress: z.number().min(0).max(1).optional(), error: z.string().max(500).optional(),
  artifacts: z.array(Artifact).max(32).optional(), artifactFile: z.string().max(200).optional(),
  effects: z.array(z.unknown()).max(16).optional(),
  kind: z.literal('template').optional(), template: z.unknown().optional(),
  createdAt: z.string().min(1), updatedAt: z.string().min(1),
});
type StoredJob = z.infer<typeof StoredJobSchema>;

const TemplateJobOptions = z.strictObject({
  format: z.enum(['png', 'svg']), width: z.number().int().min(16).max(2048), height: z.number().int().min(16).max(2048),
  alpha: z.boolean(), byteBudget: z.number().int().min(1), atTimeMs: z.number().finite().min(0).max(300000),
  applyEffects: z.boolean(),
});
const TemplateJobPayloadSchema = z.strictObject({ schemaVersion: z.literal(1), scene: z.unknown(), options: TemplateJobOptions });
function isCompiledScene(value: unknown): value is CompiledTemplateScene {
  if (!value || typeof value !== 'object') return false;
  const scene = value as Record<string, unknown>;
  return typeof scene.engine === 'string' && typeof scene.templateId === 'string' && typeof scene.height === 'number' &&
    Number.isFinite(scene.height) && scene.height > 0 && typeof scene.width === 'number' &&
    !!scene.palette && typeof scene.palette === 'object' && Array.isArray(scene.effects);
}

export interface LocalMotionBackendOptions {
  /** Directory for durable jobs and artifacts. Requires a Node runtime. Omit for an in-memory queue. */
  storeDir?: string;
  renderer?: string;
  /** Revision reported to the export validator; defaults to 1. */
  currentRevision?: number | ((ctx: MotionExecutionContext, spec: unknown) => number | Promise<number>);
  maxJobs?: number;
}
export interface LocalMotionPublicJob {
  jobId: string; status: z.infer<typeof JobStatus>; progress?: number; error?: string;
  artifacts?: Array<{ format: ExportFormat; bytes: number }>;
}

interface NodeFs {
  mkdir(path: string, options: { recursive: true }): Promise<unknown>;
  readFile(path: string, encoding: 'utf8'): Promise<string>;
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: string | Uint8Array, options?: { flag?: string }): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  readdir(path: string): Promise<string[]>;
  unlink(path: string): Promise<void>;
}
let fsModule: Promise<NodeFs> | undefined;
function nodeFs(): Promise<NodeFs> {
  if (!fsModule) fsModule = import(('node:' + 'fs/promises') as string).then((mod) => mod as unknown as NodeFs);
  return fsModule;
}
const joinPath = (base: string, ...parts: string[]) => [base.replace(/\/+$/u, ''), ...parts].join('/');
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)])) : value;

function publicRecord(job: StoredJob): LocalMotionPublicJob {
  const record: LocalMotionPublicJob = { jobId: job.jobId, status: job.status };
  if (job.progress !== undefined) record.progress = job.progress;
  if (job.error !== undefined) record.error = job.error;
  if (job.artifacts !== undefined) record.artifacts = job.artifacts.map((artifact) => ({ ...artifact }));
  return record;
}

export interface LocalMotionJobQueue extends MotionRenderPort, MotionJobsPort {
  /** Process queued jobs in creation order with the deterministic local renderer. */
  drain(): Promise<void>;
  /** Cancel a queued job owned by the caller. */
  cancel(ctx: MotionExecutionContext, jobId: string): Promise<LocalMotionPublicJob | undefined>;
  readonly renderer: string;
}

/** Create a local render queue that validates, renders and stores bounded artifacts deterministically. */
export function createLocalMotionJobQueue(options: LocalMotionBackendOptions = {}): LocalMotionJobQueue {
  const renderer = options.renderer ?? 'iamotion-local';
  if (!/^[a-z0-9-]{1,64}$/u.test(renderer)) throw Error('IAMOTION_RENDERER_ID_INVALID');
  const maxJobs = options.maxJobs ?? 256;
  if (!Number.isSafeInteger(maxJobs) || maxJobs < 1 || maxJobs > 10000) throw Error('IAMOTION_JOB_QUEUE_CONFIG_INVALID');
  const storeDir = options.storeDir;
  const jobs = new Map<string, StoredJob>();
  const byKey = new Map<string, string>();
  let initialization: Promise<void> | undefined;
  let clock = 0;
  const now = () => new Date(Date.UTC(2026, 0, 1) + (clock++) * 1000).toISOString();

  const capabilities = {
    renderer, formats: new Set<ExportFormat>(['png', 'svg']), alphaFormats: new Set<ExportFormat>(['png']),
    sanitizedSvg: true, maxPixels: 1_048_576, maxBytes: 8 * 1024 * 1024, maxFrames: 60,
  } as const;
  const templateCapabilities: MotionTemplateRenderInspection = {
    renderer, formats: new Set<ExportFormat>(['png', 'svg']), alphaFormats: new Set<ExportFormat>(['png', 'svg']),
    maxPixels: 1_048_576, maxBytes: 8 * 1024 * 1024, maxDimension: 2048,
  };

  async function writeJob(job: StoredJob) {
    if (!storeDir) return;
    const fs = await nodeFs();
    const dir = joinPath(storeDir, 'jobs');
    await fs.mkdir(dir, { recursive: true });
    const target = joinPath(dir, `${job.jobId}.json`);
    const temporary = `${target}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(job, null, 2) + '\n');
    await fs.rename(temporary, target);
  }
  async function init() {
    if (!initialization) initialization = (async () => {
      if (!storeDir) return;
      const fs = await nodeFs();
      const dir = joinPath(storeDir, 'jobs');
      await fs.mkdir(dir, { recursive: true });
      await fs.mkdir(joinPath(storeDir, 'artifacts'), { recursive: true });
      for (const entry of await fs.readdir(dir)) {
        if (!entry.endsWith('.json')) continue;
        let raw: unknown;
        try { raw = JSON.parse(await fs.readFile(joinPath(dir, entry), 'utf8')); } catch { throw Error('IAMOTION_JOB_STORE_INVALID'); }
        const parsed = StoredJobSchema.safeParse(raw);
        if (!parsed.success || `${parsed.data.jobId}.json` !== entry) throw Error('IAMOTION_JOB_STORE_INVALID');
        const job = parsed.data as StoredJob;
        const key = JSON.stringify([job.tenantId, job.actorId, job.idempotencyKey]);
        if (jobs.has(job.jobId) || byKey.has(key)) throw Error('IAMOTION_JOB_STORE_INVALID');
        jobs.set(job.jobId, job);
        byKey.set(key, job.jobId);
      }
    })().catch((error) => { initialization = undefined; throw error; });
    return initialization;
  }

  async function enqueue(ctx: MotionExecutionContext, canonicalSpec: string, build: (jobId: string, timestamp: string) => StoredJob) {
    await init();
    ctx.signal.throwIfAborted();
    const key = JSON.stringify([ctx.tenantId, ctx.actorId, ctx.idempotencyKey]);
    const existingId = byKey.get(key);
    if (existingId) {
      const existing = jobs.get(existingId)!;
      if (existing.canonicalSpec !== canonicalSpec) throw Error('IAMOTION_RENDER_IDEMPOTENCY_CONFLICT');
      return { jobId: existing.jobId };
    }
    if (jobs.size >= maxJobs) throw Error('IAMOTION_JOB_QUEUE_FULL');
    const jobId = `job-${(await sha256Hex(key)).slice(0, 24)}`;
    if (!JobId.safeParse(jobId).success || jobs.has(jobId)) throw Error('IAMOTION_JOB_QUEUE_CONFLICT');
    const timestamp = now();
    const job = build(jobId, timestamp);
    jobs.set(jobId, job);
    byKey.set(key, jobId);
    await writeJob(job);
    return { jobId };
  }

  const queue: LocalMotionJobQueue = {
    renderer,
    async inspect(_ctx, spec) {
      await init();
      void spec;
      const revision = options.currentRevision ?? 1;
      const currentRevision = typeof revision === 'function' ? await revision(_ctx, spec) : revision;
      if (!Number.isSafeInteger(currentRevision) || currentRevision < 0) return undefined;
      const inspection: MotionRenderInspection = {
        capabilities: { ...capabilities, formats: new Set(capabilities.formats), alphaFormats: new Set(capabilities.alphaFormats) },
        currentRevision,
      };
      return inspection;
    },
    async inspectTemplate(_ctx, request) {
      await init();
      void request;
      const revision = typeof options.currentRevision === 'number' ? options.currentRevision : 1;
      return {
        capabilities: { ...templateCapabilities, formats: new Set(templateCapabilities.formats), alphaFormats: new Set(templateCapabilities.alphaFormats) },
        currentRevision: Number.isSafeInteger(revision) && revision >= 0 ? revision : 1,
      };
    },
    async dispatch(ctx, rawSpec, effectsInput) {
      await init();
      ctx.signal.throwIfAborted();
      const parsed = ExportSpecSchema.safeParse(rawSpec);
      if (!parsed.success) throw Error('IAMOTION_RENDER_REJECTED_INVALID_EXPORT_SPEC');
      const spec = parsed.data as ExportSpec;
      let effects: unknown[] | undefined;
      if (effectsInput !== undefined) {
        const chain = EffectChainSchema.safeParse({ schemaVersion: 1, steps: effectsInput });
        if (!chain.success) throw Error('IAMOTION_RENDER_REJECTED_INVALID_EFFECTS');
        if (spec.format !== 'png') throw Error('IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG');
        effects = chain.data.steps;
      }
      const canonicalSpec = JSON.stringify(canonical({ kind: 'export', spec, effects: effects ?? null }));
      return enqueue(ctx, canonicalSpec, (jobId, timestamp) => ({
        jobId, tenantId: ctx.tenantId, actorId: ctx.actorId, idempotencyKey: ctx.idempotencyKey,
        canonicalSpec, spec: spec as unknown as Record<string, unknown>, status: 'queued',
        ...(effects ? { effects } : {}), createdAt: timestamp, updatedAt: timestamp,
      }));
    },
    async dispatchTemplate(ctx, payload) {
      await init();
      ctx.signal.throwIfAborted();
      const parsed = TemplateJobPayloadSchema.safeParse(payload);
      if (!parsed.success) throw Error('IAMOTION_TEMPLATE_RENDER_INVALID: payload de trabajo inválido');
      if (!isCompiledScene(parsed.data.scene)) throw Error('IAMOTION_TEMPLATE_SCENE_INVALID');
      const canonicalSpec = JSON.stringify(canonical({ kind: 'template', template: parsed.data }));
      return enqueue(ctx, canonicalSpec, (jobId, timestamp) => ({
        jobId, tenantId: ctx.tenantId, actorId: ctx.actorId, idempotencyKey: ctx.idempotencyKey,
        canonicalSpec, spec: {}, kind: 'template', template: parsed.data, status: 'queued',
        createdAt: timestamp, updatedAt: timestamp,
      }));
    },
    async read(ctx, jobId) {
      await init();
      const job = jobs.get(jobId);
      if (!job || job.tenantId !== ctx.tenantId || job.actorId !== ctx.actorId) return undefined;
      return publicRecord(job);
    },
    async drain() {
      await init();
      const pending = [...jobs.values()].filter((job) => job.status === 'queued')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.jobId.localeCompare(b.jobId));
      for (const job of pending) {
        job.status = 'running';
        job.progress = 0.25;
        job.updatedAt = now();
        await writeJob(job);
        try {
          let bytes: Uint8Array;
          let format: ExportFormat;
          if (job.kind === 'template') {
            const payload = TemplateJobPayloadSchema.parse(job.template);
            const scene = payload.scene as CompiledTemplateScene;
            if (!isCompiledScene(scene)) throw Error('IAMOTION_TEMPLATE_SCENE_INVALID');
            format = payload.options.format;
            const sampled = sampleTemplateScene(scene, payload.options.atTimeMs);
            if (format === 'svg') {
              bytes = renderTemplateFrameSvg(scene, sampled, payload.options.atTimeMs, {
                transparent: payload.options.alpha, width: payload.options.width, height: payload.options.height,
              });
            } else {
              const rendered = renderTemplateFramePng(scene, sampled, payload.options.width, payload.options.height, {
                effects: payload.options.applyEffects ? scene.effects : [], transparent: payload.options.alpha,
              });
              bytes = rendered.png;
            }
            if (bytes.length > payload.options.byteBudget) throw Error('EXPORT_BYTE_BUDGET_EXCEEDED');
          } else {
            const spec = ExportSpecSchema.parse(job.spec) as ExportSpec;
            if (spec.format !== 'png' && spec.format !== 'svg') throw Error('EXPORT_FORMAT_UNSUPPORTED');
            format = spec.format;
            const seed = JSON.stringify([renderer, spec.renderer, spec.sourceRevision, spec.format, spec.width, spec.height, spec.alpha, spec.byteBudget, spec.colorSpace]);
            if (spec.format === 'svg') {
              if (job.effects?.length) throw Error('IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG');
              bytes = renderExportCard({
                renderer: spec.renderer, sourceRevision: spec.sourceRevision,
                format: spec.format, width: spec.width, height: spec.height, alpha: spec.alpha,
              }, seed);
            } else if (job.effects?.length) {
              const image = buildExportCardImage({
                renderer: spec.renderer, sourceRevision: spec.sourceRevision, width: spec.width, height: spec.height, alpha: spec.alpha,
              }, seed);
              const chain = EffectChainSchema.parse({ schemaVersion: 1, steps: job.effects });
              bytes = encodePng(spec.width, spec.height, applyEffectChain(image, chain).rgba);
            } else {
              bytes = renderExportCard({
                renderer: spec.renderer, sourceRevision: spec.sourceRevision,
                format: spec.format, width: spec.width, height: spec.height, alpha: spec.alpha,
              }, seed);
            }
            if (bytes.length > spec.byteBudget) throw Error('EXPORT_BYTE_BUDGET_EXCEEDED');
          }
          if (storeDir) {
            const fs = await nodeFs();
            const artifactFile = `${job.jobId}.${format}`;
            const target = joinPath(storeDir, 'artifacts', artifactFile);
            const temporary = `${target}.tmp`;
            await fs.writeFile(temporary, bytes);
            await fs.rename(temporary, target);
            job.artifactFile = artifactFile;
          }
          job.status = 'succeeded';
          job.progress = 1;
          job.artifacts = [{ format, bytes: bytes.length }];
          delete job.error;
        } catch (error) {
          job.status = 'failed';
          job.progress = 1;
          job.error = (error instanceof Error ? error.message : 'IAMOTION_RENDER_FAILED').slice(0, 500);
          delete job.artifacts;
          delete job.artifactFile;
        }
        job.updatedAt = now();
        await writeJob(job);
      }
    },
    async cancel(ctx, jobId) {
      await init();
      const job = jobs.get(jobId);
      if (!job || job.tenantId !== ctx.tenantId || job.actorId !== ctx.actorId) return undefined;
      if (job.status === 'queued') {
        job.status = 'cancelled';
        job.progress = 1;
        job.updatedAt = now();
        await writeJob(job);
      }
      return publicRecord(job);
    },
  };
  return queue;
}
