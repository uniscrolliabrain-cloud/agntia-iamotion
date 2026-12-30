// Deterministic bounded 2D rasterizer for preview samples and local export cards.
// It reads sampled motion values only; it never fetches network resources or binaries.
import { encodePng, type RgbaImage } from './png.js';

type Rgb = readonly [number, number, number];
const palette: readonly Rgb[] = [[15, 12, 36], [124, 92, 255], [45, 196, 182], [245, 180, 84], [226, 222, 210], [238, 84, 132]];

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const number = (value: unknown, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const string = (value: unknown) => typeof value === 'string' ? value : '';

export function hash32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blank(width: number, height: number, alpha = 255): RgbaImage {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = alpha;
  return { width, height, rgba };
}

function blendPixel(image: RgbaImage, x: number, y: number, color: Rgb, alpha: number) {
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

function fillRect(image: RgbaImage, left: number, top: number, width: number, height: number, color: Rgb, alpha = 1) {
  const x0 = Math.max(0, Math.round(left));
  const y0 = Math.max(0, Math.round(top));
  const x1 = Math.min(image.width, Math.round(left + width));
  const y1 = Math.min(image.height, Math.round(top + height));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) blendPixel(image, x, y, color, alpha);
}

function strokeRect(image: RgbaImage, left: number, top: number, width: number, height: number, color: Rgb, alpha = 1, thickness = 1) {
  fillRect(image, left, top, width, thickness, color, alpha);
  fillRect(image, left, top + height - thickness, width, thickness, color, alpha);
  fillRect(image, left, top, thickness, height, color, alpha);
  fillRect(image, left + width - thickness, top, thickness, height, color, alpha);
}

function paintBackground(image: RgbaImage, top: Rgb, bottom: Rgb, alpha = 255) {
  for (let y = 0; y < image.height; y++) {
    const t = image.height === 1 ? 0 : y / (image.height - 1);
    const color: Rgb = [top[0] + (bottom[0] - top[0]) * t, top[1] + (bottom[1] - top[1]) * t, top[2] + (bottom[2] - top[2]) * t];
    for (let x = 0; x < image.width; x++) {
      const index = (y * image.width + x) * 4;
      const vignette = 1 - 0.18 * Math.hypot((x / image.width - 0.5) * 2, (y / image.height - 0.5) * 2);
      image.rgba[index] = Math.round(color[0] * vignette);
      image.rgba[index + 1] = Math.round(color[1] * vignette);
      image.rgba[index + 2] = Math.round(color[2] * vignette);
      image.rgba[index + 3] = alpha;
    }
  }
}

function layerColor(kind: string): Rgb {
  if (kind === 'surface') return palette[4];
  if (kind === 'annular') return palette[1];
  if (kind === 'organic') return palette[2];
  if (kind === 'editorial') return palette[3];
  if (kind === 'sculpture') return [212, 170, 110];
  return palette[5];
}

function drawLayerCards(image: RgbaImage, layers: readonly unknown[], multiplier = 1) {
  const count = Math.max(1, layers.length);
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i] && typeof layers[i] === 'object' ? layers[i] as Record<string, unknown> : {};
    const pose = layer.pose && typeof layer.pose === 'object' ? layer.pose as Record<string, unknown> : {};
    const width = Math.max(6, Math.round(image.width * 0.46));
    const height = Math.max(6, Math.round(image.height * 0.22));
    const centerX = image.width / 2 + (i - (count - 1) / 2) * width * 0.3;
    const centerY = image.height * 0.46 + (i - (count - 1) / 2) * height * 0.42;
    const tilt = number(pose.tiltDeg) * image.width / 260;
    const elevation = number(pose.elevationPx) * image.height / 70;
    const opacity = clamp01(number(pose.opacity, 1)) * multiplier;
    const left = Math.round(centerX - width / 2 + tilt);
    const top = Math.round(centerY - height / 2 - elevation);
    fillRect(image, left, top, width, height, layerColor(string(layer.kind)), Math.max(0.2, opacity));
    fillRect(image, left + 2, top + 2, width - 4, Math.max(1, Math.round(height * 0.12)), [255, 255, 255], 0.3 * opacity);
    const localMs = Math.max(0, number(layer.localMs));
    fillRect(image, left, top + height - Math.max(2, Math.round(height * 0.1)),
      Math.max(2, Math.round(width * clamp01(localMs / 1000))), Math.max(2, Math.round(height * 0.08)), palette[1], opacity);
  }
}

