import type { MotionFilterDefinition } from './filter-contract.js';
import {
 type MotionFrame, cloneFrame, createFrame, clamp01,
} from './filter-frame.js';

/** Recorded pointer/gesture event supplied by the host (normalized xy). */
export interface MotionFilterEvent {
 tMs: number; x: number; y: number; pressure?: number; kind?: string;
}
export interface MotionFilterKernelContext {
 /** Numeric seed for this node (host seed + filter id, hashed). */
 seed: number;
 rng: () => number;
 timeMs: number;
 /** Eased 0-1 progress inside startMs..startMs+durationMs. */
 progress: number;
 reducedMotion: boolean;
 secondary?: MotionFrame;
 history: MotionFrame[];
 events: MotionFilterEvent[];
 /** Recorded audio energy samples 0-1. */
 audio: number[];
 maskFrame?: MotionFrame;
}
/** Resolved node parameters with normalized access for kernels. */
export class MotionFilterParams {
 constructor(
  private readonly def: MotionFilterDefinition,
  private readonly values: Record<string, number | boolean | string>,
  readonly intensity: number,
 ) {}
 /** Normalized 0-1 value of a numeric parameter (fallback when absent). */
 get(name: string, fallback = 0.5): number {
  const spec = this.def.parameters.find(p => p.name === name);
  const value = this.values[name];
  if (!spec || typeof value !== 'number') return fallback;
  const min = spec.min ?? 0, max = spec.max ?? 1;
  return clamp01((value - min) / (max - min || 1));
 }
 /** Normalized value of the i-th specific parameter, whatever its name. */
 nth(index: number, fallback = 0.5): number {
  const spec = this.def.parameters[index];
  return spec ? this.get(spec.name, fallback) : fallback;
 }
 raw(name: string): number | boolean | string | undefined { return this.values[name]; }
 /** Intensity-scaled amount: kernels multiply their effect by this. */
 get amount(): number { return this.intensity; }
}
export type MotionFilterKernel = (
 frame: MotionFrame, params: MotionFilterParams, ctx: MotionFilterKernelContext,
) => MotionFrame;
export interface MotionFilterKernelEntry { costClass: number; kernel: MotionFilterKernel }
export const kernel = (costClass: number, fn: MotionFilterKernel): MotionFilterKernelEntry =>
 ({ costClass, kernel: fn });

/** Secondary frame or a transparent frame of the same size (dissolve-out). */
export function secondaryOr(ctx: MotionFilterKernelContext, frame: MotionFrame): MotionFrame {
 return ctx.secondary && ctx.secondary.width === frame.width
  && ctx.secondary.height === frame.height
  ? ctx.secondary : createFrame(frame.width, frame.height);
}
/** Latest recorded event at/before timeMs, else frame center. */
export function eventPoint(ctx: MotionFilterKernelContext): { x: number; y: number; pressure: number } {
 let best: MotionFilterEvent | undefined;
 for (const e of ctx.events) if (e.tMs <= ctx.timeMs && (!best || e.tMs >= best.tMs)) best = e;
 const e = best ?? ctx.events[0];
 return e ? { x: clamp01(e.x), y: clamp01(e.y), pressure: clamp01(e.pressure ?? 0.5) }
  : { x: 0.5, y: 0.5, pressure: 0.5 };
}
export function audioLevel(ctx: MotionFilterKernelContext): number {
 if (!ctx.audio.length) return 0;
 const idx = Math.min(ctx.audio.length - 1,
  Math.floor(ctx.progress * ctx.audio.length));
 return clamp01(ctx.audio[idx]);
}
export { cloneFrame };
