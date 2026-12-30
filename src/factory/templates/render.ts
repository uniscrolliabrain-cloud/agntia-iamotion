// Deterministic template scene rasterizer and sanitized SVG writer, plus the bundled bitmap font.
// No browser, no network, no external font files: output depends only on scene, time and size.
import { encodePng, type RgbaImage } from '../renderers/web/png.js';
import { applyEffectChain, EffectChainSchema, type EffectStep } from '../graphics/effect-chain.js';
import type { DrawOp, DrawRgb, CompiledTemplateScene } from './scene.js';
import { textLineWidth } from './scene.js';

const MAX_DIMENSION = 2048;

const FONT_ROWS: Record<string, string> = {
  ' ': '00000/00000/00000/00000/00000/00000/00000',
  A: '01110/10001/10001/11111/10001/10001/10001', B: '11110/10001/10001/11110/10001/10001/11110',
  C: '01110/10001/10000/10000/10000/10001/01110', D: '11110/10001/10001/10001/10001/10001/11110',
  E: '11111/10000/10000/11110/10000/10000/11111', F: '11111/10000/10000/11110/10000/10000/10000',
  G: '01110/10001/10000/10111/10001/10001/01111', H: '10001/10001/10001/11111/10001/10001/10001',
  I: '11111/00100/00100/00100/00100/00100/11111', J: '00111/00010/00010/00010/00010/10010/01100',
  K: '10001/10010/10100/11000/10100/10010/10001', L: '10000/10000/10000/10000/10000/10000/11111',
  M: '10001/11011/10101/10101/10001/10001/10001', N: '10001/11001/10101/10011/10001/10001/10001',
  O: '01110/10001/10001/10001/10001/10001/01110', P: '11110/10001/10001/11110/10000/10000/10000',
  Q: '01110/10001/10001/10001/10101/10010/01101', R: '11110/10001/10001/11110/10100/10010/10001',
  S: '01111/10000/10000/01110/00001/00001/11110', T: '11111/00100/00100/00100/00100/00100/00100',
  U: '10001/10001/10001/10001/10001/10001/01110', V: '10001/10001/10001/10001/10001/01010/00100',
  W: '10001/10001/10001/10101/10101/11011/10001', X: '10001/10001/01010/00100/01010/10001/10001',
  Y: '10001/10001/01010/00100/00100/00100/00100', Z: '11111/00001/00010/00100/01000/10000/11111',
  '0': '01110/10001/10011/10101/11001/10001/01110', '1': '00100/01100/00100/00100/00100/00100/01110',
  '2': '01110/10001/00001/00010/00100/01000/11111', '3': '11110/00001/00001/01110/00001/00001/11110',
  '4': '00010/00110/01010/10010/11111/00010/00010', '5': '11111/10000/11110/00001/00001/10001/01110',
  '6': '00110/01000/10000/11110/10001/10001/01110', '7': '11111/00001/00010/00100/01000/01000/01000',
  '8': '01110/10001/10001/01110/10001/10001/01110', '9': '01110/10001/10001/01111/00001/00010/01100',
  '.': '00000/00000/00000/00000/00000/00100/00100', ',': '00000/00000/00000/00000/00100/00100/01000',
  ':': '00000/00100/00100/00000/00100/00100/00000', ';': '00000/00100/00100/00000/00100/00100/01000',
  '!': '00100/00100/00100/00100/00100/00000/00100', '?': '01110/10001/00001/00010/00100/00000/00100',
  '-': '00000/00000/00000/11111/00000/00000/00000', '_': '00000/00000/00000/00000/00000/00000/11111',
  '"': '01010/01010/01010/00000/00000/00000/00000', "'": '00100/00100/01000/00000/00000/00000/00000',
  '/': '00001/00010/00010/00100/01000/01000/10000', '&': '01100/10010/10100/01000/10101/10010/01101',
  '%': '11001/11010/00100/01000/01011/10011/00000', '(': '00010/00100/01000/01000/01000/00100/00010',
  ')': '01000/00100/00010/00010/00010/00100/01000', '+': '00000/00100/00100/11111/00100/00100/00000',
  '=': '00000/00000/11111/00000/11111/00000/00000', '*': '00000/00100/10101/01110/10101/00100/00000',
  '#': '01010/01010/11111/01010/11111/01010/01010', '@': '01110/10001/10111/10101/10111/10000/01110',
  '<': '00010/00100/01000/10000/01000/00100/00010', '>': '01000/00100/00010/00001/00010/00100/01000',
};

