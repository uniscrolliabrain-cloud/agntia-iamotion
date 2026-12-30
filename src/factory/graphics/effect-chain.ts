// Executable subset of the post-production effects catalog (FX-182..FX-200).
// Catalog entries outside this list remain design-only; this module never claims all 200 are implemented.
import { z } from 'zod';
import type { RgbaImage } from '../renderers/web/png.js';

type Rgb = readonly [number, number, number];
const unit = z.number().finite().min(0).max(1);
const rgb255 = z.tuple([z.number().int().min(0).max(255), z.number().int().min(0).max(255), z.number().int().min(0).max(255)]);
const common = { enabled: z.boolean().default(true), intensity: unit.default(1) };

export const EffectStepSchema = z.discriminatedUnion('id', [
  z.strictObject({ id: z.literal('FX-182'), ...common, distance: z.number().int().min(0).max(64).default(8), angleDeg: z.number().finite().min(-180).max(180).default(0) }),
  z.strictObject({ id: z.literal('FX-183'), ...common, size: z.number().int().min(1).max(8).default(1), seed: z.number().int().min(0).max(0xffffffff).default(1) }),
  z.strictObject({ id: z.literal('FX-184'), ...common, cell: z.number().int().min(2).max(32).default(6), angleDeg: z.number().finite().min(-180).max(180).default(45) }),
  z.strictObject({ id: z.literal('FX-185'), ...common, threshold: unit.default(0.6), axis: z.enum(['x', 'y']).default('x'), maxLength: z.number().int().min(1).max(512).default(128) }),
  z.strictObject({ id: z.literal('FX-189'), ...common, spacing: z.number().int().min(2).max(16).default(3) }),
  z.strictObject({ id: z.literal('FX-192'), ...common, levels: z.number().int().min(2).max(16).default(5) }),
  z.strictObject({ id: z.literal('FX-194'), ...common, dark: rgb255.default([18, 12, 40]), light: rgb255.default([255, 214, 160]), contrast: z.number().finite().min(0).max(2).default(1) }),
  z.strictObject({ id: z.literal('FX-195'), ...common, threshold: unit.default(0.5) }),
  z.strictObject({ id: z.literal('FX-200'), ...common, palette: z.enum(['inferno', 'iron']).default('inferno') }),
]);
export type EffectStep = z.infer<typeof EffectStepSchema>;
export const EffectChainSchema = z.strictObject({
  schemaVersion: z.literal(1),
  steps: z.array(EffectStepSchema).min(1).max(16),
});
export type EffectChain = z.infer<typeof EffectChainSchema>;

export const implementedEffects = [
  { id: 'FX-182', name: 'RGB Chromatic Split', family: 'postproduction' },
  { id: 'FX-183', name: 'Cinematic Film Grain', family: 'postproduction' },
  { id: 'FX-184', name: 'Halftone Morphing', family: 'postproduction' },
  { id: 'FX-185', name: 'Pixel Sorting', family: 'postproduction' },
  { id: 'FX-189', name: 'CRT Scanlines', family: 'postproduction' },
  { id: 'FX-192', name: 'Posterization', family: 'postproduction' },
  { id: 'FX-194', name: 'Duotone Gradient', family: 'postproduction' },
  { id: 'FX-195', name: 'Solarization', family: 'postproduction' },
  { id: 'FX-200', name: 'Thermal Vision', family: 'postproduction' },
] as const;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const clamp255 = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function validateImage(image: RgbaImage) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 1 || image.height < 1 || image.width > 2048 || image.height > 2048 ||
      !(image.rgba instanceof Uint8ClampedArray) || image.rgba.length !== image.width * image.height * 4) {
    throw Error('IAMOTION_EFFECT_IMAGE_INVALID');
  }
}
function copyImage(image: RgbaImage): RgbaImage {
  return { width: image.width, height: image.height, rgba: new Uint8ClampedArray(image.rgba) };
}

