import { z } from 'zod';
import { integrationStatus } from '../integration/host.js';
import { runMotionDraft, type DraftProvider } from '../llm/proposal-runner.js';
import { ScopedLexicalIndex } from '../factory/assets/retrieval.js';
import type { ScopedBriefAccess } from '../factory/assets/proposal-context.js';
import { validateExportSpec, type ExportCapabilities, type ExportFormat, type ExportSpec } from '../factory/renderers/export-spec.js';
import { EffectChainSchema, type EffectStep } from '../factory/graphics/effect-chain.js';
import type { MotionExecutionContext } from './behavior-executor.js';
import { jsonOutput } from './output.js';

const JobId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,199}$/);
const ProposalInput = z.strictObject({ query: z.string().min(1).max(512), promptVersion: z.literal(1) });
const RenderInput = z.strictObject({ spec: z.unknown(), effects: z.array(z.unknown()).max(16).optional() });
const JobInput = z.strictObject({ jobId: JobId });
const JobArtifact = z.strictObject({
  format: z.enum(['png', 'webp', 'svg', 'glb', 'webm', 'mp4']),
  bytes: z.number().int().min(1).max(95 * 1024 * 1024).optional(),
});
const JobRecord = z.strictObject({
  jobId: JobId, status: z.enum(['queued', 'running', 'succeeded', 'failed', 'cancelled']),
  progress: z.number().min(0).max(1).optional(), error: z.string().max(500).optional(),
  artifacts: z.array(JobArtifact).max(32).optional(),
});
export type MotionJobRecord = z.infer<typeof JobRecord>;

/** Host-resolved proposal inputs. Identity, scope and approved assets stay host-owned. */
export interface MotionProposalContext {
  index: ScopedLexicalIndex;
  access: ScopedBriefAccess;
  config: unknown;
  provider?: DraftProvider;
}
export interface MotionProposalPort {
  resolve(ctx: MotionExecutionContext, request: Readonly<{ query: string; promptVersion: 1 }>): Promise<MotionProposalContext | undefined>;
}
export interface MotionRenderInspection {
  capabilities: ExportCapabilities;
  currentRevision: number;
}
/** Renderer capabilities for composed template scenes (PNG/SVG now; video prepared). */
export interface MotionTemplateRenderInspection {
  renderer: string;
  formats: ReadonlySet<ExportFormat>;
  alphaFormats: ReadonlySet<ExportFormat>;
  maxPixels: number;
  maxBytes: number;
  maxDimension: number;
}
/** Governed render dispatch. The host owns the queue, workers and artifact storage. */
export interface MotionRenderPort {
  inspect(ctx: MotionExecutionContext, spec: unknown): Promise<MotionRenderInspection | undefined>;
  dispatch(ctx: MotionExecutionContext, spec: ExportSpec, effects?: readonly EffectStep[]): Promise<{ jobId: string }>;
  /** Optional composed-scene render path used by motion.templates.render. */
  inspectTemplate?(ctx: MotionExecutionContext, request: Readonly<{ format: string }>): Promise<{ capabilities: MotionTemplateRenderInspection; currentRevision: number } | undefined>;
  dispatchTemplate?(ctx: MotionExecutionContext, payload: unknown): Promise<{ jobId: string }>;
}
export interface MotionJobsPort {
  read(ctx: MotionExecutionContext, jobId: string): Promise<unknown>;
}
export interface MotionWorkflowHost {
  assets?: unknown;
  proposal?: MotionProposalPort;
  render?: MotionRenderPort;
  jobs?: MotionJobsPort;
}
export interface MotionStatusInfo {
  version: string;
  capabilities: readonly string[];
}

function requirePrincipal(ctx: MotionExecutionContext) {
  if (!ctx.tenantId?.trim() || !ctx.actorId?.trim() || !ctx.idempotencyKey?.trim()) throw Error('IAMOTION_PRINCIPAL_REQUIRED');
}
function validAccess(access: unknown): access is ScopedBriefAccess {
  if (!access || typeof access !== 'object') return false;
  const value = access as Record<string, unknown>;
  return typeof value.scope === 'string' && value.authorizedScopes instanceof Set &&
    (value.locale === 'es' || value.locale === 'en') && value.approvedAssetsByVisualId instanceof Map &&
    typeof value.characterBudget === 'number';
}
const ExportCapabilityShape = z.object({
  renderer: z.string().min(1).max(64),
  formats: z.instanceof(Set),
  alphaFormats: z.instanceof(Set),
  sanitizedSvg: z.boolean(),
  maxPixels: z.number().int().positive(),
  maxBytes: z.number().int().positive(),
  maxFrames: z.number().int().positive(),
});
function renderCapabilities(value: unknown): ExportCapabilities | undefined {
  const parsed = ExportCapabilityShape.safeParse(value);
  return parsed.success ? parsed.data as unknown as ExportCapabilities : undefined;
}

