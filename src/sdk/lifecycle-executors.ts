import { z } from 'zod';
import type { MotionExecutionContext } from './behavior-executor.js';
import {
 buildMotionEvidence, withMotionEvidence, boundedMotionJsonOutput,
 motionSpecDigest, MotionSeedSchema,
 type MotionEvidenceOutput, type MotionSeed,
} from './evidence.js';
import {
 motionVisualFamily, validateMotionVisualSpec, MotionVisualSpecVersions,
 type MotionVisualCapabilityId,
} from './visual-specs.js';

/**
 * Ola 2 (H3): the six inventory operations that complete the 19.
 *
 * Boundary with the parent runtime (design plan, H3 precaution): the child
 * contributes the technical particulars — session state shape, proposal
 * validation against the typed family specs, preview/render request
 * preparation with frame/pixel budgets — while execution lifecycle,
 * approvals, durable queues, retries and persistence stay in the parent.
 * Concretely:
 *
 * - aesthetic.session is a pure referenced state record stored through an
 *   optional host store port. The child keeps no session map and does not
 *   instantiate the browser adapter (createAestheticSession mount/draw is a
 *   host concern when a vertical consumes the session).
 * - motion.preview.request / motion.render.request prepare and validate a
 *   job request and delegate it to an optional host jobs port. There is no
 *   child queue, worker, renderer or fake backend: without the port both
 *   deny closed, and a confirmed outcome means the host accepted the
 *   request, never that frames were rendered.
 * - motion.jobs.read reads the parent's job record through the same port.
 * - motion.spec.propose validates a caller proposal against the typed specs
 *   and the host policy, with no effect: nothing is stored or applied.
 * - motion.status reports package/operation state and grants no authority.
 *
 * Every executor follows the Ola 1 pattern: refs only from the caller, the
 * host resolves identity/revision/rights, identity is checked against the
 * execution context, currency is revalidated before and after, and the
 * output is { result, evidence }.
 */

export const motionLifecycleCapabilityIds = [
 'aesthetic.session',
 'motion.status',
 'motion.spec.propose',
 'motion.preview.request',
 'motion.render.request',
 'motion.jobs.read',
] as const;
export type MotionLifecycleCapabilityId =
 typeof motionLifecycleCapabilityIds[number];

const visualIds = Object.keys(motionVisualFamily) as MotionVisualCapabilityId[];
const VisualCapabilityId = z.enum(
 visualIds as [MotionVisualCapabilityId, ...MotionVisualCapabilityId[]]);
const RefFields = {
 resourceId: z.string().min(1).max(200),
 revision: z.string().min(1).max(200),
};
const SpecDigest = z.string().regex(/^fnv1a64:[0-9a-f]{16}$/);
const CandidateId = z.string().regex(/^cand_[0-9a-f]{16}$/);

/** What the package's governed visual authorization hands to Ola 2: the
 * host resource already identity-checked, current, and spec/policy parsed,
 * plus a revalidation callback for after the operation. */
export interface MotionAuthorizedVisual {
 capabilityId: MotionVisualCapabilityId;
 resourceId: string;
 revision: string;
 specification: unknown;
 policy: unknown;
 digestInput: unknown;
 reducedMotion: boolean;
 revalidate(): Promise<boolean>;
}
export type MotionVisualAuthorizer = (
 ctx: MotionExecutionContext,
 capabilityId: MotionVisualCapabilityId,
 ref: { resourceId: string; revision: string },
) => Promise<MotionAuthorizedVisual>;

function requirePrincipal(ctx: MotionExecutionContext) {
 ctx.signal.throwIfAborted();
 if (!ctx.tenantId.trim() || !ctx.actorId.trim() || !ctx.idempotencyKey.trim()) {
  throw Error('IAMOTION_PRINCIPAL_REQUIRED');
 }
}
function seedText(seed: MotionSeed | undefined): string | null {
 return seed === undefined ? null : String(seed);
}

// --- aesthetic.session -------------------------------------------------------