function chromaticSplit(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-182' }>) {
  const out = copyImage(source);
  const radians = step.angleDeg * Math.PI / 180;
  const dx = Math.round(Math.cos(radians) * step.distance);
  const dy = Math.round(Math.sin(radians) * step.distance);
  const { width, height, rgba } = source;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const redIndex = (y * width + Math.max(0, Math.min(width - 1, x + dx))) * 4;
      const blueIndex = (Math.max(0, Math.min(height - 1, y + dy)) * width + x) * 4;
      const mix = step.intensity;
      out.rgba[index] = clamp255(rgba[index] * (1 - mix) + rgba[redIndex] * mix);
      out.rgba[index + 2] = clamp255(rgba[index + 2] * (1 - mix) + rgba[blueIndex + 2] * mix);
    }
  }
  return out;
}

function filmGrain(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-183' }>) {
  const out = copyImage(source);
  const random = mulberry32(step.seed);
  const strength = step.intensity * 42;
  const { width, height } = source;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const noise = (random() - 0.5) * strength;
      const block = step.size > 1 ? ((Math.floor(x / step.size) + Math.floor(y / step.size) * 131) & 0xffff) * 0.0001 : 0;
      for (let c = 0; c < 3; c++) out.rgba[index + c] = clamp255(source.rgba[index + c] + noise + block * strength);
    }
  }
  return out;
}

function halftone(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-184' }>) {
  const out = copyImage(source);
  const { width, height } = source;
  const cell = step.cell;
  const cellsX = Math.ceil(width / cell);
  const cellsY = Math.ceil(height / cell);
  const averages = new Float64Array(cellsX * cellsY);
  const counts = new Float64Array(cellsX * cellsY);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cellIndex = Math.floor(y / cell) * cellsX + Math.floor(x / cell);
      const index = (y * width + x) * 4;
      averages[cellIndex] += luminance(source.rgba[index], source.rgba[index + 1], source.rgba[index + 2]);
      counts[cellIndex] += 1;
    }
  }
  for (let i = 0; i < averages.length; i++) averages[i] = counts[i] > 0 ? averages[i] / counts[i] / 255 : 0;
  const angle = step.angleDeg * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const radius = cell * 0.62;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const cx = (Math.floor(x / cell) + 0.5) * cell;
      const cy = (Math.floor(y / cell) + 0.5) * cell;
      const localX = x - cx;
      const localY = y - cy;
      const rx = localX * cos - localY * sin;
      const ry = localX * sin + localY * cos;
      const coverage = clamp01(averages[Math.floor(y / cell) * cellsX + Math.floor(x / cell)]);
      const dotRadius = Math.sqrt(coverage) * radius;
      const dot = Math.hypot(rx, ry) <= dotRadius ? 1 : 0;
      const target = dot ? coverage * 255 : 20;
      for (let c = 0; c < 3; c++) out.rgba[index + c] = clamp255(source.rgba[index + c] * (1 - step.intensity) + target * step.intensity);
    }
  }
  return out;
}

function pixelSort(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-185' }>) {
  const out = copyImage(source);
  const { width, height } = source;
  const threshold = step.threshold * 255;
  const sortLine = (pixels: number[][]) => {
    let start = -1;
    for (let i = 0; i <= pixels.length; i++) {
      const inside = i < pixels.length && luminance(pixels[i][0], pixels[i][1], pixels[i][2]) >= threshold;
      if (inside && start < 0) start = i;
      if ((!inside || i === pixels.length) && start >= 0) {
        const end = Math.min(i, start + step.maxLength);
        const segment = pixels.slice(start, end).sort((a, b) => luminance(a[0], a[1], a[2]) - luminance(b[0], b[1], b[2]));
        for (let j = 0; j < segment.length; j++) pixels[start + j] = segment[j];
        start = -1;
      }
    }
  };
  if (step.axis === 'x') {
    for (let y = 0; y < height; y++) {
      const line: number[][] = [];
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        line.push([source.rgba[index], source.rgba[index + 1], source.rgba[index + 2], source.rgba[index + 3]]);
      }
      sortLine(line);
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        for (let c = 0; c < 4; c++) out.rgba[index + c] = clamp255(source.rgba[index + c] * (1 - step.intensity) + line[x][c] * step.intensity);
      }
    }
  } else {
    for (let x = 0; x < width; x++) {
      const line: number[][] = [];
      for (let y = 0; y < height; y++) {
        const index = (y * width + x) * 4;
        line.push([source.rgba[index], source.rgba[index + 1], source.rgba[index + 2], source.rgba[index + 3]]);
      }
      sortLine(line);
      for (let y = 0; y < height; y++) {
        const index = (y * width + x) * 4;
        for (let c = 0; c < 4; c++) out.rgba[index + c] = clamp255(source.rgba[index + c] * (1 - step.intensity) + line[y][c] * step.intensity);
      }
    }
  }
  return out;
}