/** Read-only package status. Never claims activation, network or rendering. */
export function createMotionStatusExecutor(host: MotionWorkflowHost, info: MotionStatusInfo) {
  const capabilities = [...info.capabilities].sort();
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    z.strictObject({}).parse(raw ?? {});
    ctx.signal.throwIfAborted();
    return { outcome: 'confirmed' as const, output: jsonOutput({
      schemaVersion: 1, packageName: '@agntia/motion', version: info.version, contractVersion: 1,
      origin: 'agntia-iamotion', phase: 1, localOnly: true,
      integration: { ...integrationStatus }, capabilities,
      ports: { assets: host.assets !== undefined, proposal: host.proposal !== undefined,
        render: host.render !== undefined, jobs: host.jobs !== undefined },
    }) };
  };
}

/** Draft a MotionSpec v1 from a host-authorised scoped brief. Proposal only; never persisted. */
export function createMotionProposalExecutor(host: MotionWorkflowHost) {
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    const input = ProposalInput.parse(raw);
    if (!host.proposal) throw Error('IAMOTION_PROPOSAL_PORT_UNAVAILABLE');
    const context = await host.proposal.resolve(ctx, input);
    if (!context || !(context.index instanceof ScopedLexicalIndex) || !validAccess(context.access)) {
      throw Error('IAMOTION_PROPOSAL_CONTEXT_INVALID');
    }
    ctx.signal.throwIfAborted();
    let result: Awaited<ReturnType<typeof runMotionDraft>>;
    try {
      result = await runMotionDraft(input, context.index, context.access, context.config, context.provider, ctx.signal);
    } catch {
      throw Error('IAMOTION_PROPOSAL_CONTEXT_INVALID');
    }
    ctx.signal.throwIfAborted();
    if (result.status !== 'proposal_only') throw Error('IAMOTION_PROPOSAL_' + result.status.toUpperCase());
    return { outcome: 'confirmed' as const, output: jsonOutput(result) };
  };
}

/** Validate an export spec against host renderer policy and dispatch it. No local render. */
export function createMotionRenderExecutor(host: MotionWorkflowHost) {
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    const input = RenderInput.parse(raw);
    if (!host.render) throw Error('IAMOTION_RENDER_PORT_UNAVAILABLE');
    const inspection = await host.render.inspect(ctx, input.spec);
    if (!inspection || !Number.isSafeInteger(inspection.currentRevision) || inspection.currentRevision < 0) {
      throw Error('IAMOTION_RENDER_POLICY_INVALID');
    }
    const capabilities = renderCapabilities(inspection.capabilities);
    if (!capabilities) throw Error('IAMOTION_RENDER_POLICY_INVALID');
    const validated = validateExportSpec(input.spec, capabilities, inspection.currentRevision);
    if (!validated.ok) throw Error('IAMOTION_RENDER_REJECTED_' + validated.code);
    let effects: EffectStep[] | undefined;
    if (input.effects !== undefined) {
      const chain = EffectChainSchema.safeParse({ schemaVersion: 1, steps: input.effects });
      if (!chain.success) throw Error('IAMOTION_RENDER_REJECTED_INVALID_EFFECTS: cadena de efectos inválida');
      if (validated.spec.format !== 'png') throw Error('IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG: los efectos de raster necesitan format png');
      effects = chain.data.steps as EffectStep[];
    }
    ctx.signal.throwIfAborted();
    const dispatched = await host.render.dispatch(ctx, validated.spec, effects);
    const jobId = JobId.parse(dispatched?.jobId);
    ctx.signal.throwIfAborted();
    return { outcome: 'accepted' as const, externalRef: jobId, output: jsonOutput({
      schemaVersion: 1, status: 'requested', jobId, format: validated.spec.format,
      renderer: validated.spec.renderer, sourceRevision: validated.spec.sourceRevision,
    }) };
  };
}

/** Read a render job record from the host job port. Read only. */
export function createMotionJobsExecutor(host: MotionWorkflowHost) {
  return async (raw: unknown, ctx: MotionExecutionContext) => {
    ctx.signal.throwIfAborted();
    requirePrincipal(ctx);
    const input = JobInput.parse(raw);
    if (!host.jobs) throw Error('IAMOTION_JOB_PORT_UNAVAILABLE');
    const record = JobRecord.safeParse(await host.jobs.read(ctx, input.jobId));
    if (!record.success || record.data.jobId !== input.jobId) throw Error('IAMOTION_JOB_RESULT_INVALID');
    ctx.signal.throwIfAborted();
    return { outcome: 'confirmed' as const, output: jsonOutput(record.data) };
  };
}