function drawSpatial(image: RgbaImage, nodes: readonly unknown[]) {
  const ordered = nodes.map((node, index) => ({ node, index }))
    .sort((a, b) => number((a.node as Record<string, unknown>)?.zIndex) - number((b.node as Record<string, unknown>)?.zIndex) || a.index - b.index);
  const count = Math.max(1, ordered.length);
  const columns = Math.min(3, count);
  const rows = Math.ceil(count / columns);
  for (const { node, index } of ordered) {
    const item = node && typeof node === 'object' ? node as Record<string, unknown> : {};
    const opacity = clamp01(number(item.opacity, 1));
    if (opacity <= 0.01) continue;
    const cellWidth = image.width / (columns + 1);
    const cellHeight = image.height / (rows + 1);
    const col = index % columns;
    const row = Math.floor(index / columns);
    const baseWidth = Math.floor(cellWidth * 0.78);
    const baseHeight = Math.floor(cellHeight * 0.78);
    const baseLeft = Math.round((col + 0.5) * cellWidth - baseWidth / 2);
    const baseTop = Math.round((row + 0.5) * cellHeight - baseHeight / 2);
    const match = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([-\d.]+),\s*([-\d.]+)\)/.exec(string(item.transform));
    const dx = match ? number(Number(match[1])) : 0;
    const dy = match ? number(Number(match[2])) : 0;
    const sx = match ? Math.max(0.1, number(Number(match[3]), 1)) : 1;
    const sy = match ? Math.max(0.1, number(Number(match[4]), 1)) : 1;
    const width = Math.round(baseWidth * sx);
    const height = Math.round(baseHeight * sy);
    const left = baseLeft + dx * (image.width / 400);
    const top = baseTop + dy * (image.height / 200);
    const color = palette[1 + (hash32(string(item.group)) % (palette.length - 1))];
    fillRect(image, left, top, width, height, color, opacity * 0.85);
    strokeRect(image, left, top, width, height, [255, 255, 255], 0.35 * opacity);
  }
}

function drawGradient(image: RgbaImage, spots: readonly unknown[]) {
  const parsed = spots.map((spot) => {
    const item = spot && typeof spot === 'object' ? spot as Record<string, unknown> : {};
    const color = Array.isArray(item.color) ? item.color.map((value) => Math.max(0, Math.min(255, number(value)))) : [128, 128, 128];
    return { color: [color[0] ?? 128, color[1] ?? 128, color[2] ?? 128] as Rgb, x: number(item.x, 50), y: number(item.y, 50), radius: Math.max(1, number(item.radius, 50)) };
  });
  if (!parsed.length) return;
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const px = (x / image.width) * 100;
      const py = (y / image.height) * 100;
      let weightSum = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (const spot of parsed) {
        const sigma = Math.max(6, spot.radius * 0.45);
        const distanceSquared = (px - spot.x) ** 2 + (py - spot.y) ** 2;
        const weight = Math.exp(-distanceSquared / (2 * sigma * sigma));
        weightSum += weight;
        r += weight * spot.color[0];
        g += weight * spot.color[1];
        b += weight * spot.color[2];
      }
      if (weightSum <= 0) continue;
      blendPixel(image, x, y, [r / weightSum, g / weightSum, b / weightSum], clamp01(weightSum) * 0.9);
    }
  }
}

