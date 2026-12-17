import {
 createFrame, cloneFrame, pointwise, warp, boxBlur, edgeMap, pixelAt,
 sampleBilinear, paintPixel, drawDisc, drawLine, setPixel, luminance,
 clamp01, lerp, smoothstep, fbm, valueNoise, hslToRgb, seededRng,
 type MotionFrame,
} from './filter-frame.js';
import {
 kernel, secondaryOr, type MotionFilterKernelEntry,
} from './filter-kernel-core.js';

/** Families 1-4 kernels: pure RGBA frame operations, seeded, no DOM. */
export const filterKernelsA: Record<string, MotionFilterKernelEntry> = {
 // ---- 1. 3D y perspectiva (frame-honest subset) ----
 'FX-011': kernel(2, (f, p) => { // Depth Extrusion: silhouette extruded diagonally
  const depth = Math.round((2 + p.get('espesor') * 14) * p.amount);
  const out = createFrame(f.width, f.height);
  for (let d = depth; d >= 0; d--) {
   const shade = 1 - (d / (depth + 1)) * 0.55;
   for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    const [r, g, b, a] = pixelAt(f, x, y);
    if (a > 8) setPixel(out, x + d, y + Math.round(d * 0.6),
     [r * shade, g * shade, b * shade, a]);
   }
  }
  return out;
 }),
 'FX-012': kernel(3, (f, p, c) => { // Voxel Assembly: shaded cubes assembling
  const cell = Math.max(2, Math.round(3 + (1 - p.get('resolución')) * 9));
  const out = createFrame(f.width, f.height);
  const rng = seededRng(c.seed);
  for (let cy = 0; cy < f.height; cy += cell) for (let cx = 0; cx < f.width; cx += cell) {
   const [r, g, b, a] = pixelAt(f, cx + cell / 2, cy + cell / 2);
   const scatter = (1 - c.progress) * p.amount * 18;
   const ox = Math.round((rng() - 0.5) * scatter), oy = Math.round((rng() - 0.5) * scatter);
   for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    const top = y === 0, left = x === 0;
    const shade = top ? 1.18 : left ? 0.82 : 1;
    setPixel(out, cx + x + ox, cy + y + oy,
     [r * shade, g * shade, b * shade, a]);
   }
  }
  return out;
 }),
 'FX-013': kernel(2, (f, p) => { // Slice Stack: parallel slices with gaps/shadow
  const slices = Math.max(2, Math.round(3 + p.get('número', 0.2) * 13));
  const gap = 1 + p.get('espaciado') * 4 * p.amount;
  return pointwise(f, (r, g, b, a, x, y) => {
   const band = (y / f.height) * slices;
   const frac = band - Math.floor(band);
   const shadow = frac < gap / (f.height / slices) ? 0.35 : 1;
   const shift = Math.floor(band) % 2 === 0 ? 0 : p.amount * 2;
   const [sr, sg, sb] = pixelAt(f, x - shift, y);
   return [sr * shadow, sg * shadow, sb * shadow, a];
  });
 }),
 'FX-014': kernel(2, (f, p, c) => { // 3D Card Flip: squash + shading, back = secondary
  const angle = c.progress * Math.PI * (0.5 + p.get('ángulo'));
  const cos = Math.cos(angle);
  const back = secondaryOr(c, f);
  const src = cos >= 0 ? f : back;
  const scale = Math.max(0.04, Math.abs(cos));
  const shade = 0.55 + 0.45 * Math.abs(cos);
  return warp(src, (x, y) => [
   f.width / 2 + (x - f.width / 2) / scale * (cos >= 0 ? 1 : -1), y,
  ]) && pointwise(warp(src, (x, y) => [
   f.width / 2 + (x - f.width / 2) / scale * (cos >= 0 ? 1 : -1), y]),
  (r, g, b, a, x) => Math.abs(x - f.width / 2) > f.width / 2 * scale
   ? [0, 0, 0, 0] : [r * shade, g * shade, b * shade, a]);
 }),
 'FX-016': kernel(2, (f, p) => { // Perspective Warp: projective-ish keystone
  const k = (0.25 + p.get('intensidad') * 0.95) * p.amount;
  const horizon = p.get('horizonte');
  return warp(f, (x, y, u, v) => {
   const t = (v - horizon) * k;
   return [f.width / 2 + (x - f.width / 2) * (1 + t), y + t * f.height * 0.25];
  });
 }),
 'FX-019': kernel(2, (f, p, c) => { // Kaleidoscopic Space
  const sectors = Math.max(2, Math.round(2 + p.get('sectores') * 14));
  const rot = p.get('giro') * Math.PI + c.timeMs / 4000 * p.amount;
  const cx = f.width / 2, cy = f.height / 2;
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const r = Math.hypot(dx, dy);
   let a = Math.atan2(dy, dx) + rot;
   const seg = (Math.PI * 2) / sectors;
   a = Math.abs(((a % seg) + seg) % seg - seg / 2);
   return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
 }),

 // ---- 2. Partículas y energía ----
 'FX-021': kernel(3, (f, p, c) => { // Living Particle Portrait: luminance points
  const out = createFrame(f.width, f.height, [8, 8, 14, 255]);
  const step = Math.max(1, Math.round(4 - p.get('densidad') * 3));
  const jitter = (1 - p.get('atracción')) * 3 * p.amount;
  const rng = seededRng(c.seed);
  for (let y = 0; y < f.height; y += step) for (let x = 0; x < f.width; x += step) {
   const [r, g, b, a] = pixelAt(f, x, y);
   const lum = luminance(r, g, b) * (a / 255);
   if (rng() < lum) {
    paintPixel(out, Math.round(x + (rng() - 0.5) * jitter),
     Math.round(y + (rng() - 0.5) * jitter), [r, g, b], 0.35 + lum * 0.65);
   }
  }
  return out;
 }),
 'FX-022': kernel(3, (f, p, c) => { // Dither Explosion
  const out = createFrame(f.width, f.height);
  const force = p.get('fuerza') * 26 * p.amount * c.progress;
  const threshold = p.get('umbral');
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const [r, g, b, a] = pixelAt(f, x, y);
   const n = valueNoise(c.seed, x / 3, y / 3);
   if (n < threshold * c.progress) {
    const dx = (x - f.width / 2) / f.width, dy = (y - f.height / 2) / f.height;
    paintPixel(out, Math.round(x + dx * force * n * 4),
     Math.round(y + dy * force * n * 4), [r, g, b], a / 255);
   } else setPixel(out, x, y, [r, g, b, a]);
  }
  return out;
 }),
 'FX-024': kernel(3, (f, p, c) => { // Sand Disintegration
  const out = createFrame(f.width, f.height);
  const wind = (p.get('viento') - 0.3) * 30 * p.amount;
  const grav = p.get('gravedad') * 16;
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const [r, g, b, a] = pixelAt(f, x, y);
   const n = valueNoise(c.seed, x / 2, y / 2);
   const dissolve = smoothstep(0, 1, c.progress * 1.4 - (x / f.width) * 0.4);
   if (n < dissolve) {
    paintPixel(out, Math.round(x + wind * dissolve * n),
     Math.round(y + grav * dissolve * n), [r, g, b], (a / 255) * (1 - dissolve * 0.5));
   } else setPixel(out, x, y, [r, g, b, a]);
  }
  return out;
 }),
 'FX-025': kernel(3, (f, p, c) => { // Living Neural Network overlay
  const out = pointwise(f, (r, g, b, a) => [r * 0.35, g * 0.35, b * 0.45, Math.max(a, 255)]);
  const nodes = Math.round(8 + p.get('nodos') * 40);
  const rng = seededRng(c.seed);
  const pts = Array.from({ length: nodes }, () => [rng() * f.width, rng() * f.height] as const);
  const speed = 0.5 + p.get('velocidad') * 3;
  for (let i = 0; i < nodes; i++) for (let j = i + 1; j < nodes; j++) {
   const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
   if (d < f.width * 0.32) {
    drawLine(out, pts[i][0], pts[i][1], pts[j][0], pts[j][1],
     [120, 180, 255], 0.16 * p.amount);
    const pulse = ((c.timeMs / 1000 * speed + i * 0.37) % 1);
    drawDisc(out, lerp(pts[i][0], pts[j][0], pulse),
     lerp(pts[i][1], pts[j][1], pulse), 1.6, [190, 230, 255], 0.8 * p.amount);
   }
  }
  for (const [x, y] of pts) drawDisc(out, x, y, 1.8, [220, 240, 255], 0.9);
  return out;
 }),
 'FX-026': kernel(3, (f, p, c) => { // Gravitational Particle Field
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.4, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const centers = Array.from({ length: 3 }, () => [rng() * f.width, rng() * f.height] as const);
  const mass = 200 + p.get('masa') * 2400;
  for (let i = 0; i < 90; i++) {
   let x = rng() * f.width, y = rng() * f.height, vx = (rng() - 0.5) * 2, vy = (rng() - 0.5) * 2;
   for (let s = 0; s < 26; s++) {
    for (const [cx, cy] of centers) {
     const dx = cx - x, dy = cy - y;
     const d2 = dx * dx + dy * dy + 40;
     vx += dx / Math.sqrt(d2) * mass / d2; vy += dy / Math.sqrt(d2) * mass / d2;
    }
    vx *= 0.96; vy *= 0.96; x += vx; y += vy;
    paintPixel(out, Math.round(x), Math.round(y), [170, 210, 255], 0.5 * p.amount);
   }
  }
  for (const [cx, cy] of centers) drawDisc(out, cx, cy, 2.4, [255, 240, 200], 0.95);
  return out;
 }),
 'FX-027': kernel(3, (f, p, c) => { // Dust Reveal
  const reveal = smoothstep(0, 1, c.progress);
  const base = pointwise(f, (r, g, b, a, x, y) => {
   const n = fbm(c.seed, x / 9, y / 9);
   const m = clamp01(reveal * 1.5 - n * 0.6) * p.amount + (1 - p.amount);
   return [r * m + 30 * (1 - m), g * m + 28 * (1 - m), b * m + 34 * (1 - m), Math.max(a, 255)];
  });
  const rng = seededRng(c.seed + 7);
  const count = Math.round(p.get('densidad') * 160 * (1 - reveal * 0.7));
  for (let i = 0; i < count; i++) {
   paintPixel(base, Math.floor(rng() * f.width), Math.floor(rng() * f.height),
    [235, 225, 200], 0.25 + rng() * 0.5);
  }
  return base;
 }),
 'FX-028': kernel(3, (f, p, c) => { // Ember Trail
  const out = cloneFrame(f);
  const rng = seededRng(c.seed);
  const count = Math.round(30 + p.amount * 90);
  for (let i = 0; i < count; i++) {
   const life = rng();
   const x = rng() * f.width + (p.get('viento') - 0.5) * 24 * life;
   const y = f.height - ((life + c.timeMs / 6000) % 1) * f.height;
   const heat = 1 - life;
   drawDisc(out, x, y, 0.8 + heat * 1.6,
    [255, 90 + heat * 150, 30 + heat * 60], (0.25 + heat * 0.65) * p.amount);
  }
  return out;
 }),
 'FX-029': kernel(3, (f, p, c) => { // Electric Arc
  const out = cloneFrame(f);
  const branches = Math.round(1 + p.get('ramas') * 5);
  const rng = seededRng(c.seed + Math.floor(c.timeMs / 90));
  const arc = (x0: number, y0: number, x1: number, y1: number, depth: number) => {
   const steps = 14;
   let px = x0, py = y0;
   for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const jitter = (rng() - 0.5) * f.height * 0.16 * p.get('jitter', 0.6) * Math.sin(t * Math.PI);
    const x = lerp(x0, x1, t), y = lerp(y0, y1, t) + jitter;
    drawLine(out, px, py, x, y, [170, 220, 255], 0.85 * p.amount, depth === 0 ? 1.6 : 1);
    if (depth < 2 && rng() < 0.16) {
     arc(x, y, x + (rng() - 0.5) * f.width * 0.4, y + (rng() - 0.5) * f.height * 0.5, depth + 1);
    }
    px = x; py = y;
   }
  };
  for (let i = 0; i < branches; i++) {
   arc(0, rng() * f.height, f.width - 1, rng() * f.height, 0);
  }
  return out;
 }),
 'FX-030': kernel(2, (f, p, c) => { // Energy Vortex: swirl warp + glow
  const cx = f.width / 2, cy = f.height / 2;
  const torsion = p.get('torsión') * 5 * p.amount;
  const radius = 0.25 + p.get('radio') * 0.75;
  const swirled = warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const r = Math.hypot(dx, dy) / (Math.max(f.width, f.height) / 2);
   const a = torsion * Math.exp(-(r * r) / (radius * radius))
    + c.timeMs / 2500 * p.amount;
   const cos = Math.cos(a), sin = Math.sin(a);
   return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  });
  return pointwise(swirled, (r, g, b, a, x, y) => {
   const d = Math.hypot(x - cx, y - cy) / (Math.max(f.width, f.height) / 2);
   const glow = Math.exp(-d * d * 6) * 90 * p.amount;
   return [r + glow, g + glow * 0.8, b + glow * 1.2, a];
  });
 }),
 'FX-031': kernel(3, (f, p, c) => { // Firefly Swarm
  const out = pointwise(f, (r, g, b, a) => [r * 0.55, g * 0.6, b * 0.7, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const count = Math.round(6 + p.get('cantidad') * 54);
  for (let i = 0; i < count; i++) {
   const bx = rng() * f.width, by = rng() * f.height, phase = rng() * Math.PI * 2;
   const blink = Math.max(0, Math.sin(c.timeMs / 700 * (0.5 + p.get('frecuencia') * 2) + phase));
   const x = bx + Math.sin(c.timeMs / 1600 + phase) * 4;
   const y = by + Math.cos(c.timeMs / 1300 + phase) * 3;
   drawDisc(out, x, y, 1 + blink * 2.2, [255, 240, 160],
    blink * blink * (0.3 + p.get('brillo') * 0.7) * p.amount);
  }
  return out;
 }),
 'FX-032': kernel(3, (f, p, c) => { // Starfield Warp
  const out = pointwise(f, (r, g, b, a) => [r * 0.25, g * 0.25, b * 0.35, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const cx = f.width / 2, cy = f.height / 2;
  const count = Math.round(40 + p.get('densidad') * 160);
  const speed = 0.3 + p.get('velocidad') * 2;
  for (let i = 0; i < count; i++) {
   const angle = rng() * Math.PI * 2;
   const dist = ((rng() + c.timeMs / 4000 * speed) % 1);
   const r0 = dist * Math.max(f.width, f.height) * 0.7;
   const len = 2 + dist * p.get('longitud') * 26 * p.amount;
   drawLine(out, cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0,
    cx + Math.cos(angle) * (r0 + len), cy + Math.sin(angle) * (r0 + len),
    [230, 240, 255], 0.25 + dist * 0.7);
  }
  return out;
 }),
 'FX-033': kernel(3, (f, p, c) => { // Confetti Physics (seeded ballistic pieces)
  const out = cloneFrame(f);
  const rng = seededRng(c.seed);
  const t = (c.timeMs % 3000) / 1000;
  const gravity = 30 + p.get('gravedad') * 90;
  for (let i = 0; i < 70; i++) {
   const x0 = rng() * f.width, vx = (rng() - 0.5) * 26, vy = -(18 + rng() * 30);
   const x = x0 + vx * t, y = f.height * 0.15 + vy * t + 0.5 * gravity * t * t;
   const [r, g, b] = hslToRgb(rng(), 0.85, 0.6);
   const w = 2 + rng() * 3, flip = Math.abs(Math.sin(t * 6 + i));
   for (let dy = 0; dy < w * flip + 1; dy++) for (let dx = 0; dx < w; dx++) {
    paintPixel(out, Math.round(x + dx), Math.round(y + dy), [r, g, b], 0.9 * p.amount);
   }
  }
  return out;
 }),
 'FX-034': kernel(3, (f, p, c) => { // Ash Dissolve
  const out = createFrame(f.width, f.height);
  const threshold = p.get('umbral');
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const [r, g, b, a] = pixelAt(f, x, y);
   const n = fbm(c.seed, x / 7, y / 7);
   const burn = c.progress * 1.3 - n;
   if (burn > threshold) {
    const ash = clamp01((burn - threshold) * 3);
    paintPixel(out, Math.round(x + (p.get('viento') - 0.5) * 18 * ash),
     Math.round(y - ash * 10), [90, 85, 80], (a / 255) * (1 - ash * 0.75));
   } else if (burn > threshold - 0.12) {
    setPixel(out, x, y, [255, 110, 30, a]); // glowing burn edge
   } else setPixel(out, x, y, [r, g, b, a]);
  }
  return out;
 }),
 'FX-035': kernel(3, (f, p, c) => { // Snow Accumulation
  const out = cloneFrame(f);
  const rng = seededRng(c.seed);
  const rate = p.get('tasa');
  const count = Math.round(40 + rate * 160);
  for (let i = 0; i < count; i++) {
   const x = rng() * f.width + Math.sin(c.timeMs / 900 + i) * 3;
   const y = ((rng() + c.timeMs / 7000 * (0.4 + p.get('gravedad'))) % 1) * f.height;
   drawDisc(out, x, y, 0.8 + rng() * 1.4, [250, 252, 255], 0.75 * p.amount);
  }
  const depth = Math.round(c.progress * rate * f.height * 0.22 * p.amount);
  for (let y = 0; y < depth; y++) for (let x = 0; x < f.width; x++) {
   const edge = valueNoise(c.seed, x / 6, 0) * 3;
   if (y > edge) paintPixel(out, x, y, [248, 250, 255], 0.92);
  }
  return out;
 }),
 'FX-036': kernel(3, (f, p, c) => { // Particle Ribbon
  const out = pointwise(f, (r, g, b, a) => [r * 0.4, g * 0.4, b * 0.5, Math.max(a, 255)]);
  const width = 2 + p.get('ancho') * 10;
  for (let s = 0; s <= 90; s++) {
   const t = s / 90;
   const x = t * f.width;
   const y = f.height / 2 + Math.sin(t * Math.PI * 3 + c.timeMs / 900)
    * f.height * 0.26 * p.amount;
   for (let k = -2; k <= 2; k++) {
    drawDisc(out, x, y + k * width / 3, 1.6,
     hslToRgb(0.55 + t * 0.3, 0.8, 0.65), 0.35 * p.amount);
   }
  }
  return out;
 }),
 'FX-037': kernel(2, (f, p, c) => { // Shockwave Ring
  const cx = f.width / 2, cy = f.height / 2;
  const ringR = c.progress * Math.max(f.width, f.height) * (0.3 + p.get('radio'));
  const force = p.get('fuerza') * 14 * p.amount;
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const d = Math.hypot(dx, dy) || 1;
   const push = Math.exp(-Math.pow(d - ringR, 2) / 60) * force;
   return [x - dx / d * push, y - dy / d * push];
  });
 }),
 'FX-038': kernel(3, (f, p) => { // Comet Tail: bright areas trail directionally
  const out = cloneFrame(f);
  const length = Math.round(4 + p.get('longitud') * 22 * p.amount);
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   const [r, g, b, a] = pixelAt(f, x, y);
   const lum = luminance(r, g, b);
   if (lum > 0.55) {
    for (let k = 1; k <= length; k++) {
     paintPixel(out, x - k, y + Math.round(k * 0.35), [r, g, b],
      (1 - k / length) * 0.32 * p.get('brillo', 0.7) * (a / 255));
    }
   }
  }
  return out;
 }),
 'FX-039': kernel(3, (f, p, c) => { // Orbital Dust
  const out = pointwise(f, (r, g, b, a) => [r * 0.35, g * 0.35, b * 0.45, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const cx = f.width / 2, cy = f.height / 2;
  const ecc = p.get('excentricidad') * 0.7;
  const count = Math.round(40 + p.get('densidad') * 160);
  for (let i = 0; i < count; i++) {
   const orbit = 0.12 + rng() * 0.85;
   const angle = rng() * Math.PI * 2
    + c.timeMs / 3000 * (0.3 + p.get('velocidad')) / orbit;
   const x = cx + Math.cos(angle) * orbit * f.width / 2;
   const y = cy + Math.sin(angle) * orbit * f.height / 2 * (1 - ecc);
   paintPixel(out, Math.round(x), Math.round(y), [235, 220, 190], 0.35 + rng() * 0.55);
  }
  return out;
 }),
 'FX-040': kernel(3, (f, p, c) => { // Magnetic Filaments
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.4, Math.max(a, 255)]);
  const poles = Math.max(2, Math.round(2 + p.get('polos', 0.1) * 4));
  const rng = seededRng(c.seed);
  const polePts = Array.from({ length: poles },
   (_, i) => [f.width * (0.2 + 0.6 * (i / Math.max(1, poles - 1))), f.height / 2] as const);
  const lines = Math.round(14 + p.get('densidad') * 40);
  for (let i = 0; i < lines; i++) {
   let x = rng() * f.width, y = rng() * f.height;
   for (let s = 0; s < 40; s++) {
    let fx = 0, fy = 0;
    polePts.forEach(([px, py], idx) => {
     const dx = x - px, dy = y - py;
     const d2 = dx * dx + dy * dy + 30;
     const sign = idx % 2 === 0 ? 1 : -1;
     fx += sign * dx / d2 * 220; fy += sign * dy / d2 * 220;
    });
    const m = Math.hypot(fx, fy) || 1;
    x += fx / m * 1.6; y += fy / m * 1.6;
    paintPixel(out, Math.round(x), Math.round(y), [150, 200, 255], 0.4 * p.amount);
   }
  }
  return out;
 }),

 // ---- 3. Fluidos y deformación ----
 'FX-041': kernel(5, (f, p, c) => { // Fluid Simulation: iterative advection+diffusion
  let cur = cloneFrame(f);
  const steps = 5;
  for (let s = 0; s < steps; s++) {
   cur = warp(cur, (x, y) => {
    const nx = fbm(c.seed, x / 14 + s * 0.4, y / 14) - 0.5;
    const ny = fbm(c.seed + 31, x / 14, y / 14 + s * 0.4) - 0.5;
    const force = (2 + p.get('fuerza') * 10) * p.amount / (1 + p.get('viscosidad') * 2);
    return [x + nx * force, y + ny * force];
   });
   cur = boxBlur(cur, 1);
  }
  return cur;
 }),
 'FX-042': kernel(3, (f, p, c) => { // Liquid Chrome
  const warped = warp(f, (x, y) => [
   x + (fbm(c.seed, x / 16, y / 16 + c.timeMs / 5000) - 0.5) * 12 * p.amount,
   y + (fbm(c.seed + 9, x / 16, y / 16) - 0.5) * 12 * p.amount]);
  return pointwise(warped, (r, g, b, a, x, y) => {
   const lum = luminance(r, g, b);
   const env = 0.5 + 0.5 * Math.sin((lum * 6 + y / f.height * 3) * Math.PI);
   const metal = lerp(lum, env, 0.75 * p.amount) * 255;
   return [metal * 0.92, metal * 0.97, metal * 1.08, a];
  });
 }),
 'FX-043': kernel(3, (f, p, c) => { // Venom Button: goo tentacles from center
  const out = cloneFrame(f);
  const cx = f.width / 2, cy = f.height / 2;
  const reach = (0.2 + p.get('radio') * 0.7) * Math.min(f.width, f.height)
   * (0.4 + c.progress * 0.6) * p.amount;
  const rng = seededRng(c.seed);
  for (let i = 0; i < 9; i++) {
   const angle = (i / 9) * Math.PI * 2 + rng() * 0.5;
   let x = cx, y = cy;
   for (let s = 0; s < 22; s++) {
    const t = s / 22;
    x = cx + Math.cos(angle + Math.sin(t * 5 + i) * 0.35) * reach * t;
    y = cy + Math.sin(angle + Math.sin(t * 5 + i) * 0.35) * reach * t;
    drawDisc(out, x, y, (1 - t) * 5 + 1.2, [18, 16, 24], 0.92);
   }
  }
  drawDisc(out, cx, cy, Math.min(f.width, f.height) * 0.16, [22, 20, 30], 0.95);
  return out;
 }),
 'FX-044': kernel(3, (f, p, c) => { // Metaball Morphing: scalar field threshold
  const rng = seededRng(c.seed);
  const balls = Array.from({ length: 6 }, (_, i) => ({
   x: (0.2 + rng() * 0.6) * f.width + Math.sin(c.timeMs / 1400 + i * 2) * f.width * 0.12,
   y: (0.2 + rng() * 0.6) * f.height + Math.cos(c.timeMs / 1700 + i) * f.height * 0.12,
   r: (0.1 + p.get('radio') * 0.22) * Math.min(f.width, f.height),
  }));
  const threshold = 0.6 + p.get('umbral') * 1.6;
  return pointwise(f, (r, g, b, a, x, y) => {
   let field = 0;
   for (const ball of balls) {
    const d2 = (x - ball.x) ** 2 + (y - ball.y) ** 2 + 1;
    field += ball.r * ball.r / d2;
   }
   const m = smoothstep(threshold * 0.85, threshold * 1.15, field) * p.amount;
   return [lerp(r, 90, m), lerp(g, 200, m), lerp(b, 255, m), Math.max(a, m * 255)];
  });
 }),
 'FX-045': kernel(2, (f, p) => { // Gravitational Lens
  const cx = f.width / 2, cy = f.height / 2;
  const radius = (0.15 + p.get('radio') * 0.6) * Math.min(f.width, f.height);
  const strength = p.get('fuerza') * radius * 0.9 * p.amount;
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const d = Math.hypot(dx, dy) || 1;
   const bend = strength * Math.exp(-(d * d) / (radius * radius)) / d;
   return [x + dx * bend * 0.12, y + dy * bend * 0.12];
  });
 }),
 'FX-046': kernel(2, (f, p, c) => { // Water Refraction
  const amp = p.get('amplitud') * 7 * p.amount;
  const wave = 4 + p.get('longitud', 0.4) * 22;
  return warp(f, (x, y) => [
   x + Math.sin(y / wave * Math.PI * 2 + c.timeMs / 600) * amp,
   y + Math.cos(x / wave * Math.PI * 2 + c.timeMs / 750) * amp * 0.7]);
 }),
 'FX-048': kernel(2, (f, p, c) => { // Organic Breathing
  const period = 1200 + p.get('periodo', 0.3) * 4000;
  const phase = c.reducedMotion ? 0 : Math.sin(c.timeMs / period * Math.PI * 2);
  const scale = 1 + phase * p.get('amplitud') * 0.09 * p.amount;
  const cx = f.width / 2, cy = f.height / 2;
  return warp(f, (x, y) => [cx + (x - cx) / scale, cy + (y - cy) / scale]);
 }),
 'FX-049': kernel(4, (f, p, c) => { // Ink in Water
  let cur = pointwise(f, (r, g, b, a) => {
   const lum = luminance(r, g, b);
   return [lerp(240, 30, lum), lerp(244, 40, lum), lerp(250, 90, lum), Math.max(a, 255)];
  });
  for (let s = 0; s < 4; s++) {
   cur = warp(cur, (x, y) => [
    x + (fbm(c.seed, x / 11, y / 11 + s * 0.5) - 0.5) * 14 * p.amount,
    y + (fbm(c.seed + 5, x / 11 + s * 0.5, y / 11) - 0.5) * 14 * p.amount
     + p.get('gravedad') * 2]);
   cur = boxBlur(cur, 1);
  }
  return cur;
 }),
 'FX-050': kernel(2, (f, p, c) => { // Oil Slick interference
  return pointwise(f, (r, g, b, a, x, y) => {
   const film = fbm(c.seed, x / 13 + c.timeMs / 9000, y / 13)
    * (1 + p.get('espesor') * 5);
   const [ir, ig, ib] = hslToRgb(film, 0.85, 0.55);
   const m = 0.55 * p.amount;
   return [lerp(r, ir, m), lerp(g, ig, m), lerp(b, ib, m), a];
  });
 }),
 'FX-051': kernel(2, (f, p, c) => { // Ripple Interference
  const sources = Math.max(1, Math.round(1 + p.get('fuentes', 0.2) * 5));
  const rng = seededRng(c.seed);
  const pts = Array.from({ length: sources }, () => [rng() * f.width, rng() * f.height] as const);
  const freq = 0.08 + p.get('frecuencia') * 0.5;
  return warp(f, (x, y) => {
   let dx = 0, dy = 0;
   for (const [sx, sy] of pts) {
    const d = Math.hypot(x - sx, y - sy) || 1;
    const wave = Math.sin(d * freq * Math.PI * 2 - c.timeMs / 280) * 3.2 * p.amount;
    dx += (x - sx) / d * wave; dy += (y - sy) / d * wave;
   }
   return [x + dx, y + dy];
  });
 }),
 'FX-052': kernel(2, (f, p, c) => { // Gelatin Wobble
  const decay = Math.exp(-c.progress * (1 + p.get('amortiguación') * 4));
  const amp = decay * p.amount * 6;
  return warp(f, (x, y, u, v) => [
   x + Math.sin(v * Math.PI * 3 + c.timeMs / 160) * amp * v,
   y + Math.cos(u * Math.PI * 2 + c.timeMs / 190) * amp * 0.5 * v]);
 }),
 'FX-053': kernel(2, (f, p, c) => { // Elastic Stretch
  const stretch = 1 + Math.sin(c.progress * Math.PI) * p.get('elongación') * 0.8 * p.amount;
  const cx = f.width / 2;
  return warp(f, (x, y) => [cx + (x - cx) / stretch,
   f.height / 2 + (y - f.height / 2) * (0.7 + 0.3 / stretch)]);
 }),
 'FX-054': kernel(3, (f, p, c) => { // Melting Surface: columns drip down
  return warp(f, (x, y) => {
   const drip = Math.pow(valueNoise(c.seed, x / 3, 0), 2)
    * p.get('goteo', 0.6) * f.height * 0.55 * c.progress * p.amount;
   return [x, y - drip * smoothstep(0.2, 1, y / f.height)];
  });
 }),
 'FX-055': kernel(4, (f, p, c) => { // Smoke Advection
  let cur = cloneFrame(f);
  for (let s = 0; s < 3; s++) {
   cur = warp(cur, (x, y) => [
    x + (fbm(c.seed, x / 10, y / 10 + s * 0.6) - 0.5) * 16 * p.amount,
    y - 2 - p.get('vorticidad', 0.5) * 3]);
   cur = boxBlur(cur, 1);
  }
  return pointwise(cur, (r, g, b, a, x, y) => {
   const smoke = fbm(c.seed + 3, x / 12, y / 12 - c.timeMs / 6000)
    * p.get('densidad') * 0.75 * p.amount;
   return [lerp(r, 120, smoke), lerp(g, 122, smoke), lerp(b, 130, smoke),
    Math.max(a, smoke * 255)];
  });
 }),
 'FX-056': kernel(3, (f, p, c) => { // Bubble Membrane
  const out = cloneFrame(f);
  const rng = seededRng(c.seed);
  for (let i = 0; i < 14; i++) {
   const cx = rng() * f.width, cy = rng() * f.height;
   const radius = (0.06 + rng() * 0.2) * Math.min(f.width, f.height);
   for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
     const d = Math.hypot(x - cx, y - cy) / radius;
     if (d <= 1) {
      const [ir, ig, ib] = hslToRgb(d * 0.8 + i * 0.13, 0.7, 0.72);
      paintPixel(out, x, y, [ir, ig, ib],
       (0.1 + Math.pow(d, 3) * 0.55) * p.get('iridiscencia', 0.7) * p.amount);
     }
    }
   }
  }
  return out;
 }),
 'FX-057': kernel(2, (f, p, c) => { // Heat Haze
  const amp = p.get('amplitud') * 5 * p.amount;
  const height = 0.3 + p.get('altura') * 0.7;
  return warp(f, (x, y, u, v) => {
   const zone = smoothstep(1, 1 - height, v);
   return [x + (valueNoise(c.seed, x / 7, y / 7 - c.timeMs / 320) - 0.5) * 2 * amp * zone, y];
  });
 }),
 'FX-058': kernel(2, (f, p, c) => { // Rubber Lens
  const cx = f.width / 2, cy = f.height / 2;
  const radius = (0.15 + p.get('radio') * 0.6) * Math.min(f.width, f.height);
  const bulge = Math.sin(c.progress * Math.PI) * p.get('fuerza') * 0.85 * p.amount;
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const d = Math.hypot(dx, dy);
   const scale = 1 - bulge * Math.exp(-(d * d) / (radius * radius));
   return [cx + dx * scale, cy + dy * scale];
  });
 }),
 'FX-059': kernel(3, (f, p, c) => { // Viscous Drip
  const out = cloneFrame(f);
  const rng = seededRng(c.seed);
  const count = Math.round(4 + p.get('tamaño') * 10);
  for (let i = 0; i < count; i++) {
   const x = rng() * f.width;
   const len = (0.2 + rng() * 0.6) * f.height * c.progress * p.amount;
   const [r, g, b] = pixelAt(f, x, 2);
   drawLine(out, x, 0, x, len, [r, g, b], 0.85, 2 + p.get('viscosidad') * 4);
   drawDisc(out, x, len, 2.5 + p.get('viscosidad') * 3, [r, g, b], 0.9);
  }
  return out;
 }),

 // ---- 4. Transiciones cinematográficas ----
 'FX-061': kernel(2, (f, p, c) => { // Inception Folding: bands fold to secondary
  const sec = secondaryOr(c, f);
  const bands = 4;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const band = Math.floor(v * bands);
   const local = smoothstep(band / bands, (band + 1) / bands, c.progress * 1.2);
   const shade = 1 - Math.sin(local * Math.PI) * 0.45;
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   const m = local * p.amount;
   return [lerp(r, sr, m) * shade, lerp(g, sg, m) * shade,
    lerp(b, sb, m) * shade, lerp(a, sa, m)];
  });
 }),
 'FX-062': kernel(1, (f, p, c) => { // Tenet Reverse Motion: history played backwards
  if (!c.history.length) return cloneFrame(f);
  const idx = Math.min(c.history.length - 1,
   Math.floor((1 - c.progress) * c.history.length));
  const frame = c.history[idx];
  return pointwise(f, (r, g, b, a, x, y) => {
   const [hr, hg, hb, ha] = pixelAt(frame, x, y);
   const m = p.amount;
   return [lerp(r, hr, m), lerp(g, hg, m), lerp(b, hb, m), lerp(a, ha, m)];
  });
 }),
 'FX-063': kernel(2, (f, p, c) => { // Cinematic Match Cut: scale-align crossfade
  const sec = secondaryOr(c, f);
  const scale = lerp(1.25, 1, c.progress);
  const zoomed = warp(sec, (x, y) => [
   f.width / 2 + (x - f.width / 2) / scale,
   f.height / 2 + (y - f.height / 2) / scale]);
  return pointwise(f, (r, g, b, a, x, y) => {
   const [sr, sg, sb, sa] = pixelAt(zoomed, x, y);
   const m = smoothstep(0.25, 0.75, c.progress) * p.amount;
   return [lerp(r, sr, m), lerp(g, sg, m), lerp(b, sb, m), lerp(a, sa, m)];
  });
 }),
 'FX-065': kernel(3, (f, p, c) => { // Shattered Reality: shards reveal secondary
  const sec = secondaryOr(c, f);
  const out = cloneFrame(sec);
  const shards = Math.round(8 + p.get('fragmentos') * 40);
  const rng = seededRng(c.seed);
  const cells = Array.from({ length: shards },
   () => [rng() * f.width, rng() * f.height, rng()] as const);
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   let best = 0, bestD = Infinity;
   cells.forEach(([cx, cy], i) => {
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < bestD) { bestD = d; best = i; }
   });
   const [cx, cy, delay] = cells[best];
   const t = clamp01(c.progress * 1.4 - delay * 0.4) * p.amount;
   const [r, g, b, a] = pixelAt(f,
    x - (cx - f.width / 2) * t * 0.35, y - (cy - f.height / 2) * t * 0.35 - t * 6);
   if (t < 0.98) {
    const i = (y * f.width + x) * 4;
    out.data[i] = lerp(r, out.data[i], t);
    out.data[i + 1] = lerp(g, out.data[i + 1], t);
    out.data[i + 2] = lerp(b, out.data[i + 2], t);
    out.data[i + 3] = Math.max(a * (1 - t), out.data[i + 3] * t);
   }
  }
  return out;
 }),
 'FX-067': kernel(3, (f, p, c) => { // Volumetric Fog Reveal
  const density = p.get('densidad') * (1 - c.progress) * p.amount;
  return pointwise(f, (r, g, b, a, x, y) => {
   const fog = clamp01(fbm(c.seed, x / 14, y / 14 - c.timeMs / 8000) * 1.6) * density;
   const light = 200 + p.get('luz') * 55;
   return [lerp(r, light, fog), lerp(g, light, fog), lerp(b, light + 8, fog),
    Math.max(a, fog * 255)];
  });
 }),
 'FX-068': kernel(2, (f, p, c) => { // Infinite Zoom into secondary
  const sec = secondaryOr(c, f);
  const zoom = Math.pow(1 + p.get('escala', 0.6) * 3, c.progress);
  const zoomed = warp(f, (x, y) => [
   f.width / 2 + (x - f.width / 2) / zoom,
   f.height / 2 + (y - f.height / 2) / zoom]);
  return pointwise(zoomed, (r, g, b, a, x, y, u, v) => {
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   const center = smoothstep(0.45, 0.1, Math.hypot(u - 0.5, v - 0.5));
   const m = center * smoothstep(0.3, 1, c.progress) * p.amount;
   return [lerp(r, sr, m), lerp(g, sg, m), lerp(b, sb, m), lerp(a, sa, m)];
  });
 }),
 'FX-069': kernel(2, (f, p, c) => { // Iris Wipe
  const sec = secondaryOr(c, f);
  const sides = Math.max(3, Math.round(3 + p.get('lados', 0.2) * 9));
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const dx = u - 0.5, dy = v - 0.5;
   const angle = Math.atan2(dy, dx);
   const poly = Math.cos(Math.PI / sides)
    / Math.cos(((angle % (Math.PI * 2 / sides)) + Math.PI * 2 / sides)
     % (Math.PI * 2 / sides) - Math.PI / sides);
   const d = Math.hypot(dx, dy) * poly;
   const m = smoothstep(c.progress * 0.75 + 0.02, c.progress * 0.75 - 0.02, d) * p.amount;
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   return [lerp(r, sr, m), lerp(g, sg, m), lerp(b, sb, m), lerp(a, sa, m)];
  });
 }),
 'FX-070': kernel(2, (f, p, c) => { // Light Leak Transition
  const sec = secondaryOr(c, f);
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   const m = smoothstep(0.2, 0.8, c.progress) * p.amount;
   const leak = Math.exp(-Math.pow(u - c.progress * 1.2 + 0.1, 2) / 0.03)
    * Math.sin(c.progress * Math.PI) * p.get('exposición', 0.7);
   return [lerp(r, sr, m) + leak * 255, lerp(g, sg, m) + leak * 150,
    lerp(b, sb, m) + leak * 60, lerp(a, sa, m)];
  });
 }),
 'FX-071': kernel(3, (f, p, c) => { // Whip Pan
  const sec = secondaryOr(c, f);
  const shift = (c.progress - 0.5) * f.width * 1.6 * p.amount;
  const src = c.progress < 0.5 ? f : sec;
  const moved = warp(src, (x, y) => [x + shift * (c.progress < 0.5 ? 1 : -1) * 0.5, y]);
  const blurR = Math.round(Math.sin(c.progress * Math.PI) * p.get('blur', 0.7) * 7);
  const blurred = boxBlur(moved, blurR);
  return pointwise(blurred, (r, g, b, a) => [r, g, b, a]);
 }),
 'FX-073': kernel(2, (f, p, c) => { // Luma Dissolve
  const sec = secondaryOr(c, f);
  const soft = 0.02 + p.get('suavidad') * 0.3;
  return pointwise(f, (r, g, b, a, x, y) => {
   const lum = luminance(r, g, b);
   const m = smoothstep(c.progress - soft, c.progress + soft, 1 - lum) * p.amount;
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   return [lerp(r, sr, m), lerp(g, sg, m), lerp(b, sb, m), lerp(a, sa, m)];
  });
 }),
 'FX-074': kernel(3, (f, p, c) => { // Directional Smear
  const sec = secondaryOr(c, f);
  const length = Math.round(2 + p.get('longitud') * 20 * Math.sin(c.progress * Math.PI));
  const out = createFrame(f.width, f.height);
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
   let sr = 0, sg = 0, sb = 0, sa = 0;
   for (let k = 0; k <= length; k++) {
    const src = k / (length + 1) < c.progress ? sec : f;
    const [r, g, b, a] = pixelAt(src, x - k, y);
    sr += r; sg += g; sb += b; sa += a;
   }
   const n = length + 1;
   setPixel(out, x, y, [sr / n, sg / n, sb / n, sa / n]);
  }
  return out;
 }),
 'FX-075': kernel(2, (f, p, c) => { // Page Curl (2D frame version)
  const sec = secondaryOr(c, f);
  const curlX = f.width * (1 - c.progress * 1.15);
  const radius = 6 + p.get('radio') * f.width * 0.3;
  return pointwise(f, (r, g, b, a, x, y) => {
   if (x < curlX - radius) return [r, g, b, a];
   if (x > curlX + radius * 0.4) {
    const [sr, sg, sb, sa] = pixelAt(sec, x, y);
    return [sr, sg, sb, sa];
   }
   const t = (x - (curlX - radius)) / (radius * 1.4);
   const shade = 0.45 + Math.sin(t * Math.PI) * 0.75;
   const [mr, mg, mb] = pixelAt(f, curlX - (x - curlX) * 0.6, y);
   return [mr * shade, mg * shade, mb * shade, a];
  });
 }),
 'FX-077': kernel(2, (f, p, c) => { // Shadow Wipe
  const sec = secondaryOr(c, f);
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const edge = c.progress * 1.3 - 0.15 + (v - 0.5) * 0.35;
   const m = smoothstep(edge - 0.03, edge + 0.03, u) * p.amount;
   const shadow = Math.exp(-Math.pow(u - edge, 2) / 0.002) * 0.55;
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   const shade = 1 - shadow * (1 - m);
   return [lerp(r, sr, m) * shade, lerp(g, sg, m) * shade,
    lerp(b, sb, m) * shade, lerp(a, sa, m)];
  });
 }),
 'FX-078': kernel(3, (f, p, c) => { // Morph Cut: warp crossfade
  const sec = secondaryOr(c, f);
  const warpedA = warp(f, (x, y) => [
   x + (fbm(c.seed, x / 18, y / 18) - 0.5) * 18 * c.progress * p.amount,
   y + (fbm(c.seed + 4, x / 18, y / 18) - 0.5) * 18 * c.progress * p.amount]);
  const warpedB = warp(sec, (x, y) => [
   x + (fbm(c.seed, x / 18, y / 18) - 0.5) * 18 * (1 - c.progress) * p.amount,
   y + (fbm(c.seed + 4, x / 18, y / 18) - 0.5) * 18 * (1 - c.progress) * p.amount]);
  return pointwise(warpedA, (r, g, b, a, x, y) => {
   const [sr, sg, sb, sa] = pixelAt(warpedB, x, y);
   const m = smoothstep(0.15, 0.85, c.progress) * p.amount;
   return [lerp(r, sr, m), lerp(g, sg, m), lerp(b, sb, m), lerp(a, sa, m)];
  });
 }),
 'FX-079': kernel(2, (f, p, c) => { // Split Screen Merge
  const sec = secondaryOr(c, f);
  const divisions = Math.max(2, Math.round(2 + p.get('divisiones', 0.2) * 6));
  return pointwise(f, (r, g, b, a, x, y, u) => {
   const band = Math.floor(u * divisions);
   const local = smoothstep(band / divisions, (band + 1) / divisions,
    c.progress * 1.25);
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   const m = local * p.amount;
   return [lerp(r, sr, m), lerp(g, sg, m), lerp(b, sb, m), lerp(a, sa, m)];
  });
 }),
 'FX-080': kernel(2, (f, p, c) => { // Temporal Echo
  const copies = Math.max(1, Math.round(1 + p.get('copias', 0.3) * 6));
  const out = cloneFrame(f);
  for (let k = 1; k <= copies; k++) {
   const frame = c.history[Math.min(c.history.length - 1, k - 1)];
   if (!frame) break;
   const alpha = (1 - k / (copies + 1)) * p.get('opacidad', 0.6) * p.amount;
   for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    const [r, g, b] = pixelAt(frame, x, y);
    paintPixel(out, x, y, [r, g, b], alpha * 0.55);
   }
  }
  return out;
 }),
};
export type { MotionFrame };
