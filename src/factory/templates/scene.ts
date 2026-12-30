// Deterministic template scene engine. Compiles a validated intent into a bounded scene and
// samples draw operations at any time. It never touches the network, storage or a browser.
import { sampleLivingGradient } from '../graphics/spatial-choreography.js';
import type { EffectStep } from '../graphics/effect-chain.js';
import type { TemplateAspect, TemplateEngine } from './catalog.js';
import type { IntentFormat, ResolvedMotionIntent } from './intent.js';

export type DrawRgb = readonly [number, number, number];
export type DrawOp =
  | { op: 'vgradient'; x: number; y: number; width: number; height: number; top: DrawRgb; bottom: DrawRgb; alpha: number }
  | { op: 'rect'; x: number; y: number; width: number; height: number; color: DrawRgb; alpha: number }
  | { op: 'circle'; cx: number; cy: number; r: number; color: DrawRgb; alpha: number }
  | { op: 'line'; x1: number; y1: number; x2: number; y2: number; color: DrawRgb; alpha: number; width: number }
  | { op: 'polygon'; points: ReadonlyArray<readonly [number, number]>; color: DrawRgb; alpha: number }
  | { op: 'text'; lines: string[]; x: number; y: number; size: number; color: DrawRgb; alpha: number; align: 'left' | 'center' | 'right' };

export interface CompiledTemplateScene {
  schemaVersion: 1;
  catalogVersion: string;
  templateId: string;
  templateName: string;
  engine: TemplateEngine;
  aspect: TemplateAspect;
  width: 1000;
  height: number;
  durationMs: number;
  speed: number;
  intensity: number;
  format: IntentFormat;
  text: string;
  palette: { background: DrawRgb; primary: DrawRgb; secondary: DrawRgb; accent: DrawRgb };
  paletteHex: { background: string; primary: string; secondary: string; accent: string };
  params: Record<string, number | string | boolean>;
  effects: EffectStep[];
  effectsSource: 'template' | 'intent' | 'none';
}

export const SCENE_REFERENCE_WIDTH = 1000;
const ASPECT_HEIGHT: Record<TemplateAspect, number> = { '16:9': 562.5, '9:16': 1777.5, '1:1': 1000, '4:3': 750 };