const GLYPHS = new Map<string, readonly string[]>(
  Object.entries(FONT_ROWS).map(([char, rows]) => [char, rows.split('/')]),
);

function normalizeChar(char: string): string {
  const base = char.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toUpperCase();
  return GLYPHS.has(base) ? base : '?';
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const num = (value: number) => Number(value.toFixed(3));
const rgbInt = (color: DrawRgb): [number, number, number] => [Math.max(0, Math.min(255, Math.round(color[0]))), Math.max(0, Math.min(255, Math.round(color[1]))), Math.max(0, Math.min(255, Math.round(color[2])))];

function hexColor(color: DrawRgb): string {
  const [r, g, b] = rgbInt(color);
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function blankImage(width: number, height: number): RgbaImage {
  return { width, height, rgba: new Uint8ClampedArray(width * height * 4) };
}

function blendPixel(image: RgbaImage, x: number, y: number, color: readonly [number, number, number], alpha: number) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height || alpha <= 0) return;
  const index = (y * image.width + x) * 4;
  const a = clamp01(alpha);
  const dstA = image.rgba[index + 3] / 255;
  const outA = a + dstA * (1 - a);
  if (outA <= 0) return;
  for (let c = 0; c < 3; c++) {
    image.rgba[index + c] = Math.round((color[c] * a + image.rgba[index + c] * dstA * (1 - a)) / outA);
  }
  image.rgba[index + 3] = Math.round(outA * 255);
}

function fillPxRect(image: RgbaImage, x0: number, y0: number, x1: number, y1: number, color: readonly [number, number, number], alpha: number) {
  const left = Math.max(0, Math.floor(x0)), right = Math.min(image.width, Math.ceil(x1));
  const top = Math.max(0, Math.floor(y0)), bottom = Math.min(image.height, Math.ceil(y1));
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) blendPixel(image, x, y, color, alpha);
}

function validateDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw Error('IAMOTION_TEMPLATE_DIMENSIONS_INVALID');
  }
}