export const MotionSessionStateSchema = z.strictObject({
 schemaVersion: z.literal(1),
 sessionId: z.string().regex(/^ses_[0-9a-f]{16}$/),
 tenantId: z.string().min(1),
 actorId: z.string().min(1),
 resourceId: RefFields.resourceId,
 revision: RefFields.revision,
 kind: z.enum(['scene', 'film']),
 capabilityId: z.enum(['aesthetic.scene', 'cinematic.sequence']),
 status: z.enum(['open', 'closed']),
 stateRevision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 1),
 specDigest: SpecDigest,
 seed: z.string().min(1).max(128).nullable(),
});
/** Pure referenced session state: refs + digest only, never the plan/spec. */
export type MotionSessionState = z.infer<typeof MotionSessionStateSchema>;

/**
 * Optional host store port; the parent owns persistence. `put` with
 * expectedStateRevision null is create-if-absent (return the existing record
 * on an idempotent replay, undefined on conflict); with a number it is a
 * compare-and-swap on stateRevision. Without this port every session action
 * denies closed — the child invents no store of its own.
 */
export interface MotionSessionStorePort {
 put(ctx: MotionExecutionContext, state: MotionSessionState,
  expectedStateRevision: number | null): Promise<MotionSessionState | undefined>;
 get(ctx: MotionExecutionContext,
  sessionId: string): Promise<MotionSessionState | undefined>;
 current(ctx: MotionExecutionContext,
  state: MotionSessionState): Promise<boolean>;
}

const SessionInput = z.discriminatedUnion('action', [
 z.strictObject({
  action: z.literal('create'), kind: z.enum(['scene', 'film']),
  ...RefFields, seed: MotionSeedSchema.optional(),
 }),
 z.strictObject({
  action: z.literal('read'),
  sessionId: z.string().regex(/^ses_[0-9a-f]{16}$/),
 }),
 z.strictObject({
  action: z.literal('close'),
  sessionId: z.string().regex(/^ses_[0-9a-f]{16}$/),
  expectedStateRevision: z.number().int().min(1).optional(),
 }),
]);

export interface MotionLifecycleDeps {
 host: { sessions?: MotionSessionStorePort; jobs?: MotionJobsPort };
 authorize: MotionVisualAuthorizer;
 status: () => MotionStatusInfo;
}

function sessionEvidence(
 state: MotionSessionState,
): MotionEvidenceOutput<MotionSessionState> {
 return withMotionEvidence(state, buildMotionEvidence({
  capabilityId: 'aesthetic.session',
  resourceId: state.resourceId,
  revision: state.revision,
  seed: state.seed ?? undefined,
  output: state,
  specDigest: state.specDigest,
  metrics: { stateRevision: state.stateRevision },
 }));
}

