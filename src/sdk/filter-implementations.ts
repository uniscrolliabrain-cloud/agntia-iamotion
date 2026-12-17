import {
 buildMotionFilterCatalog, validateFilterNodeParams,
 type MotionFilterDefinition, type MotionFilterGraphPlan,
 type MotionFilterNode,
} from './filter-contract.js';
import {
 cloneFrame, frameChecksum, hashSeed, luminance, meanLuminance,
 pixelAt, seededRng, clamp01, lerp, type MotionFrame,
} from './filter-frame.js';
import {
 MotionFilterParams, type MotionFilterEvent,
 type MotionFilterKernelContext, type MotionFilterKernelEntry,
} from './filter-kernel-core.js';
import { filterKernelsA } from './filter-kernels-a.js';
import { filterKernelsB } from './filter-kernels-b.js';
import { filterKernelsC } from './filter-kernels-c.js';

/**
 * Ola 4 filter library: 154 of the 200 catalog filters implemented as
 * pure RGBA frame kernels in JS (families in filter-kernels-a/b/c.ts);
 * the other 46 stay declared in the catalog with adapter + exact reason
 * (filter-contract.ts declaredFilters) and deny closed when applied.
 * Status is derived from this registry, never asserted separately.
 */
export const motionFilterKernels: Record<string, MotionFilterKernelEntry> = {
 ...filterKernelsA, ...filterKernelsB, ...filterKernelsC,
};
export const motionFilterCatalog: MotionFilterDefinition[] =
 buildMotionFilterCatalog(new Map(
  Object.entries(motionFilterKernels).map(([id, e]) => [id, e.costClass])));
export const motionFilterById = new Map(motionFilterCatalog.map(d => [d.id, d]));

export interface MotionFilterRunContext {
 seed?: string | number;
 timeMs: number;
 reducedMotion: boolean;
 secondary?: MotionFrame;
 history: MotionFrame[];
 events: MotionFilterEvent[];
 audio: number[];
 maskFrame?: MotionFrame;
}

function easedProgress(node: MotionFilterNode, timeMs: number): number {
 const start = node.startMs ?? 0;
 const duration = node.durationMs ?? 1000;
 const t = clamp01((timeMs - start) / duration);
 switch (node.easing ?? 'linear') {
  case 'ease-in': return t * t;
  case 'ease-out': return 1 - (1 - t) * (1 - t);
  case 'ease-in-out': return t * t * (3 - 2 * t);
  default: return t;
 }
}
function blendChannel(mode: string, base: number, top: number): number {
 switch (mode) {
  case 'screen': return 255 - (255 - base) * (255 - top) / 255;
  case 'multiply': return base * top / 255;
  case 'overlay': return base < 128
   ? 2 * base * top / 255
   : 255 - 2 * (255 - base) * (255 - top) / 255;
  case 'add': return Math.min(255, base + top);
  default: return top;
 }
}

/** Apply one node: kernel + common contract (enabled, seed, mask, blend,
 * mix, easing, reduced-motion freeze). Input frame is never mutated. */
