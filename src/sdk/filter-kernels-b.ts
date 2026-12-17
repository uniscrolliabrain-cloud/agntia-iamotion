import {
 createFrame, cloneFrame, pointwise, warp, boxBlur, edgeMap, pixelAt,
 paintPixel, drawDisc, drawLine, setPixel, luminance, clamp01, lerp,
 smoothstep, fbm, valueNoise, hslToRgb, seededRng,
} from './filter-frame.js';
import {
 kernel, secondaryOr, eventPoint, audioLevel,
 type MotionFilterKernelEntry,
} from './filter-kernel-core.js';

/** Families 5-7 kernels: optics/materials, typography (frame subset),
 * interaction (host-recorded event/audio tracks). */
export const filterKernelsB: Record<string, MotionFilterKernelEntry> = {
 // ---- 5. Óptica y materiales ----
 'FX-081': kernel(2, (f, p) => { // Chromatic Refraction
  const shift = (1 + p.get('dispersión') * 9) * p.amount;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const dx = (u - 0.5) * shift, dy = (v - 0.5) * shift;
   return [pixelAt(f, x + dx, y + dy)[0], g,
    pixelAt(f, x - dx, y - dy)[2], a];
  });
 }),
 'FX-082': kernel(3, (f, p, c) => { // Dynamic Caustics
  return pointwise(f, (r, g, b, a, x, y) => {
   const scale = 6 + p.get('escala') * 20;
   const n1 = fbm(c.seed, x / scale + c.timeMs / 5000, y / scale);
   const n2 = fbm(c.seed + 8, x / scale, y / scale - c.timeMs / 6000);
   const caustic = Math.pow(clamp01(1 - Math.abs(n1 - n2) * 4), 3)
    * p.get('intensidad', 0.7) * p.amount;
   return [r + caustic * 160, g + caustic * 200, b + caustic * 220, a];
  });
 }),
 'FX-083': kernel(2, (f, p, c) => { // Iridescent Shader
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const lum = luminance(r, g, b);
   const [ir, ig, ib] = hslToRgb(
    lum * (0.5 + p.get('espesor')) + u * 0.4 + c.timeMs / 12000, 0.75, 0.6);
   const m = 0.5 * p.amount;
   return [lerp(r, ir, m), lerp(g, ig, m), lerp(b, ib, m), a];
  });
 }),
 'FX-084': kernel(3, (f, p, c) => { // Emissive Edge Lighting
  const edges = edgeMap(f);
  const pulse = 0.7 + 0.3 * Math.sin(c.timeMs / 500 * (0.5 + p.get('pulso', 0.5)));
  return pointwise(f, (r, g, b, a, x, y) => {
   const e = Math.pow(edges[y * f.width + x], 1.4)
    * p.get('emisión', 0.8) * pulse * p.amount;
   return [r + e * 80, g + e * 200, b + e * 255, Math.max(a, e * 255)];
  });
 }),
 'FX-085': kernel(4, (f, p) => { // Volumetric God Rays: radial light accumulation
  const cx = f.width * 0.7, cy = f.height * 0.25;
  const out = cloneFrame(f);
  const density = p.get('densidad');
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   let acc = 0;
   for (let s = 1; s <= 10; s++) {
    const t = s / 10;
    const [r, g, b] = pixelAt(f, lerp(x, cx, t * 0.7), lerp(y, cy, t * 0.7));
    acc += luminance(r, g, b) * (1 - t);
   }
   const ray = acc / 10 * density * p.amount;
   const i = (y * f.width + x) * 4;
   out.data[i] += ray * 190; out.data[i + 1] += ray * 170; out.data[i + 2] += ray * 110;
  }
  return out;
 }),
 'FX-086': kernel(3, (f, p) => { // Anisotropic Metal: directional streak + metal map
  const streak = Math.round(2 + p.get('rugosidad') * 12 * p.amount);
  const out = createFrame(f.width, f.height);
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   let sr = 0, sg = 0, sb = 0, sa = 0;
   for (let k = -streak; k <= streak; k++) {
    const [r, g, b, a] = pixelAt(f, x + k, y);
    sr += r; sg += g; sb += b; sa += a;
   }
   const n = streak * 2 + 1;
   const lum = luminance(sr / n, sg / n, sb / n);
   const metal = lerp(lum, Math.pow(lum, 0.6), p.get('metalicidad', 0.7)) * 255;
   setPixel(out, x, y, [metal * 0.95, metal * 0.98, metal * 1.05, sa / n]);
  }
  return out;
 }),
 'FX-087': kernel(3, (f, p) => { // Subsurface Scattering: warm blurred bleed
  const blurred = boxBlur(f, Math.max(1, Math.round(1 + p.get('radio') * 6)));
  return pointwise(f, (r, g, b, a, x, y) => {
   const [br, bg, bb] = pixelAt(blurred, x, y);
   const m = 0.45 * p.amount;
   return [lerp(r, br * 1.15 + 26, m), lerp(g, bg * 0.92, m),
    lerp(b, bb * 0.8, m), a];
  });
 }),
 'FX-088': kernel(3, (f, p) => { // Fresnel Halo
  const edges = edgeMap(f);
  const blurred = boxBlur(f, 3);
  return pointwise(f, (r, g, b, a, x, y) => {
   const e = Math.pow(edges[y * f.width + x], 1 + p.get('potencia') * 2)
    * p.get('intensidad', 0.8) * p.amount;
   const [br, bg, bb] = pixelAt(blurred, x, y);
   return [lerp(r, br + 120, e), lerp(g, bg + 150, e), lerp(b, bb + 200, e),
    Math.max(a, e * 255)];
  });
 }),
 'FX-089': kernel(2, (f, p, c) => { // Thin Film Interference
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const lum = luminance(r, g, b);
   const bands = Math.sin((lum * (2 + p.get('espesor') * 8) + u + v) * Math.PI * 2);
   const [ir, ig, ib] = hslToRgb(0.55 + bands * 0.3 + c.timeMs / 20000, 0.8, 0.62);
   const m = (0.25 + Math.abs(bands) * 0.4) * p.amount;
   return [lerp(r, ir, m), lerp(g, ig, m), lerp(b, ib, m), a];
  });
 }),
 'FX-090': kernel(4, (f, p) => { // Prismatic Bloom
  const threshold = p.get('umbral');
  const highlights = pointwise(f, (r, g, b, a) =>
   luminance(r, g, b) > threshold ? [r, g, b, a] : [0, 0, 0, 255]);
  const blurred = boxBlur(highlights, Math.max(1, Math.round(1 + p.get('radio') * 7)));
  const shift = Math.round(p.get('dispersión') * 5 * p.amount);
  return pointwise(f, (r, g, b, a, x, y) => [
   r + pixelAt(blurred, x + shift, y)[0] * 0.75 * p.amount,
   g + pixelAt(blurred, x, y)[1] * 0.75 * p.amount,
   b + pixelAt(blurred, x - shift, y)[2] * 0.75 * p.amount, a]);
 }),
 'FX-091': kernel(4, (f, p) => { // Bokeh Aperture: blurred highlights as discs
  const blurred = boxBlur(f, Math.max(1, Math.round(2 + p.get('apertura') * 6)));
  const out = pointwise(blurred, (r, g, b, a) => [r * 0.85, g * 0.85, b * 0.9, a]);
  const sides = Math.max(3, Math.round(3 + p.get('lados', 0.3) * 7));
  for (let y = 2; y < f.height; y += 3) for (let x = 2; x < f.width; x += 3) {
   const [r, g, b] = pixelAt(f, x, y);
   if (luminance(r, g, b) > 0.72) {
    const radius = 2 + p.get('apertura') * 6;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
     const angle = Math.atan2(dy, dx);
     const poly = Math.cos(Math.PI / sides)
      / Math.cos(((angle % (Math.PI * 2 / sides)) + Math.PI * 2 / sides)
       % (Math.PI * 2 / sides) - Math.PI / sides);
     if (Math.hypot(dx, dy) * poly <= radius) {
      paintPixel(out, Math.round(x + dx), Math.round(y + dy), [r, g, b],
       0.28 * p.amount);
     }
    }
   }
  }
  return out;
 }),
 'FX-092': kernel(3, (f, p, c) => { // Lens Flare
  const out = cloneFrame(f);
  const sx = f.width * 0.78, sy = f.height * 0.22;
  const intensity = p.get('intensidad', 0.8) * p.amount;
  drawDisc(out, sx, sy, Math.min(f.width, f.height) * 0.22, [255, 240, 210], 0.5 * intensity);
  drawDisc(out, sx, sy, Math.min(f.width, f.height) * 0.07, [255, 255, 245], 0.95 * intensity);
  const ghosts = Math.max(1, Math.round(1 + p.get('fantasmas', 0.4) * 6));
  for (let i = 1; i <= ghosts; i++) {
   const t = i / (ghosts + 1);
   const gx = lerp(sx, f.width - sx, t), gy = lerp(sy, f.height - sy, t);
   const [r, g, b] = hslToRgb(0.55 + i * 0.09, 0.7, 0.65);
   drawDisc(out, gx, gy, Math.min(f.width, f.height) * (0.04 + t * 0.06),
    [r, g, b], 0.3 * intensity);
  }
  void c;
  return out;
 }),
 'FX-093': kernel(3, (f, p) => { // Anamorphic Streak
  const length = Math.round(4 + p.get('longitud') * 30 * p.amount);
  const out = cloneFrame(f);
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const [r, g, b] = pixelAt(f, x, y);
   if (luminance(r, g, b) > p.get('umbral', 0.65)) {
    for (let k = -length; k <= length; k++) {
     paintPixel(out, x + k, y, [120, 190, 255],
      (1 - Math.abs(k) / length) * 0.3 * p.amount);
    }
   }
  }
  return out;
 }),
 'FX-094': kernel(2, (f, p, c) => { // Moving Gobo: projected shadow pattern
  const angle = p.get('giro') * Math.PI + c.timeMs / 9000;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return pointwise(f, (r, g, b, a, x, y) => {
   const rx = x * cos - y * sin, ry = x * sin + y * cos;
   const pattern = valueNoise(c.seed, rx / 9, ry / 9);
   const shadow = smoothstep(0.35, 0.65, pattern) * p.get('contraste', 0.7) * p.amount;
   const shade = 1 - shadow * 0.65;
   return [r * shade, g * shade, b * shade, a];
  });
 }),
 'FX-095': kernel(3, (f, p, c) => { // Neon Pulse
  const edges = edgeMap(f);
  const pulse = 0.55 + 0.45 * Math.sin(c.timeMs / 420 * (0.4 + p.get('frecuencia') * 2));
  return pointwise(f, (r, g, b, a, x, y) => {
   const e = Math.pow(edges[y * f.width + x], 1.3) * pulse * p.amount;
   return [r * 0.4 + e * 255, g * 0.4 + e * 60, b * 0.5 + e * 220,
    Math.max(a, e * 255)];
  });
 }),
 'FX-097': kernel(2, (f, p) => { // X-Ray Material
  return pointwise(f, (r, g, b, a) => {
   const lum = luminance(r, g, b);
   const x = (1 - lum) * 255;
   const m = p.amount;
   return [lerp(r, x * 0.75, m), lerp(g, x * 0.9, m), lerp(b, x * 1.1, m),
    lerp(a, 140 + p.get('opacidad', 0.6) * 115, m)];
  });
 }),
 'FX-098': kernel(3, (f, p) => { // Pearlescent Finish
  const blurred = boxBlur(f, 2);
  return pointwise(f, (r, g, b, a, x, y, u) => {
   const [br, bg, bb] = pixelAt(blurred, x, y);
   const [pr, pg, pb] = hslToRgb(0.85 + u * 0.25 + luminance(r, g, b) * 0.2, 0.45, 0.82);
   const m = 0.42 * p.get('intensidad', 0.7) * p.amount;
   return [lerp(lerp(r, br, 0.4), pr, m), lerp(lerp(g, bg, 0.4), pg, m),
    lerp(lerp(b, bb, 0.4), pb, m), a];
  });
 }),
 'FX-099': kernel(2, (f, p, c) => { // Holographic Diffraction
  return pointwise(f, (r, g, b, a, x, y) => {
   const grating = Math.sin((x + y * 0.6) / (2 + p.get('rejilla', 0.4) * 8)
    * Math.PI * 2 + c.timeMs / 3000);
   const [hr, hg, hb] = hslToRgb(0.5 + grating * 0.35, 0.85, 0.62);
   const m = (0.18 + Math.abs(grating) * 0.4) * p.get('intensidad', 0.7) * p.amount;
   return [lerp(r, hr, m), lerp(g, hg, m), lerp(b, hb, m), a];
  });
 }),
 'FX-100': kernel(3, (f, p) => { // Soft Contact Shadows
  const shadowSrc = pointwise(f, (r, g, b, a) => [0, 0, 0, a]);
  const blurred = boxBlur(shadowSrc, Math.max(1, Math.round(1 + p.get('radio') * 7)));
  const offset = Math.round(1 + p.get('distancia') * 8);
  const out = createFrame(f.width, f.height);
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const sa = pixelAt(blurred, x - offset, y - offset)[3]
    * p.get('opacidad', 0.6) * p.amount;
   setPixel(out, x, y, [0, 0, 0, sa]);
  }
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const [r, g, b, a] = pixelAt(f, x, y);
   if (a > 0) paintPixel(out, x, y, [r, g, b], a / 255);
  }
  return out;
 }),

 // ---- 6. Tipografía (frame subset; text itself stays declared) ----
 'FX-102': kernel(3, (f, p) => { // ASCII Video Shader: 3x5 bitmap glyphs
  const glyphs: Record<string, string[]> = {
   ' ': ['000', '000', '000', '000', '000'], '.': ['000', '000', '000', '000', '010'],
   ':': ['000', '010', '000', '010', '000'], '+': ['000', '010', '111', '010', '000'],
   '*': ['101', '010', '101', '000', '000'], '#': ['101', '111', '101', '111', '101'],
   '@': ['111', '101', '111', '100', '111'],
  };
  const ramp = ' .:+*#@';
  const cellW = Math.max(3, Math.round(3 + (1 - p.get('rejilla', 0.5)) * 5));
  const cellH = Math.round(cellW * 1.6);
  const out = createFrame(f.width, f.height, [10, 12, 10, 255]);
  for (let cy = 0; cy < f.height; cy += cellH) for (let cx = 0; cx < f.width; cx += cellW) {
   const [r, g, b] = pixelAt(f, cx + cellW / 2, cy + cellH / 2);
   const lum = Math.pow(luminance(r, g, b), 1.4 - p.get('contraste', 0.5) * 0.7);
   const glyph = glyphs[ramp[Math.min(ramp.length - 1, Math.floor(lum * ramp.length))]];
   for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) {
    if (glyph[gy][gx] === '1') {
     paintPixel(out, cx + Math.floor(gx / 3 * cellW),
      cy + Math.floor(gy / 5 * cellH), [140, 255, 170], 0.9 * p.amount);
    }
   }
  }
  return out;
 }),
 'FX-104': kernel(3, (f, p, c) => { // Typographic Fluid: mask melts/flows
  return warp(f, (x, y) => [
   x + (fbm(c.seed, x / 12, y / 12 + c.progress * 2) - 0.5)
    * 16 * p.get('fuerza', 0.6) * p.amount,
   y - c.progress * p.get('viscosidad', 0.5) * 10
    * valueNoise(c.seed, x / 4, 0)]);
 }),
 'FX-110': kernel(2, (f, p, c) => { // Text Mask Video: frame alpha/luma masks secondary
  const sec = secondaryOr(c, f);
  return pointwise(f, (r, g, b, a, x, y) => {
   const mask = clamp01((a / 255) * 0.6 + luminance(r, g, b) * 0.7) * p.amount;
   const [sr, sg, sb] = pixelAt(sec, x, y);
   return [sr, sg, sb, mask * 255];
  });
 }),
 'FX-114': kernel(3, (f, p, c) => { // Outline Trace: progressive edge drawing
  const edges = edgeMap(f);
  return pointwise(f, (r, g, b, a, x, y, u) => {
   const e = edges[y * f.width + x];
   const drawn = smoothstep(u - 0.05, u + 0.05, c.progress * 1.1) ;
   const line = smoothstep(0.25, 0.6, e) * drawn * p.amount;
   return [lerp(r * 0.25, 240, line), lerp(g * 0.25, 240, line),
    lerp(b * 0.3, 255, line), Math.max(a, line * 255)];
  });
 }),
 'FX-115': kernel(2, (f, p, c) => { // Split Glyph: slices displaced
  const cuts = Math.max(2, Math.round(2 + p.get('cortes', 0.3) * 8));
  return warp(f, (x, y, u) => {
   const band = Math.floor(u * cuts);
   const dir = band % 2 === 0 ? 1 : -1;
   return [x, y - dir * p.get('distancia') * 14 * Math.sin(c.progress * Math.PI) * p.amount];
  });
 }),
 'FX-116': kernel(2, (f, p, c) => { // Text Stretch Field
  return warp(f, (x, y, u, v) => {
   const field = Math.sin(u * Math.PI * 2 + c.timeMs / 1400)
    * p.get('intensidad', 0.6) * p.amount;
   return [x + field * 10 * v, y + Math.cos(v * Math.PI * 2) * field * 4];
  });
 }),
 'FX-118': kernel(2, (f, p) => { // Layered Type Shadow
  const layers = Math.max(1, Math.round(1 + p.get('capas', 0.3) * 7));
  const sep = 1 + p.get('separación') * 5;
  const out = createFrame(f.width, f.height);
  for (let layer = layers; layer >= 0; layer--) {
   const shade = layer === 0 ? 1 : 0.25 + 0.5 * (1 - layer / layers);
   for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    const [r, g, b, a] = pixelAt(f, x, y);
    if (a > 8) {
     paintPixel(out, Math.round(x + layer * sep), Math.round(y + layer * sep),
      [r * shade, g * shade, b * (shade + 0.15)], (a / 255) * (layer === 0 ? 1 : 0.8));
    }
   }
  }
  return out;
 }),
 'FX-120': kernel(3, (f, p, c) => { // Ink Bleed Type
  const blurred = boxBlur(f, Math.max(1, Math.round(1 + p.get('difusión', 0.5) * 5)));
  return pointwise(f, (r, g, b, a, x, y) => {
   const [br, bg, bb, ba] = pixelAt(blurred, x, y);
   const bleed = smoothstep(0.75, 0.25, luminance(br, bg, bb))
    * (0.4 + valueNoise(c.seed, x / 3, y / 3) * 0.6) * p.amount;
   return [lerp(245, 24, bleed), lerp(242, 22, bleed), lerp(235, 30, bleed),
    Math.max(a, bleed * 255, ba * 0.4)];
  });
 }),

 // ---- 7. Interacción (recorded event/audio tracks from host) ----
 'FX-121': kernel(2, (f, p, c) => { // Magnetic Cursor
  const point = eventPoint(c);
  const cx = point.x * f.width, cy = point.y * f.height;
  const radius = (0.12 + p.get('radio') * 0.55) * Math.min(f.width, f.height);
  const force = p.get('fuerza', 0.6) * 0.55 * p.amount;
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const pull = force * Math.exp(-(dx * dx + dy * dy) / (radius * radius));
   return [x + dx * pull, y + dy * pull];
  });
 }),
 'FX-122': kernel(2, (f, p, c) => { // Elastic Interface: spring overshoot scale
  const t = c.progress;
  const spring = 1 + Math.sin(t * Math.PI * 3) * Math.exp(-t * 3)
   * 0.12 * p.amount / (0.4 + p.get('masa', 0.5));
  const cx = f.width / 2, cy = f.height / 2;
  return warp(f, (x, y) => [cx + (x - cx) / spring, cy + (y - cy) / spring]);
 }),
 'FX-123': kernel(3, (f, p) => { // Gooey Navigation: blur + alpha threshold
  const blurred = boxBlur(f, Math.max(1, Math.round(1 + p.get('radio') * 6)));
  const threshold = 90 + p.get('umbral') * 120;
  return pointwise(blurred, (r, g, b, a) => {
   const alpha = smoothstep(threshold - 25, threshold + 25, a) * 255;
   return [r, g, b, lerp(a, alpha, p.amount)];
  });
 }),
 'FX-124': kernel(3, (f, p, c) => { // Glass Morphing: frosted panel refraction
  const blurred = boxBlur(f, Math.max(1, Math.round(1 + p.get('blur', 0.5) * 6)));
  const morph = 0.5 + 0.5 * Math.sin(c.timeMs / 2600);
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const panel = smoothstep(0.42, 0.3, Math.hypot(u - 0.5, (v - 0.5) * 1.3))
    * p.amount;
   const [br, bg, bb] = pixelAt(blurred,
    x + (u - 0.5) * p.get('refracción', 0.5) * 14 * morph, y);
   const sheen = Math.exp(-Math.pow(u - v * 0.6 - 0.2, 2) / 0.01) * 46;
   return [lerp(r, br + sheen + 22, panel), lerp(g, bg + sheen + 24, panel),
    lerp(b, bb + sheen + 30, panel), a];
  });
 }),
 'FX-125': kernel(3, (f, p, c) => { // Cursor Motion Trail
  const out = cloneFrame(f);
  const events = c.events.filter(e => e.tMs <= c.timeMs);
  events.forEach((e, i) => {
   const age = events.length - i;
   const alpha = Math.max(0, 1 - age / Math.max(1, events.length))
    * 0.75 * p.amount;
   drawDisc(out, e.x * f.width, e.y * f.height,
    1 + p.get('ancho', 0.4) * 5, [140, 200, 255], alpha);
  });
  return out;
 }),
 'FX-126': kernel(2, (f, p, c) => { // Spotlight Reveal
  const point = c.events.length ? eventPoint(c) : { x: 0.5, y: 0.5, pressure: 0.5 };
  const radius = 0.12 + p.get('radio') * 0.55;
  const soft = 0.03 + p.get('suavidad') * 0.3;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const d = Math.hypot(u - point.x, (v - point.y) * f.height / f.width);
   const light = smoothstep(radius + soft, radius - soft, d);
   const shade = lerp(0.16, 1, light * p.amount + (1 - p.amount));
   return [r * shade, g * shade, b * shade, a];
  });
 }),
 'FX-127': kernel(2, (f, p, c) => { // Holographic Cards: tilt + sheen + layers
  const tilt = Math.sin(c.timeMs / 1800) * p.get('inclinación', 0.5) * 0.5 * p.amount;
  const tilted = warp(f, (x, y, u, v) => [
   f.width / 2 + (x - f.width / 2) * (1 - Math.abs(tilt) * 0.35),
   y + (u - 0.5) * tilt * f.height * 0.35]);
  return pointwise(tilted, (r, g, b, a, x, y, u, v) => {
   const [hr, hg, hb] = hslToRgb(u * 0.7 + v * 0.3 + c.timeMs / 9000, 0.8, 0.65);
   const sheen = Math.exp(-Math.pow(u + v - 1 - tilt, 2) / 0.02);
   const m = (0.16 + sheen * 0.5) * p.get('brillo', 0.7) * p.amount;
   return [lerp(r, hr, m), lerp(g, hg, m), lerp(b, hb, m), a];
  });
 }),
 'FX-129': kernel(2, (f, p, c) => { // Drag Inertia: shift by recorded velocity
  const events = c.events.filter(e => e.tMs <= c.timeMs);
  let vx = 0, vy = 0;
  if (events.length >= 2) {
   const last = events[events.length - 1], prev = events[events.length - 2];
   const dt = Math.max(16, last.tMs - prev.tMs);
   vx = (last.x - prev.x) / dt * 1000; vy = (last.y - prev.y) / dt * 1000;
  }
  const glide = Math.exp(-c.progress * (1 + p.get('fricción', 0.5) * 4));
  const shiftX = clamp01(Math.abs(vx)) * Math.sign(vx) * f.width * 0.24 * glide * p.amount;
  const shiftY = clamp01(Math.abs(vy)) * Math.sign(vy) * f.height * 0.24 * glide * p.amount;
  return warp(f, (x, y) => [x - shiftX, y - shiftY]);
 }),
 'FX-130': kernel(2, (f, p, c) => { // Gesture Ripple
  const point = eventPoint(c);
  const cx = point.x * f.width, cy = point.y * f.height;
  const ringR = c.progress * Math.max(f.width, f.height) * (0.25 + p.get('radio') * 0.7);
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const d = Math.hypot(dx, dy) || 1;
   const push = Math.exp(-Math.pow(d - ringR, 2) / 50)
    * p.get('intensidad', 0.7) * 9 * p.amount;
   return [x - dx / d * push, y - dy / d * push];
  });
 }),
 'FX-131': kernel(2, (f, p, c) => { // Audio Reactive Panel
  const level = audioLevel(c) * p.get('ganancia', 0.7);
  const scale = 1 + level * 0.14 * p.amount;
  const cx = f.width / 2, cy = f.height / 2;
  const scaled = warp(f, (x, y) => [cx + (x - cx) / scale, cy + (y - cy) / scale]);
  return pointwise(scaled, (r, g, b, a, x, y, u) => {
   const bar = u < level ? 34 : 0;
   return [r + bar, g + bar * 0.7, b + level * 60 * p.amount, a];
  });
 }),
 'FX-132': kernel(3, (f, p, c) => { // Focus Depth Shift
  const blurred = boxBlur(f, Math.max(1, Math.round(1 + p.get('blur', 0.5) * 6)));
  const scale = 1 + c.progress * p.get('distancia') * 0.22 * p.amount;
  const cx = f.width / 2, cy = f.height / 2;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const center = smoothstep(0.55, 0.15, Math.hypot(u - 0.5, v - 0.5));
   const [br, bg, bb] = pixelAt(blurred, x, y);
   const [sr, sg, sb] = pixelAt(f, cx + (x - cx) / scale, cy + (y - cy) / scale);
   const m = center * c.progress;
   return [lerp(br, sr, m), lerp(bg, sg, m), lerp(bb, sb, m), a];
  });
 }),
 'FX-133': kernel(3, (f, p, c) => { // Proximity Bloom
  const point = eventPoint(c);
  const cx = point.x * f.width, cy = point.y * f.height;
  const radius = (0.12 + p.get('radio') * 0.6) * Math.min(f.width, f.height);
  return pointwise(f, (r, g, b, a, x, y) => {
   const d = Math.hypot(x - cx, y - cy);
   const glow = Math.exp(-(d * d) / (radius * radius))
    * p.get('emisión', 0.8) * p.amount;
   return [r + glow * 130, g + glow * 110, b + glow * 70, a];
  });
 }),
 'FX-134': kernel(3, (f, p, c) => { // Pressure Paint: stroke along recorded path
  const out = cloneFrame(f);
  const events = c.events.filter(e => e.tMs <= c.timeMs);
  for (let i = 1; i < events.length; i++) {
   const e = events[i], prev = events[i - 1];
   const width = (1 + (e.pressure ?? 0.5) * p.get('ancho', 0.5) * 9) * p.amount;
   drawLine(out, prev.x * f.width, prev.y * f.height, e.x * f.width,
    e.y * f.height, [30, 30, 90], 0.85, width);
  }
  return out;
 }),
 'FX-135': kernel(2, (f, p, c) => { // Magnetic Snap: pull toward grid anchors
  const point = eventPoint(c);
  const grid = 4;
  const anchorX = Math.round(point.x * grid) / grid;
  const anchorY = Math.round(point.y * grid) / grid;
  const pull = p.get('radio', 0.5) * 0.6 * p.amount * Math.sin(c.progress * Math.PI);
  const shiftX = (anchorX - point.x) * f.width * pull;
  const shiftY = (anchorY - point.y) * f.height * pull;
  return warp(f, (x, y) => [x - shiftX, y - shiftY]);
 }),
 'FX-136': kernel(2, (f, p, c) => { // Elastic Overscroll
  const over = Math.sin(c.progress * Math.PI) * p.get('elasticidad', 0.6)
   * f.height * 0.16 * p.amount;
  return warp(f, (x, y, u, v) => [
   x, y + over * Math.pow(1 - v, 2) - over * 0.4]);
 }),
 'FX-137': kernel(3, (f, p, c) => { // Interactive Scratch: reveal along path
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.35, Math.max(a, 255)]);
  const events = c.events.filter(e => e.tMs <= c.timeMs);
  const brush = 2 + p.get('pincel', 0.5) * 9;
  for (let i = 1; i < events.length; i++) {
   const e = events[i], prev = events[i - 1];
   const steps = 16;
   for (let s = 0; s <= steps; s++) {
    const x = lerp(prev.x, e.x, s / steps) * f.width;
    const y = lerp(prev.y, e.y, s / steps) * f.height;
    for (let dy = -brush; dy <= brush; dy++) for (let dx = -brush; dx <= brush; dx++) {
     if (Math.hypot(dx, dy) <= brush) {
      const [r, g, b, a] = pixelAt(f, Math.round(x + dx), Math.round(y + dy));
      setPixel(out, Math.round(x + dx), Math.round(y + dy), [r, g, b, Math.max(a, 255)]);
     }
    }
   }
  }
  return out;
 }),
 'FX-138': kernel(2, (f, p, c) => { // Hover Peel: corner lift (2D)
  const point = c.events.length ? eventPoint(c) : { x: 1, y: 0, pressure: 0.5 };
  const lift = (0.15 + p.get('radio') * 0.5) * Math.min(f.width, f.height)
   * c.progress * p.amount;
  return pointwise(f, (r, g, b, a, x, y) => {
   const cornerDist = Math.hypot(x - point.x * f.width, y - point.y * f.height);
   if (cornerDist > lift) return [r, g, b, a];
   const t = 1 - cornerDist / Math.max(1, lift);
   const shade = 0.55 + t * 0.7;
   const [mr, mg, mb] = pixelAt(f, x + t * lift * 0.5, y - t * lift * 0.5);
   return [mr * shade + t * 60, mg * shade + t * 60, mb * shade + t * 66, a];
  });
 }),
 'FX-139': kernel(2, (f, p, c) => { // Gaze Highlight
  const point = eventPoint(c);
  const radius = 0.1 + p.get('radio') * 0.45;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const d = Math.hypot(u - point.x, (v - point.y) * f.height / f.width);
   const glow = Math.exp(-(d * d) / (radius * radius))
    * p.get('intensidad', 0.8) * c.progress * p.amount;
   const shade = 1 - glow * 0.25;
   return [r * shade + glow * 90, g * shade + glow * 80, b * shade + glow * 40, a];
  });
 }),
 'FX-140': kernel(3, (f, p, c) => { // Gesture Particle Brush
  const out = cloneFrame(f);
  const rng = seededRng(c.seed);
  const events = c.events.filter(e => e.tMs <= c.timeMs);
  for (const e of events) {
   const count = Math.round(2 + p.get('tasa', 0.5) * 8);
   for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2, dist = rng() * 9;
    drawDisc(out, e.x * f.width + Math.cos(angle) * dist,
     e.y * f.height + Math.sin(angle) * dist, 0.9 + rng() * 1.6,
     hslToRgb(rng(), 0.85, 0.65), 0.8 * p.amount);
   }
  }
  return out;
 }),
};
