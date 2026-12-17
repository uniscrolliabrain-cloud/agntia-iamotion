/**
 * Pure RGBA frame primitives for the Ola 4 filter library. No DOM, no
 * canvas, no WebGL: a frame is width/height plus a Uint8ClampedArray of
 * straight-alpha sRGB bytes (the contract layer converts linear /
 * premultiplied declarations at the boundary). Every helper is
 * deterministic: randomness only through the seeded RNG below.
 */
export interface MotionFrame {
 width: number;
 height: number;
 data: Uint8ClampedArray;
}

export function createFrame(width: number, height: number,
 fill: readonly [number, number, number, number] = [0, 0, 0, 0]): MotionFrame {
 const data = new Uint8ClampedArray(width * height * 4);
 for (let i = 0; i < width * height; i++) data.set(fill, i * 4);
 return { width, height, data };
}
export function cloneFrame(f: MotionFrame): MotionFrame {
 return { width: f.width, height: f.height, data: new Uint8ClampedArray(f.data) };
}
export const clamp01 = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
 const t = clamp01((v - a) / (b - a || 1));
 return t * t * (3 - 2 * t);
};
export function luminance(r: number, g: number, b: number): number {
 return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
export function pixelAt(f: MotionFrame, x: number, y: number): [number, number, number, number] {
 const cx = Math.max(0, Math.min(f.width - 1, Math.round(x)));
 const cy = Math.max(0, Math.min(f.height - 1, Math.round(y)));
 const i = (cy * f.width + cx) * 4;
 return [f.data[i], f.data[i + 1], f.data[i + 2], f.data[i + 3]];
}
/** Bilinear sample with edge clamp; coordinates in pixels. */
export function sampleBilinear(f: MotionFrame, x: number, y: number): [number, number, number, number] {
 const x0 = Math.floor(x), y0 = Math.floor(y);
 const tx = x - x0, ty = y - y0;
 const a = pixelAt(f, x0, y0), b = pixelAt(f, x0 + 1, y0);
 const c = pixelAt(f, x0, y0 + 1), d = pixelAt(f, x0 + 1, y0 + 1);
 return [0, 1, 2, 3].map(k =>
  lerp(lerp(a[k], b[k], tx), lerp(c[k], d[k], tx), ty)) as [number, number, number, number];
}
export function setPixel(f: MotionFrame, x: number, y: number,
 rgba: readonly [number, number, number, number]): void {
 if (x < 0 || y < 0 || x >= f.width || y >= f.height) return;
 const i = (y * f.width + x) * 4;
 f.data[i] = rgba[0]; f.data[i + 1] = rgba[1]; f.data[i + 2] = rgba[2]; f.data[i + 3] = rgba[3];
}
/** Alpha-composite a color over a pixel (straight alpha, source-over). */
export function paintPixel(f: MotionFrame, x: number, y: number,
 rgb: readonly [number, number, number], alpha: number): void {
 if (x < 0 || y < 0 || x >= f.width || y >= f.height || alpha <= 0) return;
 const i = (y * f.width + x) * 4;
 const a = clamp01(alpha);
 f.data[i] = lerp(f.data[i], rgb[0], a);
 f.data[i + 1] = lerp(f.data[i + 1], rgb[1], a);
 f.data[i + 2] = lerp(f.data[i + 2], rgb[2], a);
 f.data[i + 3] = Math.max(f.data[i + 3], a * 255);
}
export function drawDisc(f: MotionFrame, cx: number, cy: number, radius: number,
 rgb: readonly [number, number, number], alpha: number): void {
 const r = Math.max(0.5, radius);
 for (let y = Math.floor(cy - r); y <= cy + r; y++) {
  for (let x = Math.floor(cx - r); x <= cx + r; x++) {
   const d = Math.hypot(x - cx, y - cy) / r;
   if (d <= 1) paintPixel(f, x, y, rgb, alpha * (1 - d * d));
  }
 }
}
export function drawLine(f: MotionFrame, x0: number, y0: number, x1: number, y1: number,
 rgb: readonly [number, number, number], alpha: number, widthPx = 1): void {
 const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
 for (let s = 0; s <= steps; s++) {
  const t = s / steps;
  drawDisc(f, lerp(x0, x1, t), lerp(y0, y1, t), widthPx / 2 + 0.4, rgb, alpha);
 }
}

/** Pointwise transform: fn receives r,g,b,a (0-255), x, y, u, v (0-1). */
export function pointwise(f: MotionFrame,
 fn: (r: number, g: number, b: number, a: number, x: number, y: number, u: number, v: number) =>
  readonly [number, number, number, number]): MotionFrame {
 const out = createFrame(f.width, f.height);
 for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
  const i = (y * f.width + x) * 4;
  const [r, g, b, a] = fn(f.data[i], f.data[i + 1], f.data[i + 2], f.data[i + 3],
   x, y, f.width > 1 ? x / (f.width - 1) : 0, f.height > 1 ? y / (f.height - 1) : 0);
  out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = a;
 }
 return out;
}
/** Displacement warp: fn maps destination pixel to source pixel coords. */
export function warp(f: MotionFrame,
 fn: (x: number, y: number, u: number, v: number) => readonly [number, number]): MotionFrame {
 const out = createFrame(f.width, f.height);
 for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
  const [sx, sy] = fn(x, y, f.width > 1 ? x / (f.width - 1) : 0,
   f.height > 1 ? y / (f.height - 1) : 0);
  const [r, g, b, a] = sampleBilinear(f, sx, sy);
  const i = (y * f.width + x) * 4;
  out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = a;
 }
 return out;
}
/** Separable box blur, radius in pixels (0 = clone). */
export function boxBlur(f: MotionFrame, radius: number): MotionFrame {
 const r = Math.max(0, Math.round(radius));
 if (r === 0) return cloneFrame(f);
 const tmp = createFrame(f.width, f.height);
 const out = createFrame(f.width, f.height);
 const pass = (src: MotionFrame, dst: MotionFrame, horizontal: boolean) => {
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   let sr = 0, sg = 0, sb = 0, sa = 0, n = 0;
   for (let k = -r; k <= r; k++) {
    const [pr, pg, pb, pa] = pixelAt(src, horizontal ? x + k : x, horizontal ? y : y + k);
    sr += pr; sg += pg; sb += pb; sa += pa; n++;
   }
   const i = (y * f.width + x) * 4;
   dst.data[i] = sr / n; dst.data[i + 1] = sg / n; dst.data[i + 2] = sb / n; dst.data[i + 3] = sa / n;
  }
 };
 pass(f, tmp, true); pass(tmp, out, false);
 return out;
}
/** Sobel luminance edge magnitude 0-1 per pixel. */
export function edgeMap(f: MotionFrame): Float32Array {
 const lum = new Float32Array(f.width * f.height);
 for (let i = 0; i < lum.length; i++) {
  lum[i] = luminance(f.data[i * 4], f.data[i * 4 + 1], f.data[i * 4 + 2]);
 }
 const at = (x: number, y: number) => lum[
  Math.max(0, Math.min(f.height - 1, y)) * f.width +
  Math.max(0, Math.min(f.width - 1, x))];
 const out = new Float32Array(lum.length);
 for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
  const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)
   - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
  const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)
   - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
  out[y * f.width + x] = Math.min(1, Math.hypot(gx, gy));
 }
 return out;
}
export function meanLuminance(f: MotionFrame): number {
 let sum = 0;
 const n = f.width * f.height;
 for (let i = 0; i < n; i++) {
  sum += luminance(f.data[i * 4], f.data[i * 4 + 1], f.data[i * 4 + 2])
   * (f.data[i * 4 + 3] / 255);
 }
 return n ? sum / n : 0;
}
/** FNV-1a 64 over dimensions + bytes: reference-frame checksum. */
export function frameChecksum(f: MotionFrame): string {
 let hash = 0xcbf29ce484222325n;
 const prime = 0x100000001b3n, mask = 0xffffffffffffffffn;
 const mix = (byte: number) => { hash ^= BigInt(byte & 0xff); hash = (hash * prime) & mask; };
 mix(f.width); mix(f.width >> 8); mix(f.height); mix(f.height >> 8);
 for (const byte of f.data) mix(byte);
 return 'fnv1a64:' + hash.toString(16).padStart(16, '0');
}
export function resizeFrame(f: MotionFrame, width: number, height: number): MotionFrame {
 const out = createFrame(width, height);
 for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  const [r, g, b, a] = sampleBilinear(f,
   width > 1 ? x / (width - 1) * (f.width - 1) : 0,
   height > 1 ? y / (height - 1) * (f.height - 1) : 0);
  const i = (y * width + x) * 4;
  out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = a;
 }
 return out;
}