function crtScanlines(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-189' }>) {
  const out = copyImage(source);
  const { width, height } = source;
  for (let y = 0; y < height; y++) {
    if (y % step.spacing !== step.spacing - 1) continue;
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) out.rgba[index + c] = clamp255(source.rgba[index + c] * (1 - 0.45 * step.intensity));
    }
  }
  return out;
}

function posterize(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-192' }>) {
  const out = copyImage(source);
  const levels = step.levels - 1;
  for (let i = 0; i < source.rgba.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const value = source.rgba[i + c];
      const quantized = clamp255(Math.round(value / 255 * levels) * 255 / levels);
      out.rgba[i + c] = clamp255(value * (1 - step.intensity) + quantized * step.intensity);
    }
  }
  return out;
}

function duotone(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-194' }>) {
  const out = copyImage(source);
  for (let i = 0; i < source.rgba.length; i += 4) {
    const lum = luminance(source.rgba[i], source.rgba[i + 1], source.rgba[i + 2]) / 255;
    const t = clamp01((lum - 0.5) * step.contrast + 0.5);
    for (let c = 0; c < 3; c++) {
      const target = (step.dark[c] as number) + ((step.light[c] as number) - (step.dark[c] as number)) * t;
      out.rgba[i + c] = clamp255(source.rgba[i + c] * (1 - step.intensity) + target * step.intensity);
    }
  }
  return out;
}

function solarization(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-195' }>) {
  const out = copyImage(source);
  const threshold = step.threshold * 255;
  for (let i = 0; i < source.rgba.length; i += 4) {
    const lum = luminance(source.rgba[i], source.rgba[i + 1], source.rgba[i + 2]);
    if (lum <= threshold) continue;
    for (let c = 0; c < 3; c++) {
      out.rgba[i + c] = clamp255(source.rgba[i + c] * (1 - step.intensity) + (255 - source.rgba[i + c]) * step.intensity);
    }
  }
  return out;
}

const palettes: Record<'inferno' | 'iron', readonly Rgb[]> = {
  inferno: [[0, 0, 4], [87, 16, 110], [188, 55, 84], [249, 142, 9], [252, 255, 164]],
  iron: [[0, 0, 0], [48, 16, 104], [158, 40, 100], [249, 140, 10], [255, 240, 200]],
};
function thermal(source: RgbaImage, step: Extract<EffectStep, { id: 'FX-200' }>) {
  const out = copyImage(source);
  const stops = palettes[step.palette];
  for (let i = 0; i < source.rgba.length; i += 4) {
    const lum = clamp01(luminance(source.rgba[i], source.rgba[i + 1], source.rgba[i + 2]) / 255);
    const position = lum * (stops.length - 1);
    const low = Math.floor(position);
    const high = Math.min(stops.length - 1, low + 1);
    const mix = position - low;
    for (let c = 0; c < 3; c++) {
      const target = stops[low][c] + (stops[high][c] - stops[low][c]) * mix;
      out.rgba[i + c] = clamp255(source.rgba[i + c] * (1 - step.intensity) + target * step.intensity);
    }
  }
  return out;
}

/** Validate and apply a bounded, deterministic effect chain. Input image is not mutated. */
export function applyEffectChain(input: RgbaImage, chainInput: unknown): RgbaImage {
  validateImage(input);
  const chain = EffectChainSchema.parse(chainInput);
  let current = copyImage(input);
  for (const step of chain.steps) {
    if (!step.enabled || step.intensity === 0) continue;
    switch (step.id) {
      case 'FX-182': current = chromaticSplit(current, step); break;
      case 'FX-183': current = filmGrain(current, step); break;
      case 'FX-184': current = halftone(current, step); break;
      case 'FX-185': current = pixelSort(current, step); break;
      case 'FX-189': current = crtScanlines(current, step); break;
      case 'FX-192': current = posterize(current, step); break;
      case 'FX-194': current = duotone(current, step); break;
      case 'FX-195': current = solarization(current, step); break;
      case 'FX-200': current = thermal(current, step); break;
    }
  }
  return current;
}