interface Scale { sx: number; sy: number }
function paintOps(image: RgbaImage, ops: readonly DrawOp[], sceneHeight: number, scale: Scale) {
  for (const item of ops) {
    if (item.op === 'vgradient') {
      const x0 = item.x * scale.sx, x1 = (item.x + item.width) * scale.sx;
      const y0 = item.y * scale.sy, y1 = (item.y + item.height) * scale.sy;
      const top = Math.max(0, Math.floor(y0)), bottom = Math.min(image.height, Math.ceil(y1));
      const left = Math.max(0, Math.floor(x0)), right = Math.min(image.width, Math.ceil(x1));
      for (let y = top; y < bottom; y++) {
        const t = clamp01((y - y0) / Math.max(1, y1 - y0));
        const color: [number, number, number] = [
          item.top[0] + (item.bottom[0] - item.top[0]) * t,
          item.top[1] + (item.bottom[1] - item.top[1]) * t,
          item.top[2] + (item.bottom[2] - item.top[2]) * t,
        ];
        for (let x = left; x < right; x++) blendPixel(image, x, y, color, item.alpha);
      }
    } else if (item.op === 'rect') {
      const color = rgbInt(item.color);
      const x0 = Math.floor(item.x * scale.sx), x1 = Math.max(x0 + 1, Math.ceil((item.x + item.width) * scale.sx));
      const y0 = Math.floor(item.y * scale.sy), y1 = Math.max(y0 + 1, Math.ceil((item.y + item.height) * scale.sy));
      fillPxRect(image, x0, y0, x1, y1, color, item.alpha);
    } else if (item.op === 'circle') {
      const color = rgbInt(item.color);
      const cx = item.cx * scale.sx, cy = item.cy * scale.sy;
      const rx = item.r * scale.sx, ry = item.r * scale.sy;
      if (rx <= 0 || ry <= 0) continue;
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(image.width - 1, Math.ceil(cx + rx));
      const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(image.height - 1, Math.ceil(cy + ry));
      for (let y = y0; y <= y1; y++) {
        const dy = (y + 0.5 - cy) / ry;
        for (let x = x0; x <= x1; x++) {
          const dx = (x + 0.5 - cx) / rx;
          if (dx * dx + dy * dy <= 1) blendPixel(image, x, y, color, item.alpha);
        }
      }
    } else if (item.op === 'line') {
      const color = rgbInt(item.color);
      const x1 = item.x1 * scale.sx, y1 = item.y1 * scale.sy, x2 = item.x2 * scale.sx, y2 = item.y2 * scale.sy;
      const thickness = Math.max(1, item.width * Math.min(scale.sx, scale.sy));
      if (Math.abs(y2 - y1) < 0.01) {
        fillPxRect(image, Math.min(x1, x2), y1 - thickness / 2, Math.max(x1, x2), y1 + thickness / 2, color, item.alpha);
      } else if (Math.abs(x2 - x1) < 0.01) {
        fillPxRect(image, x1 - thickness / 2, Math.min(y1, y2), x1 + thickness / 2, Math.max(y1, y2), color, item.alpha);
      } else {
        const dx = x2 - x1, dy = y2 - y1;
        const lengthSq = dx * dx + dy * dy;
        const minX = Math.max(0, Math.floor(Math.min(x1, x2) - thickness)), maxX = Math.min(image.width - 1, Math.ceil(Math.max(x1, x2) + thickness));
        const minY = Math.max(0, Math.floor(Math.min(y1, y2) - thickness)), maxY = Math.min(image.height - 1, Math.ceil(Math.max(y1, y2) + thickness));
        for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
          const t = lengthSq === 0 ? 0 : clamp01(((x - x1) * dx + (y - y1) * dy) / lengthSq);
          const dist = Math.hypot(x - (x1 + dx * t), y - (y1 + dy * t));
          if (dist <= thickness / 2) blendPixel(image, x, y, color, item.alpha);
        }
      }
    } else if (item.op === 'polygon') {
      const color = rgbInt(item.color);
      const pts = item.points.map(([x, y]) => [x * scale.sx, y * scale.sy] as const);
      if (pts.length < 3) continue;
      const minX = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[0])))), maxX = Math.min(image.width - 1, Math.ceil(Math.max(...pts.map((p) => p[0]))));
      const minY = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1])))), maxY = Math.min(image.height - 1, Math.ceil(Math.max(...pts.map((p) => p[1]))));
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) blendPixel(image, x, y, color, item.alpha);
      }
    } else if (item.op === 'text') {
      const color = rgbInt(item.color);
      const size = item.size, cell = size / 7;
      const lineH = size * 1.28;
      item.lines.forEach((lineText, lineIndex) => {
        const width = textLineWidth(lineText, size);
        let startX = item.x;
        if (item.align === 'center') startX = item.x - width / 2;
        else if (item.align === 'right') startX = item.x - width;
        const top = item.y + lineIndex * lineH;
        for (let index = 0; index < lineText.length; index++) {
          const glyph = GLYPHS.get(normalizeChar(lineText[index])) ?? GLYPHS.get('?')!;
          const glyphX = startX + index * cell * 6;
          for (let row = 0; row < 7; row++) {
            const rowPattern = glyph[row];
            for (let col = 0; col < 5; col++) {
              if (rowPattern[col] !== '1') continue;
              const sx0 = Math.floor((glyphX + col * cell) * scale.sx);
              const sx1 = Math.max(sx0 + 1, Math.ceil((glyphX + (col + 1) * cell) * scale.sx));
              const sy0 = Math.floor((top + row * cell) * scale.sy);
              const sy1 = Math.max(sy0 + 1, Math.ceil((top + (row + 1) * cell) * scale.sy));
              fillPxRect(image, sx0, sy0, sx1, sy1, color, item.alpha);
            }
          }
        }
      });
    }
  }
  void sceneHeight;
}

/** Rasterize one sampled scene frame into an RGBA image. Transparent skips the scene background. */
export function rasterizeTemplateFrame(
  scene: CompiledTemplateScene, sampled: { elements: readonly DrawOp[] }, width: number, height: number, options: { transparent?: boolean } = {},
): RgbaImage {
  validateDimensions(width, height);
  const image = blankImage(width, height);
  const elements = options.transparent && sampled.elements[0]?.op === 'vgradient' ? sampled.elements.slice(1) : sampled.elements;
  paintOps(image, elements, scene.height, { sx: width / scene.width, sy: height / scene.height });
  return image;
}