/** Reference scene height for an aspect ratio at width 1000. */
export function sceneSizeForAspect(aspect: TemplateAspect): { width: 1000; height: number } {
  return { width: 1000, height: ASPECT_HEIGHT[aspect] };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const easeOutBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
const mixRgb = (a: DrawRgb, b: DrawRgb, t: number): DrawRgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GLYPH_CELL_RATIO = 6 / 7; // horizontal advance per glyph, relative to glyph height
const LINE_HEIGHT_RATIO = 1.28;

/** Greedy word wrap using the bitmap font's fixed cell width. */
export function wrapTextLines(text: string, maxChars: number): string[] {
  const clean = text.replace(/\s+/gu, ' ').trim();
  if (!clean) return [];
  if (maxChars <= 0) return [clean];
  const lines: string[] = [];
  let current = '';
  for (const word of clean.split(' ')) {
    let rest = word;
    while (rest.length > maxChars) {
      if (current) { lines.push(current); current = ''; }
      lines.push(rest.slice(0, maxChars));
      rest = rest.slice(maxChars);
    }
    if (!current) current = rest;
    else if (current.length + 1 + rest.length <= maxChars) current += ` ${rest}`;
    else { lines.push(current); current = rest; }
  }
  if (current) lines.push(current);
  return lines;
}

export function textBlockHeight(lines: number, size: number): number {
  if (lines <= 0) return 0;
  return (lines - 1) * size * LINE_HEIGHT_RATIO + size;
}
export function textLineWidth(line: string, size: number): number {
  return line.length > 0 ? line.length * size * GLYPH_CELL_RATIO - size * (GLYPH_CELL_RATIO - 5 / 7) : 0;
}

function bg(scene: CompiledTemplateScene, ops: DrawOp[], secondaryMix = 0.22) {
  ops.push({
    op: 'vgradient', x: 0, y: 0, width: scene.width, height: scene.height,
    top: scene.palette.background, bottom: mixRgb(scene.palette.background, scene.palette.secondary, secondaryMix), alpha: 1,
  });
}
const rect = (ops: DrawOp[], x: number, y: number, width: number, height: number, color: DrawRgb, alpha: number) => {
  if (width > 0 && height > 0 && alpha > 0) ops.push({ op: 'rect', x, y, width, height, color, alpha: clamp01(alpha) });
};
const circle = (ops: DrawOp[], cx: number, cy: number, r: number, color: DrawRgb, alpha: number) => {
  if (r > 0 && alpha > 0) ops.push({ op: 'circle', cx, cy, r, color, alpha: clamp01(alpha) });
};
function softGlow(ops: DrawOp[], cx: number, cy: number, r: number, color: DrawRgb, alpha: number) {
  circle(ops, cx, cy, r, color, alpha * 0.35);
  circle(ops, cx, cy, r * 0.72, color, alpha * 0.55);
  circle(ops, cx, cy, r * 0.46, color, alpha * 0.8);
}
const line = (ops: DrawOp[], x1: number, y1: number, x2: number, y2: number, color: DrawRgb, alpha: number, width: number) => {
  if (alpha > 0 && width > 0) ops.push({ op: 'line', x1, y1, x2, y2, color, alpha: clamp01(alpha), width });
};

function pushText(ops: DrawOp[], text: string, options: {
  x: number; top: number; size: number; color: DrawRgb; alpha: number; align: 'left' | 'center' | 'right'; maxChars: number;
}) {
  const lines = wrapTextLines(text, options.maxChars);
  if (!lines.length || options.alpha <= 0) return;
  ops.push({ op: 'text', lines, x: options.x, y: options.top, size: options.size, color: options.color, alpha: clamp01(options.alpha), align: options.align });
}
function textCentered(ops: DrawOp[], text: string, cx: number, cy: number, size: number, color: DrawRgb, alpha: number, maxChars: number) {
  const lines = wrapTextLines(text, maxChars);
  if (!lines.length) return;
  const top = cy - textBlockHeight(lines.length, size) / 2;
  pushText(ops, text, { x: cx, top, size, color, alpha, align: 'center', maxChars });
}
function textLeft(ops: DrawOp[], text: string, x: number, top: number, size: number, color: DrawRgb, alpha: number, maxChars: number) {
  pushText(ops, text, { x, top, size, color, alpha, align: 'left', maxChars });
}
function textRight(ops: DrawOp[], text: string, x: number, top: number, size: number, color: DrawRgb, alpha: number, maxChars: number) {
  pushText(ops, text, { x, top, size, color, alpha, align: 'right', maxChars });
}

const num = (scene: CompiledTemplateScene, id: string, fallback: number): number =>
  typeof scene.params[id] === 'number' && Number.isFinite(scene.params[id]) ? scene.params[id] as number : fallback;
const str = (scene: CompiledTemplateScene, id: string, fallback: string): string =>
  typeof scene.params[id] === 'string' ? scene.params[id] as string : fallback;
const bool = (scene: CompiledTemplateScene, id: string, fallback: boolean): boolean =>
  typeof scene.params[id] === 'boolean' ? scene.params[id] as boolean : fallback;

/** Compile a resolved intent into an immutable bounded scene. Pure and deterministic. */
export function compileTemplateScene(resolved: ResolvedMotionIntent): CompiledTemplateScene {
  const size = sceneSizeForAspect(resolved.aspect);
  return {
    schemaVersion: 1, catalogVersion: resolved.catalogVersion, templateId: resolved.templateId,
    templateName: resolved.templateName, engine: resolved.engine, aspect: resolved.aspect,
    width: 1000, height: size.height, durationMs: resolved.durationMs, speed: resolved.speed,
    intensity: resolved.intensity, format: resolved.format, text: resolved.text,
    palette: {
      background: [...resolved.palette.background] as DrawRgb, primary: [...resolved.palette.primary] as DrawRgb,
      secondary: [...resolved.palette.secondary] as DrawRgb, accent: [...resolved.palette.accent] as DrawRgb,
    },
    paletteHex: { ...resolved.paletteHex }, params: { ...resolved.params },
    effects: structuredClone(resolved.effects), effectsSource: resolved.effectsSource,
  };
}

/** Scene time progress in 0..1 after applying the speed factor. */
export function sceneProgress(scene: CompiledTemplateScene, timeMs: number): number {
  if (!Number.isFinite(timeMs) || timeMs < 0 || timeMs > 300000) throw Error('IAMOTION_TEMPLATE_TIME_INVALID');
  return clamp01((timeMs * scene.speed) / scene.durationMs);
}

function bounceY(groundY: number, bounces: number, t: number, rest: number): number {
  const lift = Math.abs(Math.sin(Math.PI * bounces * t));
  return groundY - rest - lift * rest * 4.2;
}

/** Sample draw operations for a scene at timeMs. The rasterizer and the JSON sampler share it. */
export function sampleTemplateScene(scene: CompiledTemplateScene, timeMs: number): { timeMs: number; progress: number; elements: DrawOp[] } {
  const p = sceneProgress(scene, timeMs);
  const t = timeMs * scene.speed;
  const W = scene.width, H = scene.height;
  const { primary, secondary, accent } = scene.palette;
  const intensity = scene.intensity;
  const ops: DrawOp[] = [];

  switch (scene.engine) {
    case 'logo': {
      bg(scene, ops);
      const appear = clamp01(p / 0.28);
      const scale = 0.86 + 0.14 * clamp01(easeOutBack(appear));
      const alphaIn = clamp01(p / 0.18);
      const pulseAmount = num(scene, 'pulse', 0.35);
      const markScale = num(scene, 'markScale', 1);
      const breath = p > 0.35 ? 1 + 0.07 * Math.sin(2 * Math.PI * ((t % 2400) / 2400)) * pulseAmount * intensity : 1;
      const radius = 88 * scale * markScale * breath;
      const cx = 500, cy = H * 0.4;
      softGlow(ops, cx, cy, radius * 2.1, secondary, 0.3 * intensity * alphaIn);
      softGlow(ops, cx, cy, radius * 1.3, accent, 0.24 * intensity * alphaIn);
      circle(ops, cx, cy, radius, secondary, 0.96 * alphaIn);
      circle(ops, cx, cy, radius * 0.42, accent, 0.96 * alphaIn);
      const size = 62 * (0.9 + 0.1 * scale);
      const textTop = H * 0.62 - textBlockHeight(1, size) / 2 + (1 - alphaIn) * 26;
      textCentered(ops, scene.text, 500, textTop + size / 2, size, primary, clamp01((p - 0.08) / 0.24), 14);
      const barWidth = 200 * easeOutCubic(clamp01((p - 0.15) / 0.35));
      rect(ops, 500 - barWidth / 2, H * 0.62 + size * 0.95, barWidth, 8, accent, 0.95 * clamp01((p - 0.15) / 0.2));
      break;
    }
    case 'reel-intro': {
      bg(scene, ops, 0.28);
      const bars = Math.round(num(scene, 'bars', 3));
      const punch = num(scene, 'punch', 0.5);
      for (let i = 0; i < bars; i++) {
        const enter = easeOutCubic(clamp01((p - i * 0.07) / 0.32));
        const barColor = i % 2 === 0 ? secondary : accent;
        rect(ops, 64 + i * 54, -(1 - enter) * (H * 0.52 + i * 120), 24, H * 0.42 + i * 90, barColor, 0.9 * enter);
      }
      const titleSize = 156 * (1 + 0.08 * punch * Math.sin(Math.PI * clamp01(p / 0.7)));
      const rise = (1 - easeOutCubic(clamp01(p / 0.42))) * 170;
      textCentered(ops, scene.text, 500, H * 0.36 + rise, titleSize, primary, clamp01(p / 0.22), 9);
      const underline = 300 * easeOutCubic(clamp01((p - 0.2) / 0.32));
      rect(ops, 500 - underline / 2, H * 0.56, underline, 12, accent, 0.96);
      softGlow(ops, 500, H * 0.36, 420, secondary, 0.16 * intensity * clamp01(p / 0.3));
      break;
    }
    case 'neon-title': {
      bg(scene, ops, 0.16);
      const glow = num(scene, 'glow', 0.7);
      const flicker = num(scene, 'flicker', 0.35);
      const flick = p < 0.2 ? 1 - flicker * 0.5 * (Math.floor(t / 60) % 2) : 1;
      const alpha = clamp01(p / 0.14) * flick;
      const size = 112;
      const lines = wrapTextLines(scene.text, 9);
      const blockH = textBlockHeight(lines.length, size);
      const cy = H * 0.47;
      const halo = 300 + 220 * glow;
      softGlow(ops, 500, cy, halo, accent, 0.3 * glow * alpha);
      softGlow(ops, 500, cy, halo * 0.62, secondary, 0.28 * glow * alpha);
      const top = cy - blockH / 2;
      pushText(ops, scene.text, { x: 500, top: top - 3, size: size * 1.05, color: accent, alpha: 0.3 * glow * alpha, align: 'center', maxChars: 9 });
      pushText(ops, scene.text, { x: 500, top, size, color: primary, alpha, align: 'center', maxChars: 9 });
      line(ops, 250, H * 0.78, 750, H * 0.78, accent, 0.55 * alpha, 3);
      break;
    }
    case 'glass-text': {
      bg(scene, ops, 0.3);
      const parallax = num(scene, 'parallax', 0.4);
      const blobA = { x: 330 + Math.cos(t / 2600) * 130 * parallax, y: H * 0.34 + Math.sin(t / 3100) * 90 * parallax };
      const blobB = { x: 690 + Math.cos(t / 2800 + 2.1) * 150 * parallax, y: H * 0.62 + Math.sin(t / 2400 + 1.3) * 80 * parallax };
      softGlow(ops, blobA.x, blobA.y, 250, secondary, 0.3 * intensity);
      softGlow(ops, blobB.x, blobB.y, 220, accent, 0.26 * intensity);
      softGlow(ops, 500, H * 0.5, 340, primary, 0.1 * intensity);
      const panelW = W * num(scene, 'panelWidth', 0.72), panelH = Math.min(320, H * 0.56);
      const panelX = W / 2 - panelW / 2, panelY = H / 2 - panelH / 2 + (1 - easeOutCubic(clamp01(p / 0.35))) * 48;
      rect(ops, panelX, panelY, panelW, panelH, primary, 0.12);
      rect(ops, panelX, panelY, panelW, 2, accent, 0.45);
      rect(ops, panelX, panelY + panelH - 2, panelW, 2, accent, 0.35);
      rect(ops, panelX, panelY, 2, panelH, accent, 0.4);
      rect(ops, panelX + panelW - 2, panelY, 2, panelH, accent, 0.4);
      rect(ops, panelX + 18, panelY + 16, panelW - 36, 8, primary, 0.24);
      const textSize = 68;
      const lines = wrapTextLines(scene.text, 16);
      const blockH = textBlockHeight(lines.length, textSize);
      textCentered(ops, scene.text, W / 2, panelY + panelH / 2, textSize, primary, clamp01(p / 0.25), 16);
      rect(ops, W / 2 - 60, panelY + panelH / 2 + blockH / 2 + 22, 120 * easeOutCubic(clamp01((p - 0.1) / 0.3)), 6, accent, 0.9);
      break;
    }
    case 'breathing-icon': {
      bg(scene, ops, 0.25);
      const rhythm = Math.max(200, Math.round(num(scene, 'rhythm', 2400)));
      const phase = 2 * Math.PI * ((t % rhythm) / rhythm);
      const breath = (Math.sin(phase) + 1) / 2;
      const radius = 150 * (1 + 0.14 * breath * intensity);
      const hasLabel = scene.text.length > 0;
      const cx = 500, cy = hasLabel ? H * 0.42 : H * 0.5;
      softGlow(ops, cx, cy, radius * 1.9, secondary, 0.3 * intensity * (0.35 + 0.65 * breath));
      softGlow(ops, cx, cy, radius * 1.3, accent, 0.3 * intensity);
      const shape = str(scene, 'shape', 'ring');
      if (shape === 'circle') {
        circle(ops, cx, cy, radius, secondary, 0.95);
        circle(ops, cx, cy, radius * 0.42, accent, 0.95);
      } else if (shape === 'diamond') {
        ops.push({ op: 'polygon', points: [[cx, cy - radius], [cx + radius, cy], [cx, cy + radius], [cx - radius, cy]], color: secondary, alpha: 0.95 });
        const inner = radius * 0.42;
        ops.push({ op: 'polygon', points: [[cx, cy - inner], [cx + inner, cy], [cx, cy + inner], [cx - inner, cy]], color: accent, alpha: 0.95 });
      } else {
        circle(ops, cx, cy, radius, accent, 0.95);
        circle(ops, cx, cy, radius * 0.72, secondary, 0.95);
        circle(ops, cx, cy, radius * 0.56, mixRgb(scene.palette.background, secondary, 0.1), 1);
        circle(ops, cx, cy, radius * 0.18, accent, 0.95);
      }
      if (hasLabel) textCentered(ops, scene.text, 500, H * 0.82, 48, primary, 0.92 * clamp01(p / 0.25), 14);
      break;
    }
    case 'transition': {
      bg(scene, ops, 0.2);
      const e = easeInOutCubic(clamp01(p / 0.78));
      const direction = str(scene, 'direction', 'left');
      const thickness = 18 + 46 * num(scene, 'edge', 0.4);
      if (direction === 'left' || direction === 'right') {
        const panelW = W * e;
        const panelX = direction === 'left' ? W - panelW : 0;
        rect(ops, panelX, 0, panelW, H, secondary, 0.97);
        const edgeX = direction === 'left' ? W - panelW : panelW;
        if (e > 0.001 && e < 0.999) rect(ops, edgeX - thickness / 2, 0, thickness, H, accent, 0.95);
      } else {
        const panelH = H * e;
        const panelY = direction === 'up' ? H - panelH : 0;
        rect(ops, 0, panelY, W, panelH, secondary, 0.97);
        const edgeY = direction === 'up' ? H - panelH : panelH;
        if (e > 0.001 && e < 0.999) rect(ops, 0, edgeY - thickness / 2, W, thickness, accent, 0.95);
      }
      const textAlpha = clamp01((p - 0.48) / 0.22);
      if (scene.text) textCentered(ops, scene.text, 500, H * 0.5, 84, primary, textAlpha, 14);
      break;
    }
    case 'cover': {
      bg(scene, ops, 0.22);
      if (bool(scene, 'grid', true)) {
        for (let i = 1; i <= 4; i++) rect(ops, (W * i) / 5, 0, 1.5, H, primary, 0.1);
        for (let i = 1; i <= 3; i++) rect(ops, 0, (H * i) / 4, W, 1.5, primary, 0.1);
      }
      const blockH = 196 * easeOutCubic(clamp01(p / 0.3));
      rect(ops, 90, 112, 26, blockH, secondary, 0.95);
      const kicker = str(scene, 'kicker', '');
      if (kicker) textLeft(ops, kicker, 150, 122, 30, accent, clamp01(p / 0.2), 24);
      const titleSize = 92;
      const lines = wrapTextLines(scene.text, 14);
      const textTop = 330 + (1 - easeOutCubic(clamp01(p / 0.4))) * 44;
      textLeft(ops, scene.text, 90, textTop, titleSize, primary, clamp01(p / 0.25), 14);
      const titleBottom = textTop + textBlockHeight(lines.length, titleSize);
      const barWidth = 320 * easeOutCubic(clamp01((p - 0.2) / 0.35));
      rect(ops, 90, titleBottom + 42, barWidth, 10, accent, 0.96);
      rect(ops, 90, H - 108, 78 * easeOutCubic(clamp01(p / 0.3)), 8, secondary, 0.9);
      break;
    }
    case 'bounce-trail': {
      bg(scene, ops, 0.25);
      const groundY = H * 0.78;
      const bounces = Math.max(1, Math.round(num(scene, 'bounces', 3)));
      const trail = Math.max(0, Math.round(num(scene, 'trail', 6)));
      line(ops, 0, groundY, W, groundY, accent, 0.35, 3);
      for (let k = trail; k >= 1; k--) {
        const pk = p - k * 0.03;
        if (pk <= 0) continue;
        const tx = 140 + 720 * pk;
        const ty = bounceY(groundY, bounces, pk, 54);
        circle(ops, tx, ty, 50 * (1 - k * 0.055), accent, 0.34 * (1 - k / (trail + 1)) * (0.5 + 0.5 * intensity));
      }
      const x = 140 + 720 * p;
      const y = bounceY(groundY, bounces, p, 54);
      const lift = (groundY - 54 - y) / 228;
      circle(ops, x, groundY, 40 * clamp01(1 - lift * 0.6), primary, 0.22);
      const squash = clamp01(1 - lift * 6);
      ops.push({ op: 'polygon', points: [[x - 54 - squash * 6, y], [x, y - 54 + squash * 6], [x + 54 + squash * 6, y], [x, y + 54 - squash * 6]], color: secondary, alpha: 0.97 });
      circle(ops, x - 16, y - 16, 13, primary, 0.55);
      softGlow(ops, x, y, 110, secondary, 0.28 * intensity);
      if (scene.text) textCentered(ops, scene.text, 500, H * 0.16, 58, primary, clamp01(p / 0.2), 12);
      break;
    }
    case 'ambient': {
      bg(scene, ops, 0.24);
      const drift = num(scene, 'drift', 0);
      const attraction = num(scene, 'attraction', 0);
      const particles = Math.max(0, Math.min(48, Math.round(num(scene, 'particles', 18))));
      const ramp = (channel: number) => channel / 255;
      const gradientColors = [
        secondary.map(ramp) as [number, number, number], accent.map(ramp) as [number, number, number],
        mixRgb(scene.palette.background, primary, 0.3).map(ramp) as [number, number, number],
      ];
      const spots = sampleLivingGradient({
        colors: gradientColors, periodMs: 8000,
        amplitude: clamp01(0.35 + 0.45 * Math.abs(drift) + 0.3 * attraction),
        reducedMotion: false, active: true,
      }, t);
      const unit = H / 100;
      for (const spot of spots) {
        const color: DrawRgb = [Number(spot.color[0]) || 0, Number(spot.color[1]) || 0, Number(spot.color[2]) || 0];
        softGlow(ops, Number(spot.x) * 10, Number(spot.y) * unit, Math.max(60, Number(spot.radius) * unit * 1.7), color, 0.42 * intensity);
      }
      const random = seededRandom(hashString(`template:${scene.templateId}`));
      for (let i = 0; i < particles; i++) {
        const baseX = random() * W, baseY = random() * H, baseR = 4 + random() * 11, phase = random() * Math.PI * 2;
        let x = ((baseX + drift * t * 0.07 + Math.sin(t / 1400 + phase) * 12) % W + W) % W;
        let y = baseY + Math.cos(t / 1800 + phase) * 14;
        if (attraction > 0) {
          const cycle = (t % 3600) / 3600;
          const pull = easeInOutCubic(clamp01(cycle)) * attraction * 0.85;
          x = lerp(x, W / 2, pull);
          y = lerp(y, H / 2, pull);
        }
        circle(ops, x, y, baseR * (0.7 + 0.3 * Math.sin(t / 900 + phase)), i % 3 === 0 ? accent : secondary, 0.28 + 0.4 * intensity);
        circle(ops, x, y, baseR * 0.35, primary, 0.35 * intensity);
      }
      if (scene.text) textCentered(ops, scene.text, 500, H * 0.86, 42, primary, 0.88, 24);
      break;
    }
    case 'editorial-quote': {
      bg(scene, ops, 0.24);
      softGlow(ops, 150, 140, 130, accent, 0.26 * intensity);
      rect(ops, 108, 118, 16, 124, accent, 0.85 * clamp01(p / 0.25));
      rect(ops, 136, 142, 10, 84, secondary, 0.7 * clamp01(p / 0.25));
      const size = 66, x = 108, top = 196;
      const lines = wrapTextLines(scene.text, 26);
      const lineH = size * LINE_HEIGHT_RATIO;
      lines.forEach((entry, index) => {
        const lineAlpha = clamp01((p - index * 0.07) / 0.22);
        const offset = (1 - easeOutCubic(clamp01((p - index * 0.07) / 0.3))) * 22;
        textLeft(ops, entry, x, top + index * lineH + offset, size, primary, lineAlpha, 26);
      });
      const attribution = str(scene, 'attribution', '');
      if (attribution) {
        const attrTop = Math.min(H - 70, top + lines.length * lineH + 34);
        textRight(ops, attribution, 892, attrTop, 32, accent, clamp01((p - 0.38) / 0.3), 28);
      }
      break;
    }
    case 'lower-third': {
      bg(scene, ops, 0.18);
      const enter = easeOutCubic(clamp01(p / 0.3));
      const barW = 700, barH = 150, barY = H * 0.66;
      const barX = 70 - (1 - enter) * 830;
      rect(ops, barX, barY, barW, barH, secondary, 0.94);
      rect(ops, barX, barY, 12, barH, accent, 0.98);
      textLeft(ops, scene.text, barX + 44, barY + 24, 54, primary, clamp01(p / 0.24), 22);
      const role = str(scene, 'role', '');
      if (role) textLeft(ops, role, barX + 44, barY + 92, 30, primary, 0.86 * clamp01((p - 0.1) / 0.25), 30);
      break;
    }
    case 'kpi': {
      bg(scene, ops, 0.25);
      const px = 120, py = 70, pw = W - 240, ph = H - 140;
      rect(ops, px, py, pw, ph, primary, 0.07);
      rect(ops, px, py, pw, 2, accent, 0.4);
      rect(ops, px, py + ph - 2, pw, 2, accent, 0.4);
      rect(ops, px, py, 2, ph, accent, 0.36);
      rect(ops, px + pw - 2, py, 2, ph, accent, 0.36);
      textLeft(ops, scene.text, 170, py + 74, 150, primary, clamp01(p / 0.2), 8);
      const caption = str(scene, 'caption', '');
      if (caption) textLeft(ops, caption, 174, py + 248, 38, primary, 0.88 * clamp01((p - 0.1) / 0.25), 32);
      const baseY = py + ph - 44;
      const fractions = [0.35, 0.55, 0.45, 0.75, 0.92];
      fractions.forEach((fraction, index) => {
        const grow = easeOutCubic(clamp01((p - 0.15 - index * 0.06) / 0.3));
        const barH = 112 * fraction * grow;
        rect(ops, 170 + index * 84, baseY - barH, 54, barH, index === 4 ? accent : secondary, 0.9);
      });
      break;
    }
    case 'process': {
      bg(scene, ops, 0.25);
      const labels = scene.text.split(',').map((entry) => entry.trim()).filter(Boolean).slice(0, 3);
      if (labels.length === 0) labels.push(scene.text);
      const count = labels.length;
      const spacing = count > 1 ? Math.min(260, 620 / (count - 1)) : 0;
      const cx = 500, cy = H * 0.44;
      const firstX = cx - ((count - 1) * spacing) / 2;
      if (count > 1) {
        rect(ops, firstX, cy - 2.5, spacing * (count - 1), 5, primary, 0.22);
        const advance = easeInOutCubic(clamp01(p / 0.8));
        rect(ops, firstX, cy - 3, spacing * (count - 1) * advance, 6, accent, 0.95);
      }
      const step = count > 1 ? 0.8 / (count - 1) : 0;
      labels.forEach((label, index) => {
        const x = firstX + index * spacing;
        const start = count > 1 ? index * step : 0;
        const active = count > 1 ? clamp01((p - start) / 0.15) : clamp01(p / 0.15);
        if (active > 0) softGlow(ops, x, cy, 92, accent, 0.3 * intensity * active);
        circle(ops, x, cy, 42, secondary, 0.3 + 0.65 * active);
        circle(ops, x, cy, 17, accent, 0.92 * active);
        textCentered(ops, label, x, cy + 124, 38, primary, 0.55 + 0.45 * active, 12);
      });
      break;
    }
  }
  return { timeMs, progress: p, elements: ops };
}