export function createAestheticSessionExecutor(deps: MotionLifecycleDeps) {
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed';
   output: MotionEvidenceOutput<MotionSessionState> }> => {
  requirePrincipal(ctx);
  const input = SessionInput.parse(raw);
  const store = deps.host.sessions;
  if (!store) throw Error('IAMOTION_SESSION_PORT_UNAVAILABLE');

  if (input.action === 'create') {
   const capabilityId = input.kind === 'scene'
    ? 'aesthetic.scene' as const : 'cinematic.sequence' as const;
   const auth = await deps.authorize(ctx, capabilityId,
    { resourceId: input.resourceId, revision: input.revision });
   const specDigest = motionSpecDigest(auth.digestInput);
   // Deterministic id: a retry with the same idempotency key replays the
   // same session instead of creating a second one.
   const sessionId = 'ses_' + motionSpecDigest([
    ctx.tenantId, ctx.actorId, ctx.idempotencyKey, input.kind,
    input.resourceId, input.revision, seedText(input.seed) ?? '', specDigest,
   ]).slice('fnv1a64:'.length);
   const state: MotionSessionState = {
    schemaVersion: 1, sessionId, tenantId: ctx.tenantId, actorId: ctx.actorId,
    resourceId: input.resourceId, revision: input.revision, kind: input.kind,
    capabilityId, status: 'open', stateRevision: 1, specDigest,
    seed: seedText(input.seed),
   };
   const storedRaw = await store.put(ctx, structuredClone(state), null);
   if (!storedRaw) throw Error('IAMOTION_SESSION_CONFLICT');
   const stored = MotionSessionStateSchema.parse(storedRaw);
   // Idempotent replay may legitimately return the same session already
   // closed; any other field difference is a conflict, not a session.
   const { status: _s, stateRevision: _r, ...storedIdentity } = stored;
   const { status: _s2, stateRevision: _r2, ...stateIdentity } = state;
   if (motionSpecDigest(storedIdentity) !== motionSpecDigest(stateIdentity)) {
    throw Error('IAMOTION_SESSION_CONFLICT');
   }
   ctx.signal.throwIfAborted();
   if (!await auth.revalidate()) throw Error('IAMOTION_RESOURCE_REVOKED');
   if (!await store.current(ctx, structuredClone(stored))) {
    throw Error('IAMOTION_SESSION_REVOKED');
   }
   ctx.signal.throwIfAborted();
   return { outcome: 'confirmed', output: sessionEvidence(stored) };
  }

  const foundRaw = await store.get(ctx, input.sessionId);
  if (!foundRaw) throw Error('IAMOTION_SESSION_DENIED');
  const found = MotionSessionStateSchema.parse(foundRaw);
  if (found.sessionId !== input.sessionId || found.tenantId !== ctx.tenantId ||
      found.actorId !== ctx.actorId) {
   throw Error('IAMOTION_SESSION_DENIED');
  }
  if (!await store.current(ctx, structuredClone(found))) {
   throw Error('IAMOTION_SESSION_DENIED');
  }
  ctx.signal.throwIfAborted();

  if (input.action === 'read') {
   if (found.status === 'open') {
    // An open session is only readable while its resource is still the
    // authorized current revision it was created against.
    const auth = await deps.authorize(ctx, found.capabilityId,
     { resourceId: found.resourceId, revision: found.revision });
    if (motionSpecDigest(auth.digestInput) !== found.specDigest) {
     throw Error('IAMOTION_SESSION_DENIED');
    }
    if (!await auth.revalidate()) throw Error('IAMOTION_RESOURCE_REVOKED');
   }
   if (!await store.current(ctx, structuredClone(found))) {
    throw Error('IAMOTION_SESSION_REVOKED');
   }
   ctx.signal.throwIfAborted();
   return { outcome: 'confirmed', output: sessionEvidence(found) };
  }

  // close: idempotent, and deliberately not gated on the resource still
  // being current — closing only reduces authority, so a revoked resource
  // must not trap a session open.
  if (input.expectedStateRevision !== undefined &&
      input.expectedStateRevision !== found.stateRevision) {
   throw Error('IAMOTION_SESSION_STALE');
  }
  if (found.status === 'closed') {
   return { outcome: 'confirmed', output: sessionEvidence(found) };
  }
  const next: MotionSessionState = {
   ...found, status: 'closed', stateRevision: found.stateRevision + 1,
  };
  const storedRaw = await store.put(ctx, structuredClone(next),
   found.stateRevision);
  if (!storedRaw) throw Error('IAMOTION_SESSION_CONFLICT');
  const stored = MotionSessionStateSchema.parse(storedRaw);
  if (motionSpecDigest(stored) !== motionSpecDigest(next)) {
   throw Error('IAMOTION_SESSION_CONFLICT');
  }
  ctx.signal.throwIfAborted();
  if (!await store.current(ctx, structuredClone(stored))) {
   throw Error('IAMOTION_SESSION_REVOKED');
  }
  ctx.signal.throwIfAborted();
  return { outcome: 'confirmed', output: sessionEvidence(stored) };
 };
}

// --- motion.status -----------------------------------------------------------