/** Render one scene frame as PNG, applying the resolved raster effect chain when present. */
export function renderTemplateFramePng(
  scene: CompiledTemplateScene, sampled: { elements: readonly DrawOp[] }, width: number, height: number,
  options: { effects?: readonly EffectStep[]; transparent?: boolean } = {},
): { width: number; height: number; png: Uint8Array; effectsApplied: string[] } {
  const raw = rasterizeTemplateFrame(scene, sampled, width, height, options);
  let image = raw;
  const effectsApplied: string[] = [];
  const steps = [...(options.effects ?? [])];
  if (steps.length) {
    const chain = EffectChainSchema.parse({ schemaVersion: 1, steps });
    image = applyEffectChain(raw, chain);
    for (const step of chain.steps) if (step.enabled && step.intensity > 0) effectsApplied.push(step.id);
  }
  return { width: image.width, height: image.height, png: encodePng(image.width, image.height, image.rgba), effectsApplied };
}

function escapeXml(text: string): string {
  return text.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;').replace(/'/gu, '&apos;');
}

/** Render one scene frame as sanitized SVG (no script, foreignObject or external href). */
export function renderTemplateFrameSvg(
  scene: CompiledTemplateScene, sampled: { elements: readonly DrawOp[] }, timeMs: number,
  options: { transparent?: boolean; width?: number; height?: number } = {},
): Uint8Array {
  const elements = options.transparent && sampled.elements[0]?.op === 'vgradient' ? sampled.elements.slice(1) : sampled.elements;
  const defs: string[] = [];
  const body: string[] = [];
  let gradientIndex = 0;
  for (const item of elements) {
    const opacity = (value: number) => ` fill-opacity="${Number(clamp01(value).toFixed(4))}"`;
    if (item.op === 'vgradient') {
      const id = `g${gradientIndex++}`;
      defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hexColor(item.top)}"/><stop offset="1" stop-color="${hexColor(item.bottom)}"/></linearGradient>`);
      body.push(`<rect x="${num(item.x)}" y="${num(item.y)}" width="${num(item.width)}" height="${num(item.height)}" fill="url(#${id})"${opacity(item.alpha)}/>`);
    } else if (item.op === 'rect') {
      body.push(`<rect x="${num(item.x)}" y="${num(item.y)}" width="${num(item.width)}" height="${num(item.height)}" fill="${hexColor(item.color)}"${opacity(item.alpha)}/>`);
    } else if (item.op === 'circle') {
      body.push(`<circle cx="${num(item.cx)}" cy="${num(item.cy)}" r="${num(item.r)}" fill="${hexColor(item.color)}"${opacity(item.alpha)}/>`);
    } else if (item.op === 'line') {
      body.push(`<line x1="${num(item.x1)}" y1="${num(item.y1)}" x2="${num(item.x2)}" y2="${num(item.y2)}" stroke="${hexColor(item.color)}" stroke-opacity="${Number(clamp01(item.alpha).toFixed(4))}" stroke-width="${num(item.width)}"/>`);
    } else if (item.op === 'polygon') {
      const points = item.points.map(([x, y]) => `${num(x)},${num(y)}`).join(' ');
      body.push(`<polygon points="${points}" fill="${hexColor(item.color)}"${opacity(item.alpha)}/>`);
    } else if (item.op === 'text') {
      const anchor = item.align === 'center' ? 'middle' : item.align === 'right' ? 'end' : 'start';
      const lineH = item.size * 1.28;
      item.lines.forEach((lineText, index) => {
        const baseline = item.y + index * lineH + item.size * 0.82;
        body.push(`<text x="${num(item.x)}" y="${num(baseline)}" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${num(item.size)}" text-anchor="${anchor}" fill="${hexColor(item.color)}"${opacity(item.alpha)}>${escapeXml(lineText)}</text>`);
      });
    }
  }
  const viewWidth = scene.width, viewHeight = scene.height;
  const outWidth = options.width ?? scene.width;
  const outHeight = options.height ?? Math.round(scene.height);
  const desc = escapeXml(`iamotion-template ${scene.templateId} catalog ${scene.catalogVersion} t=${timeMs}`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outWidth}" height="${outHeight}" viewBox="0 0 ${viewWidth} ${num(viewHeight)}">` +
    (defs.length ? `<defs>${defs.join('')}</defs>` : '') + `<g>${body.join('')}</g><desc>${desc}</desc></svg>`;
  return new TextEncoder().encode(svg);
}