function drawComposition(image: RgbaImage, value: Record<string, unknown>) {
  const active = Array.isArray(value.activeLayers) ? value.activeLayers.map((id) => string(id)) : [];
  const properties = Array.isArray(value.properties) ? value.properties : [];
  const byLayer = new Map<string, Array<Record<string, unknown>>>();
  for (const entry of properties) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const layerId = string(item.layerId);
    const list = byLayer.get(layerId) ?? [];
    list.push(item);
    byLayer.set(layerId, list);
  }
  const count = Math.max(1, active.length);
  active.forEach((layerId, index) => {
    const props = byLayer.get(layerId) ?? [];
    const prop = (name: string) => number(props.find((entry) => entry.property === name)?.value, NaN);
    const opacity = Number.isFinite(prop('opacity')) ? clamp01(prop('opacity')) : 1;
    const scale = Number.isFinite(prop('scale')) ? Math.max(0.15, Math.min(3, prop('scale'))) : 1;
    const translateX = Number.isFinite(prop('translateX')) ? prop('translateX') * (image.width / 300) : 0;
    const translateY = Number.isFinite(prop('translateY')) ? prop('translateY') * (image.height / 300) : 0;
    const width = Math.round(image.width * 0.42 * scale);
    const height = Math.round(image.height * 0.26 * scale);
    const left = Math.round(image.width * ((index + 0.5) / count) - width / 2 + translateX);
    const top = Math.round(image.height / 2 - height / 2 + translateY);
    fillRect(image, left, top, width, height, palette[1 + (index % (palette.length - 1))], Math.max(0.12, opacity));
    strokeRect(image, left, top, width, height, [255, 255, 255], 0.25 * Math.max(0.2, opacity));
    props.slice(0, 4).forEach((entry, barIndex) => {
      const value = clamp01(number(entry.value));
      const barWidth = Math.max(1, Math.round(width * value));
      fillRect(image, left + 2, top + height - 4 - barIndex * 4, barWidth, 2, palette[4], 0.8);
    });
  });
}

function drawCinematic(image: RgbaImage, value: Record<string, unknown>) {
  if (value.ended === true) {
    fillRect(image, 0, 0, image.width, image.height, [8, 6, 20], 0.75);
    return;
  }
  const shots = Array.isArray(value.shots) ? value.shots : [];
  shots.forEach((shot, index) => {
    if (!shot || typeof shot !== 'object') return;
    const item = shot as Record<string, unknown>;
    const opacity = clamp01(number(item.opacity, 1));
    const inset = Math.round(image.width * 0.04 * (index + 1));
    strokeRect(image, inset, inset, image.width - inset * 2, image.height - inset * 2, palette[3], 0.5 * opacity, 2);
    const layers = Array.isArray(item.layers) ? item.layers : [];
    drawLayerCards(image, layers, opacity);
  });
}

function drawFallback(image: RgbaImage, value: unknown) {
  const random = mulberry32(hash32(JSON.stringify(value ?? null)));
  const bars = 6;
  for (let i = 0; i < bars; i++) {
    const height = Math.max(2, Math.round(image.height * (0.15 + random() * 0.6)));
    const width = Math.max(2, Math.round(image.width / (bars * 1.6)));
    const left = Math.round((i + 0.5) * image.width / bars - width / 2);
    fillRect(image, left, image.height - height, width, height, palette[1 + (i % (palette.length - 1))], 0.85);
  }
}

/** Rasterize one sampled preview value into an RGBA image. Output depends only on inputs. */
export function rasterizePreviewValue(capabilityId: string, value: unknown, width: number, height: number): RgbaImage {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > 1024 || height > 1024) {
    throw Error('IAMOTION_PREVIEW_IMAGE_BUDGET');
  }
  const image = blank(width, height);
  paintBackground(image, [16, 12, 42], [42, 30, 86]);
  if (capabilityId === 'spatial.gradient' && Array.isArray(value)) {
    drawGradient(image, value);
  } else if (capabilityId === 'spatial.sample' && Array.isArray(value)) {
    drawSpatial(image, value);
  } else if (capabilityId === 'aesthetic.sample' && Array.isArray(value)) {
    drawLayerCards(image, value);
  } else if (capabilityId === 'composition.sample' && value && typeof value === 'object') {
    drawComposition(image, value as Record<string, unknown>);
  } else if (capabilityId === 'cinematic.frame' && value && typeof value === 'object') {
    drawCinematic(image, value as Record<string, unknown>);
  } else {
    drawFallback(image, value);
  }
  return image;
}

