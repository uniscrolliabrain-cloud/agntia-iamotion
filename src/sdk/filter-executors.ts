import { z } from 'zod';
import type { MotionExecutionContext } from './behavior-executor.js';
import {
 buildMotionEvidence, withMotionEvidence, boundedMotionJsonOutput,
 MotionSeedSchema, type MotionEvidenceOutput,
} from './evidence.js';
import {
 MotionFilterNodeSchema, planFilterGraph,
 type MotionFilterNode, type MotionFilterSignal,
} from './filter-contract.js';
import {
 cloneFrame, frameChecksum, resizeFrame, type MotionFrame,
} from './filter-frame.js';
import {
 capLuminanceDelta, executeMotionFilterGraph, motionFilterCatalog,
} from './filter-implementations.js';
import type { MotionFilterEvent } from './filter-kernel-core.js';

/**
 * Ola 4 (H5) C8 operations: filter.apply / filter.chain / filter.preview.
 * Same governed pattern as Olas 1-3: refs-only caller (resourceId +
 * revision + bounded timeMs/seed), the host `filters` port resolves the
 * typed specification (source frame, node graph, recorded history/event/
 * audio signals) and policy (allowed filters, pixel/node/memory/perf
 * budgets, anti-flash cap, reduced motion), identity is checked against
 * ctx, currency is verified before execution and revalidated after, and
 * output = { result, evidence }. Without the port every operation denies
 * closed. Declared (non-frame) filters deny with
 * IAMOTION_FILTER_NOT_IMPLEMENTED; nothing is faked on a flat frame.
 */
export const motionFilterCapabilityIds = [
 'filter.apply', 'filter.chain', 'filter.preview',
] as const;
export type MotionFilterCapabilityId = typeof motionFilterCapabilityIds[number];

const FrameDataSchema = z.union([
 z.array(z.number().int().min(0).max(255)),
 z.instanceof(Uint8ClampedArray),
 z.instanceof(Uint8Array),
]);
export const MotionFilterFrameSpecSchema = z.strictObject({
 width: z.number().int().min(1).max(4096),
 height: z.number().int().min(1).max(4096),
 /** RGBA bytes, row-major, length width*height*4. */
 data: FrameDataSchema,
 colorSpace: z.enum(['srgb', 'linear']).optional(),
 alpha: z.enum(['straight', 'premultiplied']).optional(),
});
export type MotionFilterFrameSpec = z.infer<typeof MotionFilterFrameSpecSchema>;

export const MotionFilterSpecificationSchema = z.strictObject({
 schemaVersion: z.literal(1),
 nodes: z.array(MotionFilterNodeSchema).min(1).max(64),
 outputNodeId: z.string().min(1).max(64).optional(),
 frame: MotionFilterFrameSpecSchema,
 secondaryFrame: MotionFilterFrameSpecSchema.optional(),
 historyFrames: z.array(MotionFilterFrameSpecSchema).max(32).optional(),
 events: z.array(z.strictObject({
  tMs: z.number().min(0).max(300000),
  x: z.number().min(0).max(1), y: z.number().min(0).max(1),
  pressure: z.number().min(0).max(1).optional(),
  kind: z.string().max(32).optional(),
 })).max(1024).optional(),
 audio: z.array(z.number().min(0).max(1)).max(4096).optional(),
 maskFrame: MotionFilterFrameSpecSchema.optional(),
});
export type MotionFilterSpecification =
 z.infer<typeof MotionFilterSpecificationSchema>;

export const MotionFilterPolicySchema = z.strictObject({
 allowedFilterIds: z.array(z.string().regex(/^FX-\d{3}$/)).max(200).optional(),
 maxPixels: z.number().int().min(1).max(4194304).optional(),
 maxNodes: z.number().int().min(1).max(64).optional(),
 maxMemoryBytes: z.number().int().min(1024).max(536870912).optional(),
 maxCostUnits: z.number().int().min(1).max(2000000000).optional(),
 /** Anti-flash: max mean-luminance delta vs input/previous frame. */
 maxLuminanceDelta: z.number().min(0.01).max(1).optional(),
 reducedMotion: z.boolean().optional(),
});
export type MotionFilterPolicy = z.infer<typeof MotionFilterPolicySchema>;

export interface MotionFilterResource {
 tenantId: string; actorId: string; resourceId: string; revision: string;
 capabilityId: MotionFilterCapabilityId;
 reducedMotion: boolean;
 specification: MotionFilterSpecification;
 policy: MotionFilterPolicy;
}
export interface MotionFilterPort {
 resolveFilter(ctx: MotionExecutionContext, id: MotionFilterCapabilityId,
  ref: { resourceId: string; revision: string }):
  Promise<MotionFilterResource | undefined>;
 currentFilter(ctx: MotionExecutionContext,
  resource: MotionFilterResource): Promise<boolean>;
}
export type MotionFilterPortProvider = () => MotionFilterPort | undefined;