export interface MotionOperationStatus {
 id: string;
 version: string;
 maturity: string;
 hostPort: string;
 effect: string;
 requiresApproval: boolean;
}
export interface MotionStatusInfo {
 packageName: string;
 version: string;
 contractVersion: number;
 operations: MotionOperationStatus[];
 /** Presence of each host port in this composition; presence is not
  * availability — a present port may still deny every call. */
 hostPorts: Record<string, boolean>;
}

/** Package/operation state only; grants no authority and reads no tenant
 * data. The principal check still applies so status is never anonymous. */
export function createMotionStatusExecutor(status: () => MotionStatusInfo) {
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed'; output: MotionEvidenceOutput }> => {
  requirePrincipal(ctx);
  z.strictObject({}).parse(raw);
  const info = status();
  const result = boundedMotionJsonOutput({
   schemaVersion: 1,
   ...info,
   counts: {
    operations: info.operations.length,
    implemented: info.operations.filter(o => o.maturity === 'implemented').length,
    hostPortRequired:
     info.operations.filter(o => o.hostPort !== 'none').length,
   },
  }) as { version: string; packageName: string };
  ctx.signal.throwIfAborted();
  return { outcome: 'confirmed', output: withMotionEvidence(result,
   buildMotionEvidence({
    capabilityId: 'motion.status', resourceId: info.packageName,
    revision: info.version, output: result,
    metrics: { operations: info.operations.length },
   })) };
 };
}

// --- motion.spec.propose -----------------------------------------------------

const ProposeInput = z.strictObject({
 capabilityId: VisualCapabilityId,
 ...RefFields,
 specification: z.unknown().refine(v => v !== undefined,
  'specification is required'),
 seed: MotionSeedSchema.optional(),
});

/**
 * Validate a proposed specification against the typed family schema and the
 * host policy bound to an authorized resource. No effect: nothing is
 * stored, applied or rendered, and policy never comes from the caller.
 * A confirmed outcome means the proposal was evaluated; `valid` and
 * `violations` carry the verdict, so an invalid proposal is a result.
 * Behavior proposals are motion.behavior.compile itself, not this operation.
 */
export function createMotionSpecProposeExecutor(deps: MotionLifecycleDeps) {
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed'; output: MotionEvidenceOutput }> => {
  requirePrincipal(ctx);
  const input = ProposeInput.parse(raw);
  let proposalJson: string | undefined;
  try {
   proposalJson = JSON.stringify(input.specification);
  } catch {
   throw Error('IAMOTION_PROPOSAL_INVALID');
  }
  if (proposalJson === undefined ||
      new TextEncoder().encode(proposalJson).length > 256 * 1024) {
   throw Error('IAMOTION_PROPOSAL_BUDGET');
  }
  const auth = await deps.authorize(ctx, input.capabilityId,
   { resourceId: input.resourceId, revision: input.revision });
  const validation = validateMotionVisualSpec(
   input.capabilityId, input.specification, auth.policy);
  const specDigest = motionSpecDigest(input.specification);
  ctx.signal.throwIfAborted();
  if (!await auth.revalidate()) throw Error('IAMOTION_RESOURCE_REVOKED');
  ctx.signal.throwIfAborted();
  const family = motionVisualFamily[input.capabilityId];
  const result = boundedMotionJsonOutput({
   status: 'proposed',
   effect: 'none',
   valid: validation.valid,
   capabilityId: input.capabilityId,
   family,
   specVersion: MotionVisualSpecVersions[family],
   resourceId: input.resourceId,
   revision: input.revision,
   specDigest,
   hostSpecDigest: motionSpecDigest(auth.digestInput),
   specification: validation.valid ? validation.specification : null,
   violations: validation.violations,
  });
  return { outcome: 'confirmed', output: withMotionEvidence(result,
   buildMotionEvidence({
    capabilityId: 'motion.spec.propose', resourceId: input.resourceId,
    revision: input.revision, seed: input.seed, output: result, specDigest,
    violations: validation.violations.map(v => ({
     code: v.code, severity: v.severity, message: `${v.path}: ${v.message}`,
    })),
    metrics: { violationCount: validation.violations.length },
   })) };
 };
}