/** Render one preview sample as a PNG plus its geometry. */
export function renderPreviewPng(capabilityId: string, value: unknown, width: number, height: number) {
  const image = rasterizePreviewValue(capabilityId, value, width, height);
  return { width: image.width, height: image.height, png: encodePng(image.width, image.height, image.rgba) };
}

/** Build the deterministic export card raster used by the local renderer. */
export function buildExportCardImage(spec: {
  renderer: string; sourceRevision: number; width: number; height: number; alpha: boolean;
}, seedText: string): RgbaImage {
  const seed = hash32(seedText);
  const random = mulberry32(seed);
  const primary: Rgb = [40 + (seed & 0x3f), 24 + ((seed >>> 6) & 0x3f), 90 + ((seed >>> 12) & 0x5f)];
  const accent: Rgb = [120 + (seed & 0x5f), 90 + ((seed >>> 8) & 0x6f), 200];
  const image = blank(spec.width, spec.height, spec.alpha ? 0 : 255);
  if (!spec.alpha) paintBackground(image, primary, [28, 20, 60]);
  const columns = Math.max(2, Math.min(12, Math.round(spec.width / 24)));
  const rows = Math.max(2, Math.min(12, Math.round(spec.height / 24)));
  for (let i = 0; i < rows; i++) {
    const y = Math.round((i + 0.5) * spec.height / rows);
    for (let x = 0; x < spec.width; x += 4) blendPixel(image, x, y, [255, 255, 255], spec.alpha ? 0.22 : 0.08);
  }
  for (let i = 0; i < columns; i++) {
    const height = Math.max(2, Math.round(spec.height * (0.12 + random() * 0.6)));
    const width = Math.max(2, Math.round(spec.width / (columns * 1.6)));
    const left = Math.round((i + 0.5) * spec.width / columns - width / 2);
    fillRect(image, left, spec.height - height, width, height, accent, 0.8);
  }
  return image;
}

/** Render a deterministic export card for an already validated export spec. */
export function renderExportCard(spec: {
  renderer: string; sourceRevision: number; format: 'png' | 'svg'; width: number; height: number;
  alpha: boolean;
}, seedText: string): Uint8Array {
  const seed = hash32(seedText);
  const random = mulberry32(seed);
  const primary: Rgb = [40 + (seed & 0x3f), 24 + ((seed >>> 6) & 0x3f), 90 + ((seed >>> 12) & 0x5f)];
  const accent: Rgb = [120 + (seed & 0x5f), 90 + ((seed >>> 8) & 0x6f), 200];
  if (spec.format === 'svg') {
    const bars: string[] = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const height = Math.round(spec.height * (0.15 + random() * 0.6));
      const width = Math.max(2, Math.round(spec.width / (count * 1.6)));
      const x = Math.round((i + 0.5) * spec.width / count - width / 2);
      bars.push(`<rect x="${x}" y="${spec.height - height}" width="${width}" height="${height}" fill="rgb(${accent.map((v) => Math.round(v)).join(',')})" fill-opacity="${spec.alpha ? 0.85 : 1}"/>`);
    }
    const rgb = (color: Rgb) => color.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}">` +
      `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="rgb(${rgb(primary)})"/><stop offset="1" stop-color="rgb(28,20,60)"/></linearGradient></defs>` +
      (spec.alpha ? '' : `<rect width="100%" height="100%" fill="url(#bg)"/>`) +
      `<g>${bars.join('')}</g>` +
      `<desc>iamotion-local ${spec.renderer} r${spec.sourceRevision}</desc></svg>`;
    return new TextEncoder().encode(svg);
  }
  return encodePng(spec.width, spec.height, buildExportCardImage(spec, seedText).rgba);
}