const InputSchema = z.strictObject({
 resourceId: z.string().min(1).max(200),
 revision: z.string().min(1).max(200),
 seed: MotionSeedSchema.optional(),
 timeMs: z.number().min(0).max(300000).optional(),
});
const PreviewInputSchema = InputSchema.extend({
 maxDimension: z.number().int().min(8).max(1024).optional(),
});
const Identity = z.strictObject({
 tenantId: z.string().min(1), actorId: z.string().min(1),
 resourceId: z.string().min(1).max(200), revision: z.string().min(1).max(200),
 capabilityId: z.enum(motionFilterCapabilityIds),
});

function decodeFrame(spec: MotionFilterFrameSpec): MotionFrame {
 const data = spec.data instanceof Uint8ClampedArray
  ? new Uint8ClampedArray(spec.data)
  : Uint8ClampedArray.from(spec.data as ArrayLike<number>);
 if (data.length !== spec.width * spec.height * 4) {
  throw Error('IAMOTION_FILTER_FRAME_INVALID');
 }
 const frame: MotionFrame = { width: spec.width, height: spec.height, data };
 // Boundary conversions: kernels work on straight-alpha sRGB bytes.
 if (spec.alpha === 'premultiplied') {
  for (let i = 0; i < data.length; i += 4) {
   const a = data[i + 3] / 255;
   if (a > 0) for (let ch = 0; ch < 3; ch++) data[i + ch] = data[i + ch] / a;
  }
 }
 if (spec.colorSpace === 'linear') {
  for (let i = 0; i < data.length; i += 4) {
   for (let ch = 0; ch < 3; ch++) {
    const linear = data[i + ch] / 255;
    const srgb = linear <= 0.0031308 ? linear * 12.92
     : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055;
    data[i + ch] = srgb * 255;
   }
  }
 }
 return frame;
}
function encodeFrame(frame: MotionFrame, spec: MotionFilterFrameSpec) {
 const out = cloneFrame(frame);
 if (spec.colorSpace === 'linear') {
  for (let i = 0; i < out.data.length; i += 4) {
   for (let ch = 0; ch < 3; ch++) {
    const srgb = out.data[i + ch] / 255;
    const linear = srgb <= 0.04045 ? srgb / 12.92
     : Math.pow((srgb + 0.055) / 1.055, 2.4);
    out.data[i + ch] = linear * 255;
   }
  }
 }
 if (spec.alpha === 'premultiplied') {
  for (let i = 0; i < out.data.length; i += 4) {
   const a = out.data[i + 3] / 255;
   for (let ch = 0; ch < 3; ch++) out.data[i + ch] = out.data[i + ch] * a;
  }
 }
 return {
  width: out.width, height: out.height,
  colorSpace: spec.colorSpace ?? 'srgb', alpha: spec.alpha ?? 'straight',
  data: Array.from(out.data),
 };
}
function downscale(frame: MotionFrame, maxDimension: number): MotionFrame {
 const scale = Math.min(1, maxDimension / Math.max(frame.width, frame.height));
 if (scale >= 1) return frame;
 return resizeFrame(frame,
  Math.max(1, Math.round(frame.width * scale)),
  Math.max(1, Math.round(frame.height * scale)));
}