// --- motion.preview.request / motion.render.request / motion.jobs.read -------

export const MotionJobStatusSchema = z.enum([
 'accepted', 'queued', 'awaiting-approval', 'running',
 'succeeded', 'failed', 'cancelled',
]);
export type MotionJobStatus = z.infer<typeof MotionJobStatusSchema>;

const JobReceiptFields = {
 schemaVersion: z.literal(1),
 jobId: z.string().min(1).max(200),
 tenantId: z.string().min(1),
 actorId: z.string().min(1),
 kind: z.enum(['preview', 'render']),
 status: MotionJobStatusSchema,
 capabilityId: VisualCapabilityId,
 resourceId: RefFields.resourceId,
 revision: RefFields.revision,
 specDigest: SpecDigest,
 candidateId: CandidateId,
 idempotencyKey: z.string().min(1).max(200),
};
export const MotionJobReceiptSchema = z.strictObject(JobReceiptFields);
export type MotionJobReceipt = z.infer<typeof MotionJobReceiptSchema>;
export const MotionJobRecordSchema = z.strictObject({
 ...JobReceiptFields,
 artifactRefs: z.array(z.strictObject({
  artifactId: z.string().min(1).max(200),
  kind: z.string().min(1).max(64),
  digest: z.string().min(1).max(200).optional(),
 })).max(32).optional(),
 errorCode: z.string().min(1).max(128).nullable().optional(),
 createdAt: z.string().min(1).max(64).optional(),
 updatedAt: z.string().min(1).max(64).optional(),
});
export type MotionJobRecord = z.infer<typeof MotionJobRecordSchema>;

/** The technically prepared request the child delegates. The parent runtime
 * owns queueing, approval, retries, execution and artifact storage; it maps
 * its own lifecycle onto MotionJobStatus when answering. */
export interface MotionJobRequest {
 schemaVersion: 1;
 kind: 'preview' | 'render';
 tenantId: string;
 actorId: string;
 idempotencyKey: string;
 capabilityId: MotionVisualCapabilityId;
 resourceId: string;
 revision: string;
 specDigest: string;
 candidateId: string;
 seed: string | null;
 parameters: {
  format: string;
  width: number;
  height: number;
  fps: number | null;
  frame: number | null;
  timeMs: number | null;
  reducedMotion: boolean;
 };
 technical: {
  family: string;
  specVersion: number;
  estimatedFrames: number | null;
  maxFrames: number;
 };
}

/**
 * Optional host jobs port. Without it preview/render/jobs.read deny closed;
 * the child has no queue or renderer of its own to fall back to.
 */
export interface MotionJobsPort {
 submit(ctx: MotionExecutionContext,
  request: MotionJobRequest): Promise<MotionJobReceipt | undefined>;
 read(ctx: MotionExecutionContext,
  jobId: string): Promise<MotionJobRecord | undefined>;
 current(ctx: MotionExecutionContext,
  job: MotionJobReceipt | MotionJobRecord): Promise<boolean>;
}

const MAX_FRAMES = 18000;
const MAX_PIXELS = 8_388_608;
const Dimension = z.number().int().min(16).max(4096);
const PreviewInput = z.strictObject({
 capabilityId: VisualCapabilityId, ...RefFields,
 format: z.enum(['png', 'webp']),
 width: Dimension, height: Dimension,
 frame: z.number().int().min(0).max(MAX_FRAMES).optional(),
 timeMs: z.number().finite().min(0).max(300000).optional(),
 seed: MotionSeedSchema.optional(),
}).refine(v => (v.frame === undefined) !== (v.timeMs === undefined),
 'exactly one of frame/timeMs is required');
const RenderInput = z.strictObject({
 capabilityId: VisualCapabilityId, ...RefFields,
 format: z.enum(['mp4', 'webm', 'webp']),
 width: Dimension, height: Dimension,
 fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
 seed: MotionSeedSchema.optional(),
});