/** Deterministic seed hashing (string or uint32) + mulberry32 RNG. */
export function hashSeed(seed: string | number): number {
 const text = String(seed);
 let h = 2166136261;
 for (let i = 0; i < text.length; i++) {
  h ^= text.charCodeAt(i);
  h = Math.imul(h, 16777619);
 }
 return h >>> 0;
}
export function seededRng(seed: string | number): () => number {
 let state = hashSeed(seed) || 1;
 return () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
 };
}
/** Deterministic value noise in 0-1, smoothstep-interpolated lattice. */
export function valueNoise(seed: number, x: number, y: number): number {
 const lattice = (ix: number, iy: number) => {
  let h = (seed ^ Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
 };
 const ix = Math.floor(x), iy = Math.floor(y);
 const tx = x - ix, ty = y - iy;
 const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
 return lerp(lerp(lattice(ix, iy), lattice(ix + 1, iy), sx),
  lerp(lattice(ix, iy + 1), lattice(ix + 1, iy + 1), sx), sy);
}
export function fbm(seed: number, x: number, y: number, octaves = 4): number {
 let sum = 0, amp = 0.5, fx = x, fy = y;
 for (let o = 0; o < octaves; o++) {
  sum += amp * valueNoise(seed + o * 101, fx, fy);
  fx *= 2; fy *= 2; amp *= 0.5;
 }
 return sum;
}
/** HSL (h 0-1) to RGB bytes. */
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
 const hue = ((h % 1) + 1) % 1;
 const c = (1 - Math.abs(2 * l - 1)) * s;
 const x = c * (1 - Math.abs(((hue * 6) % 2) - 1));
 const m = l - c / 2;
 const seg = Math.floor(hue * 6) % 6;
 const rgb: [number, number, number][] = [
  [c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
 const [r, g, b] = rgb[seg];
 return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