export function applyMotionFilterNode(
 def: MotionFilterDefinition, node: MotionFilterNode,
 frame: MotionFrame, secondary: MotionFrame | undefined,
 ctx: MotionFilterRunContext): MotionFrame {
 if (node.enabled === false) return cloneFrame(frame);
 const entry = motionFilterKernels[def.id];
 if (!entry) throw Error('IAMOTION_FILTER_NOT_IMPLEMENTED:' + def.id + ':' + def.adapter);
 const values = validateFilterNodeParams(def, node);
 const seed = hashSeed(String(node.seed ?? ctx.seed ?? 'iamotion') + ':' + def.id);
 // Reduced motion freezes time at the node start: progress 0, no drift.
 const timeMs = ctx.reducedMotion ? (node.startMs ?? 0) : ctx.timeMs;
 const kernelCtx: MotionFilterKernelContext = {
  seed, rng: seededRng(seed), timeMs,
  progress: ctx.reducedMotion ? 0 : easedProgress(node, ctx.timeMs),
  reducedMotion: ctx.reducedMotion,
  secondary: secondary ?? ctx.secondary,
  history: ctx.history, events: ctx.events, audio: ctx.audio,
  maskFrame: ctx.maskFrame,
 };
 const params = new MotionFilterParams(def, values, node.intensity ?? 1);
 const raw = entry.kernel(cloneFrame(frame), params, kernelCtx);
 const mix = node.mix ?? 1;
 const blendMode = node.blendMode ?? 'normal';
 const maskKind = node.maskKind ?? 'none';
 if (maskKind === 'frame' && !ctx.maskFrame) {
  throw Error('IAMOTION_FILTER_SIGNAL_UNAVAILABLE:' + def.id + ':mask-frame');
 }
 if (mix >= 1 && blendMode === 'normal' && maskKind === 'none') return raw;
 const out = cloneFrame(frame);
 for (let y = 0; y < frame.height; y++) for (let x = 0; x < frame.width; x++) {
  const i = (y * frame.width + x) * 4;
  let mask = 1;
  if (maskKind === 'alpha') mask = frame.data[i + 3] / 255;
  else if (maskKind === 'luminance' || maskKind === 'inverse-luminance') {
   const lum = luminance(frame.data[i], frame.data[i + 1], frame.data[i + 2]);
   mask = maskKind === 'luminance' ? lum : 1 - lum;
  } else if (maskKind === 'frame' && ctx.maskFrame) {
   const [mr, mg, mb] = pixelAt(ctx.maskFrame, x, y);
   mask = luminance(mr, mg, mb);
  }
  const m = clamp01(mix * mask);
  for (let ch = 0; ch < 3; ch++) {
   out.data[i + ch] = lerp(frame.data[i + ch],
    blendChannel(blendMode, frame.data[i + ch], raw.data[i + ch]), m);
  }
  out.data[i + 3] = lerp(frame.data[i + 3], raw.data[i + 3], m);
 }
 return out;
}

export interface MotionFilterGraphResult {
 frame: MotionFrame;
 checksum: string;
 nodeChecksums: { nodeId: string; filterId: string; checksum: string }[];
}

/** Execute a validated graph plan; edges carry frames, second input is
 * the node's secondary frame. Deterministic for fixed seed/time. */
export function executeMotionFilterGraph(
 plan: MotionFilterGraphPlan, source: MotionFrame,
 ctx: MotionFilterRunContext): MotionFilterGraphResult {
 const frames = new Map<string, MotionFrame>([['source', source]]);
 const nodeChecksums: MotionFilterGraphResult['nodeChecksums'] = [];
 let previous = 'source';
 for (const { node, def } of plan.ordered) {
  const inputs = node.inputs ?? [previous];
  const primary = frames.get(inputs[0]);
  if (!primary) throw Error('IAMOTION_FILTER_GRAPH_EDGE:' + node.nodeId);
  const secondary = inputs[1] ? frames.get(inputs[1]) : undefined;
  const out = applyMotionFilterNode(def, node, primary, secondary, ctx);
  frames.set(node.nodeId, out);
  nodeChecksums.push({ nodeId: node.nodeId, filterId: def.id,
   checksum: frameChecksum(out) });
  previous = node.nodeId;
 }
 const frame = frames.get(plan.outputNodeId);
 if (!frame) throw Error('IAMOTION_FILTER_GRAPH_OUTPUT:' + plan.outputNodeId);
 return { frame, checksum: frameChecksum(frame), nodeChecksums };
}

/**
 * Anti-flash guard: cap the mean-luminance delta against the reference
 * (input frame, or previous history frame when supplied) by blending the
 * result back toward the reference. Returns the applied blend factor.
 */
export function capLuminanceDelta(frame: MotionFrame, reference: MotionFrame,
 maxDelta: number): { frame: MotionFrame; delta: number; blendBack: number } {
 const delta = Math.abs(meanLuminance(frame) - meanLuminance(reference));
 if (delta <= maxDelta || delta === 0) return { frame, delta, blendBack: 0 };
 const blendBack = 1 - maxDelta / delta;
 const out = cloneFrame(frame);
 for (let i = 0; i < out.data.length; i += 4) {
  for (let ch = 0; ch < 4; ch++) {
   out.data[i + ch] = lerp(frame.data[i + ch], reference.data[i + ch], blendBack);
  }
 }
 return { frame: out, delta, blendBack };
}
export { frameChecksum };