/** Duration the typed specification itself declares, when it declares one;
 * null (unknown, not zero) for families without a duration. */
function specDurationMs(specification: unknown): number | null {
 if (specification === null || typeof specification !== 'object') return null;
 const spec = specification as Record<string, unknown>;
 if (typeof spec.durationMs === 'number' && Number.isFinite(spec.durationMs)) {
  return spec.durationMs;
 }
 if (Array.isArray(spec.shots)) {
  let total = 0;
  for (const shot of spec.shots) {
   if (shot === null || typeof shot !== 'object') return null;
   const s = shot as Record<string, unknown>;
   const scene = s.scene as Record<string, unknown> | null;
   if (!scene || typeof scene !== 'object' ||
       typeof scene.durationMs !== 'number' ||
       typeof s.overlapMs !== 'number') return null;
   total += Math.max(0, scene.durationMs - s.overlapMs);
  }
  return total;
 }
 return null;
}

function createJobRequestExecutor(
 deps: MotionLifecycleDeps, kind: 'preview' | 'render',
) {
 const capabilityId = kind === 'preview'
  ? 'motion.preview.request' : 'motion.render.request';
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed'; output: MotionEvidenceOutput }> => {
  requirePrincipal(ctx);
  const input = kind === 'preview' ? PreviewInput.parse(raw)
   : RenderInput.parse(raw);
  const jobs = deps.host.jobs;
  if (!jobs) throw Error('IAMOTION_JOB_PORT_UNAVAILABLE');
  if (input.width * input.height > MAX_PIXELS) {
   throw Error('IAMOTION_JOB_PIXEL_BUDGET');
  }
  const auth = await deps.authorize(ctx, input.capabilityId,
   { resourceId: input.resourceId, revision: input.revision });
  const specDigest = motionSpecDigest(auth.digestInput);
  const fps = kind === 'render' ? (input as { fps: number }).fps : null;
  const durationMs = specDurationMs(auth.specification);
  const estimatedFrames = kind === 'preview' ? 1
   : durationMs === null || fps === null ? null
   : Math.ceil(durationMs * fps / 1000);
  if (estimatedFrames !== null && estimatedFrames > MAX_FRAMES) {
   throw Error('IAMOTION_JOB_FRAME_BUDGET');
  }
  const candidateId = buildMotionEvidence({
   capabilityId, resourceId: input.resourceId, revision: input.revision,
   seed: input.seed, output: null, specDigest,
  }).candidateId;
  const family = motionVisualFamily[input.capabilityId];
  const request: MotionJobRequest = {
   schemaVersion: 1, kind, tenantId: ctx.tenantId, actorId: ctx.actorId,
   idempotencyKey: ctx.idempotencyKey, capabilityId: input.capabilityId,
   resourceId: input.resourceId, revision: input.revision, specDigest,
   candidateId, seed: seedText(input.seed),
   parameters: {
    format: input.format, width: input.width, height: input.height, fps,
    frame: kind === 'preview'
     ? (input as { frame?: number }).frame ?? null : null,
    timeMs: kind === 'preview'
     ? (input as { timeMs?: number }).timeMs ?? null : null,
    // Host reduced-motion only ever tightens; the caller cannot loosen it.
    reducedMotion: auth.reducedMotion,
   },
   technical: {
    family, specVersion: MotionVisualSpecVersions[family],
    estimatedFrames, maxFrames: MAX_FRAMES,
   },
  };
  ctx.signal.throwIfAborted();
  const receiptRaw = await jobs.submit(ctx, structuredClone(request));
  if (!receiptRaw) throw Error('IAMOTION_JOB_DENIED');
  const receiptParsed = MotionJobReceiptSchema.safeParse(receiptRaw);
  if (!receiptParsed.success) throw Error('IAMOTION_JOB_RECEIPT_INVALID');
  const receipt = receiptParsed.data;
  if (receipt.tenantId !== ctx.tenantId || receipt.actorId !== ctx.actorId ||
      receipt.kind !== kind || receipt.capabilityId !== input.capabilityId ||
      receipt.resourceId !== input.resourceId ||
      receipt.revision !== input.revision ||
      receipt.specDigest !== specDigest ||
      receipt.candidateId !== candidateId ||
      receipt.idempotencyKey !== ctx.idempotencyKey) {
   throw Error('IAMOTION_JOB_DENIED');
  }
  ctx.signal.throwIfAborted();
  // The job is already delegated at this point; a revocation here denies the
  // outcome and the parent lifecycle owns cancelling the accepted job.
  if (!await auth.revalidate()) throw Error('IAMOTION_RESOURCE_REVOKED');
  if (!await jobs.current(ctx, structuredClone(receipt))) {
   throw Error('IAMOTION_JOB_REVOKED');
  }
  ctx.signal.throwIfAborted();
  const result = boundedMotionJsonOutput({
   ...receipt,
   effect: 'host-delegated',
   parameters: request.parameters,
   technical: request.technical,
  });
  return { outcome: 'confirmed', output: withMotionEvidence(result,
   buildMotionEvidence({
    capabilityId, resourceId: input.resourceId, revision: input.revision,
    seed: input.seed, output: result, specDigest,
    metrics: {
     width: input.width, height: input.height,
     ...(estimatedFrames === null ? {} : { estimatedFrames }),
    },
   })) };
 };
}