function createFilterExecutor(getPort: MotionFilterPortProvider,
 capabilityId: MotionFilterCapabilityId) {
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed'; output: MotionEvidenceOutput }> => {
  ctx.signal.throwIfAborted();
  if (!ctx.tenantId.trim() || !ctx.actorId.trim()
   || !ctx.idempotencyKey.trim()) {
   throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  }
  const input = capabilityId === 'filter.preview'
   ? PreviewInputSchema.parse(raw) : InputSchema.parse(raw);
  const port = getPort();
  if (!port || typeof port.resolveFilter !== 'function'
   || typeof port.currentFilter !== 'function') {
   throw Error('IAMOTION_FILTER_PORT_UNAVAILABLE');
  }
  const ref = { resourceId: input.resourceId, revision: input.revision };
  const resource = await port.resolveFilter(ctx, capabilityId, ref);
  if (!resource) throw Error('IAMOTION_RESOURCE_DENIED');
  const identity = Identity.parse({
   tenantId: resource.tenantId, actorId: resource.actorId,
   resourceId: resource.resourceId, revision: resource.revision,
   capabilityId: resource.capabilityId,
  });
  if (identity.tenantId !== ctx.tenantId || identity.actorId !== ctx.actorId
   || identity.resourceId !== ref.resourceId
   || identity.revision !== ref.revision
   || identity.capabilityId !== capabilityId
   || typeof resource.reducedMotion !== 'boolean') {
   throw Error('IAMOTION_RESOURCE_DENIED');
  }
  if (!await port.currentFilter(ctx, resource)) {
   throw Error('IAMOTION_RESOURCE_DENIED');
  }
  ctx.signal.throwIfAborted();
  const specification = MotionFilterSpecificationSchema.parse(
   structuredClone(resource.specification));
  const policy = MotionFilterPolicySchema.parse(
   structuredClone(resource.policy ?? {}));
  if (capabilityId === 'filter.apply' && specification.nodes.length !== 1) {
   throw Error('IAMOTION_FILTER_GRAPH_SINGLE_NODE_REQUIRED');
  }
  const maxPixels = policy.maxPixels ?? 100000;
  const pixels = specification.frame.width * specification.frame.height;
  if (pixels > maxPixels) throw Error('IAMOTION_FILTER_PIXEL_BUDGET');
  const reducedMotion = resource.reducedMotion || policy.reducedMotion === true;
  const timeMs = input.timeMs ?? 500;

  let source = decodeFrame(specification.frame);
  let secondary = specification.secondaryFrame
   ? decodeFrame(specification.secondaryFrame) : undefined;
  let history = (specification.historyFrames ?? []).map(decodeFrame);
  let maskFrame = specification.maskFrame
   ? decodeFrame(specification.maskFrame) : undefined;
  let previewScale = 1;
  if (capabilityId === 'filter.preview') {
   const maxDimension = (input as { maxDimension?: number }).maxDimension ?? 128;
   const scaled = downscale(source, maxDimension);
   previewScale = scaled.width / source.width;
   source = scaled;
   secondary = secondary ? downscale(secondary, maxDimension) : undefined;
   history = history.map(f => downscale(f, maxDimension));
   maskFrame = maskFrame ? downscale(maskFrame, maxDimension) : undefined;
  }
  const availableSignals = new Set<MotionFilterSignal>(['frame']);
  if (secondary) availableSignals.add('secondary-frame');
  if (history.length) availableSignals.add('history');
  if (specification.events?.length) availableSignals.add('event');
  if (specification.audio?.length) availableSignals.add('audio');
  const nodes: MotionFilterNode[] = [...specification.nodes]
   .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const plan = planFilterGraph(motionFilterCatalog, nodes, {
   outputNodeId: specification.outputNodeId,
   maxNodes: policy.maxNodes ?? 32,
   frame: source,
   maxMemoryBytes: policy.maxMemoryBytes ?? 64 * 1024 * 1024,
   maxCostUnits: policy.maxCostUnits ?? 40000000,
   availableSignals,
   allowedFilterIds: policy.allowedFilterIds
    ? new Set(policy.allowedFilterIds) : undefined,
  });
  const events: MotionFilterEvent[] = specification.events ?? [];
  const run = executeMotionFilterGraph(plan, source, {
   seed: input.seed, timeMs, reducedMotion,
   secondary, history, events, audio: specification.audio ?? [], maskFrame,
  });
  // Anti-flash against previous history frame when present, else input.
  const reference = history[0] && history[0].width === source.width
   && history[0].height === source.height ? history[0] : source;
  const capped = capLuminanceDelta(run.frame, reference,
   policy.maxLuminanceDelta ?? 0.35);
  ctx.signal.throwIfAborted();
  if (!await port.currentFilter(ctx, resource)) {
   throw Error('IAMOTION_RESOURCE_REVOKED');
  }
  ctx.signal.throwIfAborted();
  const result = {
   operation: capabilityId,
   filterIds: plan.ordered.map(({ def }) => def.id),
   frame: encodeFrame(capped.frame, specification.frame),
   checksum: frameChecksum(capped.frame),
   nodeChecksums: run.nodeChecksums,
   estimatedMemoryBytes: plan.estimatedMemoryBytes,
   estimatedCostUnits: plan.estimatedCostUnits,
   reducedMotionApplied: reducedMotion,
   antiFlash: {
    luminanceDelta: capped.delta, blendBack: capped.blendBack,
    maxLuminanceDelta: policy.maxLuminanceDelta ?? 0.35,
   },
   ...(capabilityId === 'filter.preview' ? { previewScale } : {}),
  };
  const bounded = boundedMotionJsonOutput(result);
  return { outcome: 'confirmed', output: withMotionEvidence(bounded,
   buildMotionEvidence({
    capabilityId, resourceId: ref.resourceId, revision: ref.revision,
    seed: input.seed, output: bounded,
    spec: {
     nodes: specification.nodes, outputNodeId: specification.outputNodeId,
     frame: { width: specification.frame.width,
      height: specification.frame.height,
      colorSpace: specification.frame.colorSpace ?? 'srgb',
      alpha: specification.frame.alpha ?? 'straight',
      checksum: frameChecksum(source) },
     policy, timeMs,
    },
    metrics: {
     pixels: source.width * source.height,
     nodes: plan.ordered.length,
     costUnits: plan.estimatedCostUnits,
     luminanceDeltaMilli: Math.round(capped.delta * 1000),
    },
   })) };
 };
}

export function createMotionFilterExecutors(getPort: MotionFilterPortProvider) {
 return {
  'filter.apply': createFilterExecutor(getPort, 'filter.apply'),
  'filter.chain': createFilterExecutor(getPort, 'filter.chain'),
  'filter.preview': createFilterExecutor(getPort, 'filter.preview'),
 };
}