export function createMotionPreviewRequestExecutor(deps: MotionLifecycleDeps) {
 return createJobRequestExecutor(deps, 'preview');
}
export function createMotionRenderRequestExecutor(deps: MotionLifecycleDeps) {
 return createJobRequestExecutor(deps, 'render');
}

export function createMotionJobsReadExecutor(deps: MotionLifecycleDeps) {
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed'; output: MotionEvidenceOutput }> => {
  requirePrincipal(ctx);
  const input = z.strictObject({
   jobId: z.string().min(1).max(200),
  }).parse(raw);
  const jobs = deps.host.jobs;
  if (!jobs) throw Error('IAMOTION_JOB_PORT_UNAVAILABLE');
  const recordRaw = await jobs.read(ctx, input.jobId);
  if (!recordRaw) throw Error('IAMOTION_JOB_DENIED');
  const recordParsed = MotionJobRecordSchema.safeParse(recordRaw);
  if (!recordParsed.success) throw Error('IAMOTION_JOB_RECEIPT_INVALID');
  const record = recordParsed.data;
  if (record.jobId !== input.jobId || record.tenantId !== ctx.tenantId ||
      record.actorId !== ctx.actorId) {
   throw Error('IAMOTION_JOB_DENIED');
  }
  ctx.signal.throwIfAborted();
  if (!await jobs.current(ctx, structuredClone(record))) {
   throw Error('IAMOTION_JOB_REVOKED');
  }
  ctx.signal.throwIfAborted();
  const result = boundedMotionJsonOutput(record);
  return { outcome: 'confirmed', output: withMotionEvidence(result,
   buildMotionEvidence({
    capabilityId: 'motion.jobs.read', resourceId: record.resourceId,
    revision: record.revision, output: result,
    specDigest: record.specDigest,
    metrics: { artifactCount: record.artifactRefs?.length ?? 0 },
   })) };
 };
}

export function createMotionLifecycleExecutors(deps: MotionLifecycleDeps) {
 return {
  'aesthetic.session': createAestheticSessionExecutor(deps),
  'motion.status': createMotionStatusExecutor(deps.status),
  'motion.spec.propose': createMotionSpecProposeExecutor(deps),
  'motion.preview.request': createMotionPreviewRequestExecutor(deps),
  'motion.render.request': createMotionRenderRequestExecutor(deps),
  'motion.jobs.read': createMotionJobsReadExecutor(deps),
 } satisfies Record<MotionLifecycleCapabilityId, unknown>;
}
