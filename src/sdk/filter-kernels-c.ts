import {
 createFrame, cloneFrame, pointwise, warp, boxBlur, edgeMap, pixelAt,
 paintPixel, drawDisc, drawLine, setPixel, luminance, clamp01, lerp,
 smoothstep, fbm, valueNoise, hslToRgb, seededRng, resizeFrame,
} from './filter-frame.js';
import {
 kernel, secondaryOr, type MotionFilterKernelEntry,
} from './filter-kernel-core.js';

/** Families 8-10 kernels: galleries/composition (single-source frame
 * versions), generative/physical (seeded simulation on the frame) and
 * digital aesthetics/postproduction. */
export const filterKernelsC: Record<string, MotionFilterKernelEntry> = {
 // ---- 8. Galerías y composición ----
 'FX-141': kernel(2, (f, p, c) => { // Infinite Image Wall: tiled source, panning
  const cells = Math.max(2, Math.round(2 + p.get('celdas', 0.3) * 6));
  const cellW = f.width / cells, cellH = f.height / cells;
  const pan = (c.timeMs / 9000) % 1 * cellW * p.amount;
  return warp(f, (x, y) => [
   ((x + pan) % cellW) / cellW * (f.width - 1),
   (y % cellH) / cellH * (f.height - 1)]);
 }),
 'FX-144': kernel(2, (f, p, c) => { // Image Accordion: focused slice expands
  const slices = 5;
  const focus = Math.floor(p.get('foco', 0.5) * slices) % slices;
  const expand = 1 + c.progress * 1.6 * p.amount;
  return warp(f, (x, y, u) => {
   const slice = Math.min(slices - 1, Math.floor(u * slices));
   const local = u * slices - slice;
   const widthScale = slice === focus ? expand : 1 / expand;
   return [((slice + 0.5 + (local - 0.5) / widthScale) / slices) * f.width, y];
  });
 }),
 'FX-145': kernel(1, (f, p, c) => { // Before/After Hero slider
  const sec = secondaryOr(c, f);
  const pos = p.get('posición', 0.5);
  return pointwise(f, (r, g, b, a, x, y, u) => {
   if (Math.abs(u - pos) < 0.006) return [255, 255, 255, 255];
   if (u < pos) return [r, g, b, a];
   const [sr, sg, sb, sa] = pixelAt(sec, x, y);
   return [sr, sg, sb, sa];
  });
 }),
 'FX-148': kernel(2, (f, p, c) => { // Polymorphic Grid: tiles reconfigure
  const cols = Math.max(2, Math.round(2 + p.get('columnas', 0.3) * 6));
  const rows = Math.max(2, Math.round(2 + p.get('filas', 0.3) * 6));
  const rng = seededRng(c.seed);
  const order = Array.from({ length: cols * rows }, (_, i) => i)
   .sort(() => rng() - 0.5);
  const cellW = f.width / cols, cellH = f.height / rows;
  return warp(f, (x, y) => {
   const cx = Math.min(cols - 1, Math.floor(x / cellW));
   const cy = Math.min(rows - 1, Math.floor(y / cellH));
   const target = order[cy * cols + cx];
   const tx = target % cols, ty = Math.floor(target / cols);
   const m = c.progress * p.amount;
   return [lerp(x, tx * cellW + (x - cx * cellW), m),
    lerp(y, ty * cellH + (y - cy * cellH), m)];
  });
 }),
 'FX-149': kernel(2, (f, p) => { // Coverflow: side slices tilted/scaled
  const slices = 7;
  const center = (slices - 1) / 2;
  return warp(f, (x, y, u, v) => {
   const slice = Math.min(slices - 1, Math.floor(u * slices));
   const dist = Math.abs(slice - center) / center;
   const scaleY = 1 - dist * 0.45 * p.amount;
   const local = u * slices - slice;
   return [x + (local - 0.5) * dist * p.get('ángulo', 0.5) * 8,
    f.height / 2 + (y - f.height / 2) / Math.max(0.3, scaleY)];
  });
 }),
 'FX-150': kernel(2, (f, p, c) => { // Stacked Deck: fanned rotated copies
  const out = createFrame(f.width, f.height, [16, 16, 22, 255]);
  const cards = 5;
  const small = resizeFrame(f, Math.max(4, Math.round(f.width * 0.62)),
   Math.max(4, Math.round(f.height * 0.62)));
  for (let card = cards - 1; card >= 0; card--) {
   const t = card / (cards - 1) - 0.5;
   const angle = t * (0.2 + p.get('giro', 0.5) * 0.7) * p.amount;
   const cx = f.width / 2 + t * f.width * 0.24;
   const cy = f.height / 2 + Math.abs(t) * f.height * 0.1;
   const cos = Math.cos(angle), sin = Math.sin(angle);
   for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    const dx = x - cx, dy = y - cy;
    const lx = dx * cos + dy * sin + small.width / 2;
    const ly = -dx * sin + dy * cos + small.height / 2;
    if (lx >= 0 && ly >= 0 && lx < small.width && ly < small.height) {
     const [r, g, b, a] = pixelAt(small, lx, ly);
     paintPixel(out, x, y, [r, g, b], (a / 255) * (1 - Math.abs(t) * 0.25));
    }
   }
  }
  void c;
  return out;
 }),
 'FX-151': kernel(2, (f, p, c) => { // Masonry Reflow: irregular columns shift
  const cols = 4;
  const cellW = f.width / cols;
  return warp(f, (x, y) => {
   const col = Math.min(cols - 1, Math.floor(x / cellW));
   const shift = Math.sin(c.progress * Math.PI + col * 1.7)
    * f.height * 0.14 * p.amount;
   return [x, y + shift];
  });
 }),
 'FX-152': kernel(2, (f, p, c) => { // Radial Menu Gallery: sectors open
  const sectors = Math.max(3, Math.round(3 + p.get('sectores', 0.3) * 9));
  const cx = f.width / 2, cy = f.height / 2;
  return warp(f, (x, y) => {
   const dx = x - cx, dy = y - cy;
   const r = Math.hypot(dx, dy);
   let angle = Math.atan2(dy, dx);
   const sector = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * sectors);
   const open = c.progress * p.amount * (sector % 2 === 0 ? 1 : 0.55);
   const nr = r * (0.55 + open * 0.45);
   angle += (sector - sectors / 2) * 0.02 * open;
   return [cx + Math.cos(angle) * nr / Math.max(0.2, open + 0.2) * 0.62,
    cy + Math.sin(angle) * nr / Math.max(0.2, open + 0.2) * 0.62];
  });
 }),
 'FX-153': kernel(2, (f, p, c) => { // Filmstrip Conveyor
  const frames = 4;
  const frameW = f.width / frames;
  const scroll = ((c.timeMs / 6000 * (0.4 + p.get('velocidad', 0.5))) % 1)
   * frameW * p.amount;
  const strip = warp(f, (x, y) => [
   (((x + scroll) % frameW) / frameW) * (f.width - 1),
   ((y % (f.height * 0.72)) / (f.height * 0.72)) * (f.height - 1)]);
  return pointwise(strip, (r, g, b, a, x, y, u, v) => {
   const sprocket = (v < 0.09 || v > 0.91)
    && Math.floor(u * 24) % 2 === 0;
   if (v < 0.12 || v > 0.88) {
    return sprocket ? [235, 235, 235, 255] : [12, 12, 12, 255];
   }
   return [r, g, b, a];
  });
 }),
 'FX-154': kernel(2, (f, p, c) => { // Panorama Strip: virtual camera pan/zoom
  const zoom = 1.4 + p.get('zoom', 0.5) * 1.6;
  const pan = Math.sin(c.timeMs / 7000) * f.width * 0.22 * p.amount;
  const cx = f.width / 2 + pan, cy = f.height / 2;
  return warp(f, (x, y) => [cx + (x - f.width / 2) / zoom,
   cy + (y - f.height / 2) / zoom]);
 }),
 'FX-155': kernel(2, (f, p, c) => { // Collage Shuffle
  const cols = 4, rows = 3;
  const cellW = f.width / cols, cellH = f.height / rows;
  const rng = seededRng(c.seed);
  const offsets = Array.from({ length: cols * rows },
   () => [(rng() - 0.5) * p.get('separación') * 14,
    (rng() - 0.5) * p.get('separación') * 14,
    (rng() - 0.5) * p.get('rotación', 0.4)] as const);
  return warp(f, (x, y) => {
   const cx = Math.min(cols - 1, Math.floor(x / cellW));
   const cy = Math.min(rows - 1, Math.floor(y / cellH));
   const [ox, oy, rot] = offsets[cy * cols + cx];
   const m = Math.sin(c.progress * Math.PI) * p.amount;
   const dx = x - (cx + 0.5) * cellW, dy = y - (cy + 0.5) * cellH;
   const cos = Math.cos(rot * m), sin = Math.sin(rot * m);
   return [(cx + 0.5) * cellW + dx * cos - dy * sin - ox * m,
    (cy + 0.5) * cellH + dx * sin + dy * cos - oy * m];
  });
 }),
 'FX-156': kernel(2, (f, p, c) => { // Contact Sheet Zoom
  const cols = 4, rows = 3;
  const cellW = f.width / cols, cellH = f.height / rows;
  const anchorX = (Math.floor(p.get('ancla', 0.5) * cols) % cols + 0.5) * cellW;
  const anchorY = (Math.floor(p.get('ancla', 0.5) * rows) % rows + 0.5) * cellH;
  if (c.progress < 0.02) {
   return warp(f, (x, y) => [
    (x % cellW) / cellW * (f.width - 1), (y % cellH) / cellH * (f.height - 1)]);
  }
  const zoom = lerp(1 / cols, 1, smoothstep(0, 1, c.progress));
  const cx = lerp(anchorX, f.width / 2, c.progress);
  const cy = lerp(anchorY, f.height / 2, c.progress);
  return warp(f, (x, y) => [cx + (x - f.width / 2) * zoom,
   cy + (y - f.height / 2) * zoom]);
 }),
 'FX-157': kernel(3, (f, p) => { // Image Mosaic Portrait: tiles of itself
  const cell = Math.max(3, Math.round(3 + (1 - p.get('resolución', 0.5)) * 9));
  const tiny = resizeFrame(f, cell, cell);
  const out = createFrame(f.width, f.height);
  for (let cy = 0; cy < f.height; cy += cell) for (let cx = 0; cx < f.width; cx += cell) {
   const [tr, tg, tb] = pixelAt(f, cx + cell / 2, cy + cell / 2);
   const target = luminance(tr, tg, tb);
   for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    const [r, g, b, a] = pixelAt(tiny, x, y);
    const shade = 0.35 + target * 1.15;
    setPixel(out, cx + x, cy + y,
     [lerp(r * shade, tr, 0.35), lerp(g * shade, tg, 0.35),
      lerp(b * shade, tb, 0.35), a]);
   }
  }
  return pointwise(out, (r, g, b, a, x, y) => {
   const [sr, sg, sb] = pixelAt(f, x, y);
   const m = p.amount;
   return [lerp(sr, r, m), lerp(sg, g, m), lerp(sb, b, m), a];
  });
 }),
 'FX-160': kernel(3, (f, p, c) => { // Voronoi Gallery cells
  const sites = Math.max(4, Math.round(4 + p.get('sitios', 0.3) * 36));
  const rng = seededRng(c.seed);
  const pts = Array.from({ length: sites },
   () => [rng() * f.width, rng() * f.height] as const);
  return pointwise(f, (r, g, b, a, x, y) => {
   let best = 0, bestD = Infinity, secondD = Infinity;
   pts.forEach(([sx, sy], i) => {
    const d = (x - sx) ** 2 + (y - sy) ** 2;
    if (d < bestD) { secondD = bestD; bestD = d; best = i; }
    else if (d < secondD) secondD = d;
   });
   const [sx, sy] = pts[best];
   const [sr, sg, sb] = pixelAt(f,
    sx + (x - sx) * 0.35, sy + (y - sy) * 0.35);
   const border = smoothstep(2.2, 0.4, Math.sqrt(secondD) - Math.sqrt(bestD))
    * p.get('borde', 0.6);
   const m = p.amount;
   return [lerp(r, sr, m) * (1 - border * 0.7),
    lerp(g, sg, m) * (1 - border * 0.7),
    lerp(b, sb, m) * (1 - border * 0.7), a];
  });
 }),

 // ---- 9. Generativos y físicos ----
 'FX-161': kernel(5, (f, p, c) => { // Reaction Diffusion (Gray-Scott, seeded)
  const w = f.width, h = f.height;
  let a = new Float32Array(w * h).fill(1);
  let b = new Float32Array(w * h);
  const rng = seededRng(c.seed);
  for (let i = 0; i < 14; i++) {
   const cx = Math.floor(rng() * w), cy = Math.floor(rng() * h);
   for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    const idx = ((cy + y + h) % h) * w + ((cx + x + w) % w);
    b[idx] = 0.9;
   }
  }
  const feed = 0.02 + p.get('feed', 0.5) * 0.045;
  const kill = 0.045 + p.get('kill', 0.5) * 0.03;
  const steps = Math.round(24 + c.progress * 60);
  for (let s = 0; s < steps; s++) {
   const na = new Float32Array(a), nb = new Float32Array(b);
   for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const lap = (arr: Float32Array) =>
     arr[y * w + ((x + 1) % w)] + arr[y * w + ((x - 1 + w) % w)]
     + arr[((y + 1) % h) * w + x] + arr[((y - 1 + h) % h) * w + x] - 4 * arr[i];
    const reaction = a[i] * b[i] * b[i];
    na[i] = a[i] + (0.16 * lap(a) - reaction + feed * (1 - a[i]));
    nb[i] = b[i] + (0.08 * lap(b) + reaction - (kill + feed) * b[i]);
   }
   a = na; b = nb;
  }
  return pointwise(f, (r, g, bl, alpha, x, y) => {
   const v = clamp01(b[y * w + x] * 1.8);
   const [cr, cg, cb] = hslToRgb(0.62 - v * 0.45, 0.8, 0.18 + v * 0.5);
   const m = p.amount;
   return [lerp(r, cr, m), lerp(g, cg, m), lerp(bl, cb, m), Math.max(alpha, 255)];
  });
 }),
 'FX-162': kernel(3, (f, p, c) => { // Flow Field trajectories
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.4, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const lines = Math.round(24 + p.get('densidad', 0.5) * 90);
  for (let i = 0; i < lines; i++) {
   let x = rng() * f.width, y = rng() * f.height;
   const [r, g, b] = hslToRgb(rng() * 0.35 + 0.5, 0.8, 0.65);
   for (let s = 0; s < 34; s++) {
    const angle = fbm(c.seed, x / (8 + p.get('escala') * 22),
     y / (8 + p.get('escala') * 22)) * Math.PI * 4;
    x += Math.cos(angle) * 1.8; y += Math.sin(angle) * 1.8;
    paintPixel(out, Math.round(x), Math.round(y), [r, g, b], 0.5 * p.amount);
   }
  }
  return out;
 }),
 'FX-163': kernel(4, (f, p, c) => { // Fractal Worlds (Julia set blend)
  const iterations = Math.round(12 + p.get('iteraciones', 0.4) * 60);
  const cxr = -0.7 + Math.sin(c.timeMs / 8000) * 0.12;
  const cyi = 0.27 + Math.cos(c.timeMs / 9000) * 0.1;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   let zr = (u - 0.5) * 3.2, zi = (v - 0.5) * 3.2;
   let iter = 0;
   while (zr * zr + zi * zi < 4 && iter < iterations) {
    const next = zr * zr - zi * zi + cxr;
    zi = 2 * zr * zi + cyi; zr = next; iter++;
   }
   const t = iter / iterations;
   const [fr, fg, fb] = hslToRgb(0.72 - t * 0.55, 0.85, t < 1 ? 0.12 + t * 0.55 : 0.04);
   const m = p.amount;
   return [lerp(r, fr, m), lerp(g, fg, m), lerp(b, fb, m), Math.max(a, 255)];
  });
 }),
 'FX-164': kernel(3, (f, p, c) => { // Strange Attractors (Clifford)
  const out = pointwise(f, (r, g, b, a) => [r * 0.22, g * 0.22, b * 0.3, Math.max(a, 255)]);
  let x = 0.1, y = 0.1;
  const ca = -1.4 + p.nth(0) * 0.5, cb = 1.6, cc = 1.0, cd = 0.7;
  const points = Math.round(1600 + p.amount * 3200);
  for (let i = 0; i < points; i++) {
   const nx = Math.sin(ca * y) + cc * Math.cos(ca * x);
   const ny = Math.sin(cb * x) + cd * Math.cos(cb * y);
   x = nx; y = ny;
   paintPixel(out, Math.round(f.width / 2 + x * f.width * 0.21),
    Math.round(f.height / 2 + y * f.height * 0.21),
    hslToRgb(0.55 + (i % 400) / 400 * 0.3, 0.85, 0.66), 0.5);
  }
  void c;
  return out;
 }),
 'FX-165': kernel(3, (f, p, c) => { // Swarm Intelligence (boids)
  const out = pointwise(f, (r, g, b, a) => [r * 0.35, g * 0.35, b * 0.45, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const boids = Array.from({ length: 42 }, () => ({
   x: rng() * f.width, y: rng() * f.height,
   vx: (rng() - 0.5) * 2, vy: (rng() - 0.5) * 2,
  }));
  const steps = Math.round(20 + c.progress * 50);
  for (let s = 0; s < steps; s++) {
   for (const boid of boids) {
    let cx = 0, cy = 0, sx = 0, sy = 0, ax = 0, ay = 0, n = 0;
    for (const other of boids) {
     if (other === boid) continue;
     const d = Math.hypot(other.x - boid.x, other.y - boid.y);
     if (d < 16) {
      cx += other.x; cy += other.y; ax += other.vx; ay += other.vy; n++;
      if (d < 5) { sx += boid.x - other.x; sy += boid.y - other.y; }
     }
    }
    if (n) {
     boid.vx += (cx / n - boid.x) * 0.004 * p.get('cohesión', 0.5)
      + (ax / n - boid.vx) * 0.05 * p.get('alineación', 0.5)
      + sx * 0.03 * p.get('separación', 0.5);
     boid.vy += (cy / n - boid.y) * 0.004 * p.get('cohesión', 0.5)
      + (ay / n - boid.vy) * 0.05 * p.get('alineación', 0.5)
      + sy * 0.03 * p.get('separación', 0.5);
    }
    const speed = Math.hypot(boid.vx, boid.vy) || 1;
    const capped = Math.min(2.2, Math.max(0.7, speed));
    boid.vx = boid.vx / speed * capped; boid.vy = boid.vy / speed * capped;
    boid.x = (boid.x + boid.vx + f.width) % f.width;
    boid.y = (boid.y + boid.vy + f.height) % f.height;
    if (s > steps - 8) {
     paintPixel(out, Math.round(boid.x), Math.round(boid.y),
      [200, 230, 255], 0.35 + (s - (steps - 8)) * 0.08);
    }
   }
  }
  return out;
 }),
 'FX-166': kernel(3, (f, p, c) => { // Living Voronoi
  const sites = Math.max(4, Math.round(4 + p.get('sitios', 0.3) * 30));
  const rng = seededRng(c.seed);
  const pts = Array.from({ length: sites }, (_, i) => [
   (0.1 + rng() * 0.8) * f.width + Math.sin(c.timeMs / 1600 + i * 2.1) * 6,
   (0.1 + rng() * 0.8) * f.height + Math.cos(c.timeMs / 1900 + i * 1.7) * 6,
  ] as const);
  return pointwise(f, (r, g, b, a, x, y) => {
   let best = 0, bestD = Infinity, secondD = Infinity;
   pts.forEach(([sx, sy], i) => {
    const d = (x - sx) ** 2 + (y - sy) ** 2;
    if (d < bestD) { secondD = bestD; bestD = d; best = i; }
    else if (d < secondD) secondD = d;
   });
   const [cr, cg, cb] = hslToRgb((best * 0.618) % 1, 0.55, 0.5);
   const border = smoothstep(2.4, 0.4, Math.sqrt(secondD) - Math.sqrt(bestD));
   const m = p.amount;
   return [lerp(r, cr, m * 0.75) * (1 - border * 0.65),
    lerp(g, cg, m * 0.75) * (1 - border * 0.65),
    lerp(b, cb, m * 0.75) * (1 - border * 0.65), Math.max(a, 255)];
  });
 }),
 'FX-167': kernel(3, (f, p, c) => { // L-System Growth (branching)
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.38, Math.max(a, 255)]);
  const iterations = Math.max(2, Math.round(2 + p.get('iteraciones', 0.3) * 5));
  const grow = (x: number, y: number, angle: number, len: number, depth: number) => {
   if (depth === 0 || len < 1.2) {
    drawDisc(out, x, y, 1.4, [150, 235, 170], 0.85);
    return;
   }
   const nx = x + Math.cos(angle) * len, ny = y + Math.sin(angle) * len;
   drawLine(out, x, y, nx, ny, [110, 190, 130], 0.8, Math.max(1, depth * 0.5));
   const spread = 0.32 + valueNoise(c.seed, depth, x) * 0.25;
   grow(nx, ny, angle - spread, len * 0.76, depth - 1);
   grow(nx, ny, angle + spread, len * 0.76, depth - 1);
  };
  grow(f.width / 2, f.height - 2, -Math.PI / 2,
   f.height * 0.3 * (0.4 + c.progress * 0.6) * p.amount + 2, iterations);
  return out;
 }),
 'FX-168': kernel(4, (f, p, c) => { // Differential Growth curve
  const out = pointwise(f, (r, g, b, a) => [r * 0.28, g * 0.28, b * 0.36, Math.max(a, 255)]);
  let pts = Array.from({ length: 26 }, (_, i) => {
   const angle = i / 26 * Math.PI * 2;
   return [f.width / 2 + Math.cos(angle) * f.width * 0.16,
    f.height / 2 + Math.sin(angle) * f.height * 0.16] as [number, number];
  });
  const steps = Math.round(16 + c.progress * 44);
  for (let s = 0; s < steps; s++) {
   const next: [number, number][] = [];
   for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const cur = pts[i];
    const nxt = pts[(i + 1) % pts.length];
    let fx = (prev[0] + nxt[0]) / 2 - cur[0];
    let fy = (prev[1] + nxt[1]) / 2 - cur[1];
    for (const other of pts) {
     const dx = cur[0] - other[0], dy = cur[1] - other[1];
     const d2 = dx * dx + dy * dy;
     if (d2 > 0.01 && d2 < 30) { fx += dx / d2 * 2.4; fy += dy / d2 * 2.4; }
    }
    const moved: [number, number] = [cur[0] + fx * 0.32, cur[1] + fy * 0.32];
    next.push(moved);
    if (Math.hypot(nxt[0] - cur[0], nxt[1] - cur[1]) > 5.5 && pts.length < 220) {
     next.push([(cur[0] + nxt[0]) / 2, (cur[1] + nxt[1]) / 2]);
    }
   }
   pts = next;
  }
  for (let i = 0; i < pts.length; i++) {
   const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
   drawLine(out, x0, y0, x1, y1, hslToRgb(0.85, 0.7, 0.68), 0.85, 1.4);
  }
  return out;
 }),
 'FX-169': kernel(4, (f, p, c) => { // Cellular Automata (Life-like)
  const w = f.width, h = f.height;
  let grid = new Uint8Array(w * h);
  const rng = seededRng(c.seed);
  for (let i = 0; i < grid.length; i++) {
   const [r, g, b] = [f.data[i * 4], f.data[i * 4 + 1], f.data[i * 4 + 2]];
   grid[i] = luminance(r, g, b) > 0.45 || rng() < 0.06 ? 1 : 0;
  }
  const steps = Math.round(2 + c.progress * 22 * p.amount);
  for (let s = 0; s < steps; s++) {
   const next = new Uint8Array(grid);
   for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let neighbors = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
     if (dx || dy) neighbors += grid[((y + dy + h) % h) * w + ((x + dx + w) % w)];
    }
    const alive = grid[y * w + x] === 1;
    next[y * w + x] = alive
     ? (neighbors === 2 || neighbors === 3 ? 1 : 0)
     : (neighbors === 3 ? 1 : 0);
   }
   grid = next;
  }
  return pointwise(f, (r, g, b, a, x, y) => {
   const alive = grid[y * w + x] === 1;
   const m = p.amount;
   return alive
    ? [lerp(r, 120, m), lerp(g, 255, m), lerp(b, 170, m), Math.max(a, 255)]
    : [r * (1 - m * 0.8), g * (1 - m * 0.8), b * (1 - m * 0.7), Math.max(a, 255)];
  });
 }),
 'FX-170': kernel(3, (f, p, c) => { // Curl Noise trails
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.4, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const scale = 7 + p.get('escala') * 20;
  const potential = (x: number, y: number) => fbm(c.seed, x / scale, y / scale);
  for (let i = 0; i < 110; i++) {
   let x = rng() * f.width, y = rng() * f.height;
   const [r, g, b] = hslToRgb(0.52 + rng() * 0.25, 0.85, 0.66);
   for (let s = 0; s < 30; s++) {
    const e = 1.2;
    const dx = (potential(x, y + e) - potential(x, y - e)) / (2 * e);
    const dy = -(potential(x + e, y) - potential(x - e, y)) / (2 * e);
    x += dx * 26 * p.get('fuerza', 0.6); y += dy * 26 * p.get('fuerza', 0.6);
    paintPixel(out, Math.round(x), Math.round(y), [r, g, b], 0.5 * p.amount);
   }
  }
  return out;
 }),
 'FX-171': kernel(3, (f, p, c) => { // Domain Warping
  const amp = (3 + p.get('amplitud') * 18) * p.amount;
  const octaves = Math.max(1, Math.round(1 + p.get('octavas', 0.4) * 5));
  return warp(f, (x, y) => [
   x + (fbm(c.seed, x / 15, y / 15, octaves) - 0.5) * 2 * amp,
   y + (fbm(c.seed + 17, x / 15, y / 15, octaves) - 0.5) * 2 * amp]);
 }),
 'FX-173': kernel(3, (f, p, c) => { // Signed Distance Morph
  const morph = 0.5 + 0.5 * Math.sin(c.timeMs / 2400);
  const smooth = 4 + p.get('suavidad', 0.5) * 16;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const dx = (u - 0.5) * f.width, dy = (v - 0.5) * f.height;
   const circle = Math.hypot(dx, dy) - Math.min(f.width, f.height) * 0.3;
   const box = Math.max(Math.abs(dx), Math.abs(dy))
    - Math.min(f.width, f.height) * 0.3;
   const sdf = lerp(circle, box, morph);
   const inside = smoothstep(smooth, -smooth, sdf) * p.amount;
   const rim = Math.exp(-Math.abs(sdf) / 3) * p.amount;
   return [lerp(r, 110, inside) + rim * 120, lerp(g, 190, inside) + rim * 90,
    lerp(b, 255, inside) + rim * 60, Math.max(a, inside * 255)];
  });
 }),
 'FX-174': kernel(3, (f, p, c) => { // Wave Function Pattern: constraint tiles
  const cell = Math.max(4, Math.round(4 + p.get('tamaño', 0.4) * 10));
  const cols = Math.ceil(f.width / cell), rows = Math.ceil(f.height / cell);
  const rng = seededRng(c.seed);
  const tiles: number[][] = [];
  for (let ty = 0; ty < rows; ty++) {
   tiles.push([]);
   for (let tx = 0; tx < cols; tx++) {
    const left = tx ? tiles[ty][tx - 1] : -1;
    const top = ty ? tiles[ty - 1][tx] : -1;
    const options = [0, 1, 2, 3].filter(t => t !== left && t !== top);
    tiles[ty].push(options[Math.floor(rng() * options.length)]);
   }
  }
  return pointwise(f, (r, g, b, a, x, y) => {
   const tx = Math.min(cols - 1, Math.floor(x / cell));
   const ty = Math.min(rows - 1, Math.floor(y / cell));
   const tile = tiles[ty][tx];
   const lx = (x % cell) / cell - 0.5, ly = (y % cell) / cell - 0.5;
   const shape = tile === 0 ? Math.hypot(lx, ly) < 0.32
    : tile === 1 ? Math.abs(lx + ly) < 0.18
    : tile === 2 ? Math.abs(Math.abs(lx) - Math.abs(ly)) < 0.14
    : Math.max(Math.abs(lx), Math.abs(ly)) < 0.34;
   const [cr, cg, cb] = hslToRgb(tile * 0.22 + 0.5, 0.7, shape ? 0.66 : 0.2);
   const m = p.amount;
   return [lerp(r, cr, m), lerp(g, cg, m), lerp(b, cb, m), Math.max(a, 255)];
  });
 }),
 'FX-175': kernel(3, (f, p, c) => { // Space Colonization branches
  const out = pointwise(f, (r, g, b, a) => [r * 0.3, g * 0.3, b * 0.38, Math.max(a, 255)]);
  const rng = seededRng(c.seed);
  const attractors = Array.from({ length: 90 },
   () => [rng() * f.width, rng() * f.height * 0.75] as [number, number]);
  let branches: [number, number][] = [[f.width / 2, f.height - 1]];
  const stepLen = 2.4;
  const iterations = Math.round(24 + c.progress * 70);
  for (let iter = 0; iter < iterations; iter++) {
   const growth = new Map<number, [number, number]>();
   for (const [ax, ay] of attractors) {
    let best = -1, bestD = Infinity;
    branches.forEach(([bx, by], i) => {
     const d = Math.hypot(ax - bx, ay - by);
     if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0 && bestD < 26 && bestD > 2) {
     const [bx, by] = branches[best];
     const cur = growth.get(best) ?? [0, 0];
     growth.set(best, [cur[0] + (ax - bx) / bestD, cur[1] + (ay - by) / bestD]);
    }
   }
   if (!growth.size) break;
   const added: [number, number][] = [];
   for (const [idx, [gx, gy]] of growth) {
    const m = Math.hypot(gx, gy) || 1;
    const [bx, by] = branches[idx];
    const next: [number, number] = [bx + gx / m * stepLen, by + gy / m * stepLen];
    drawLine(out, bx, by, next[0], next[1], [140, 215, 160], 0.85, 1.3);
    added.push(next);
   }
   branches = branches.concat(added);
  }
  return out;
 }),
 'FX-176': kernel(3, (f, p, c) => { // Recursive Tessellation
  const out = cloneFrame(f);
  const depth = Math.max(1, Math.round(1 + p.get('profundidad', 0.3) * 4));
  const subdivide = (x: number, y: number, w: number, h: number, d: number) => {
   const [r, g, b] = pixelAt(f, x + w / 2, y + h / 2);
   for (let yy = Math.floor(y); yy < y + h; yy++) {
    for (let xx = Math.floor(x); xx < x + w; xx++) {
     paintPixel(out, xx, yy, [r, g, b], 0.55 * p.amount);
    }
   }
   drawLine(out, x, y, x + w, y, [240, 240, 240], 0.5);
   drawLine(out, x, y, x, y + h, [240, 240, 240], 0.5);
   if (d === 0) return;
   const splitX = valueNoise(c.seed, x, y) > 0.5;
   if (splitX) {
    subdivide(x, y, w / 2, h, d - 1); subdivide(x + w / 2, y, w / 2, h, d - 1);
   } else {
    subdivide(x, y, w, h / 2, d - 1); subdivide(x, y + h / 2, w, h / 2, d - 1);
   }
  };
  subdivide(0, 0, f.width, f.height, depth);
  return out;
 }),
 'FX-177': kernel(3, (f, p, c) => { // Pendulum Harmonograph
  const out = pointwise(f, (r, g, b, a) => [r * 0.24, g * 0.24, b * 0.32, Math.max(a, 255)]);
  const f1 = 1 + p.nth(0) * 3, f2 = 1 + p.nth(0) * 3.02;
  let px = 0, py = 0;
  for (let i = 0; i <= 900; i++) {
   const t = i / 900 * Math.PI * 14;
   const decay = Math.exp(-t * 0.045 * (0.5 + p.get('caída', 0.5)));
   const x = f.width / 2 + Math.sin(t * f1 + p.get('fase', 0.3) * Math.PI)
    * decay * f.width * 0.42;
   const y = f.height / 2 + Math.sin(t * f2) * decay * f.height * 0.42;
   if (i) drawLine(out, px, py, x, y,
    hslToRgb(0.75 - decay * 0.25, 0.85, 0.68), 0.55 * p.amount);
   px = x; py = y;
  }
  void c;
  return out;
 }),

 // ---- 10. Estética digital y postproducción ----
 'FX-181': kernel(3, (f, p, c) => { // Datamoshing: history blocks dragged
  const past = c.history[0] ?? f;
  const block = Math.max(3, Math.round(3 + p.get('bloques', 0.4) * 11));
  return pointwise(f, (r, g, b, a, x, y) => {
   const bx = Math.floor(x / block), by = Math.floor(y / block);
   const n = valueNoise(c.seed, bx, by);
   if (n < p.get('persistencia', 0.6) * p.amount) {
    const drag = Math.round((n - 0.5) * block * 4 * c.progress);
    const [hr, hg, hb, ha] = pixelAt(past, x + drag, y);
    return [hr, hg, hb, ha];
   }
   return [r, g, b, a];
  });
 }),
 'FX-182': kernel(2, (f, p, c) => { // RGB Chromatic Split
  const dist = (1 + p.get('distancia') * 12) * p.amount
   * (0.7 + 0.3 * Math.sin(c.timeMs / 700));
  const angle = p.get('ángulo', 0.1) * Math.PI * 2;
  const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist;
  return pointwise(f, (r, g, b, a, x, y) => [
   pixelAt(f, x + dx, y + dy)[0], g, pixelAt(f, x - dx, y - dy)[2], a]);
 }),
 'FX-183': kernel(2, (f, p, c) => { // Cinematic Film Grain
  const frameSeed = c.seed + Math.floor(c.timeMs / 42);
  return pointwise(f, (r, g, b, a, x, y) => {
   const grain = (valueNoise(frameSeed, x / (1 + p.get('tamaño', 0.3) * 2),
    y / (1 + p.get('tamaño', 0.3) * 2)) - 0.5)
    * 2 * p.get('fuerza', 0.5) * 72 * p.amount;
   const lum = luminance(r, g, b);
   const weighted = grain * (1 - Math.abs(lum - 0.5));
   return [r + weighted, g + weighted, b + weighted, a];
  });
 }),
 'FX-184': kernel(3, (f, p) => { // Halftone Morphing
  const cell = Math.max(3, Math.round(3 + p.get('rejilla', 0.4) * 9));
  const angle = p.get('ángulo', 0.12) * Math.PI;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const out = createFrame(f.width, f.height, [242, 240, 235, 255]);
  for (let cy = -cell; cy < f.height + cell; cy += cell) {
   for (let cx = -cell; cx < f.width + cell; cx += cell) {
    const [r, g, b] = pixelAt(f, cx, cy);
    const radius = (1 - luminance(r, g, b)) * cell * 0.62 * p.amount;
    if (radius > 0.4) drawDisc(out, cx, cy, radius, [24, 24, 28], 0.95);
   }
  }
  void cos; void sin;
  return out;
 }),
 'FX-185': kernel(3, (f, p) => { // Pixel Sorting
  const out = cloneFrame(f);
  const threshold = p.get('umbral', 0.45);
  const maxLen = Math.round(6 + p.get('longitud', 0.5) * 40 * p.amount);
  for (let y = 0; y < f.height; y++) {
   let x = 0;
   while (x < f.width) {
    const [r, g, b] = pixelAt(f, x, y);
    if (luminance(r, g, b) < threshold) { x++; continue; }
    let end = x;
    while (end < f.width && end - x < maxLen
     && luminance(...pixelAt(f, end, y).slice(0, 3) as [number, number, number]) >= threshold) end++;
    const segment = Array.from({ length: end - x }, (_, i) => pixelAt(f, x + i, y))
     .sort((a2, b2) => luminance(a2[0], a2[1], a2[2]) - luminance(b2[0], b2[1], b2[2]));
    segment.forEach((px, i) => setPixel(out, x + i, y, px));
    x = end;
   }
  }
  return out;
 }),
 'FX-186': kernel(2, (f, p, c) => { // Holographic Scan
  const step = 2 + p.get('paso', 0.4) * 8;
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const scanY = (c.timeMs / 2600) % 1.2 - 0.1;
   const band = Math.exp(-Math.pow(v - scanY, 2) / 0.004);
   const lines = 0.55 + 0.45 * Math.sin(y / step * Math.PI * 2);
   const lum = luminance(r, g, b);
   const m = p.amount;
   return [lerp(r, lum * 90, m) + band * 60,
    lerp(g, lum * 230 * lines, m) + band * 140,
    lerp(b, lum * 255 * lines, m) + band * 160, Math.max(a, 200)];
  });
 }),
 'FX-188': kernel(3, (f, p, c) => { // Point Cloud Rendering (frame points)
  const out = createFrame(f.width, f.height, [10, 10, 16, 255]);
  const step = Math.max(1, Math.round(4 - p.get('densidad', 0.6) * 3));
  const rng = seededRng(c.seed);
  for (let y = 0; y < f.height; y += step) for (let x = 0; x < f.width; x += step) {
   const [r, g, b, a] = pixelAt(f, x, y);
   if (a > 10 && rng() < 0.92) {
    drawDisc(out, x + (rng() - 0.5) * 1.6, y + (rng() - 0.5) * 1.6,
     0.7 + p.get('tamaño', 0.4) * 1.8, [r, g, b], 0.9 * p.amount);
   }
  }
  return out;
 }),
 'FX-189': kernel(2, (f, p, c) => { // CRT Scanlines + curvature
  const curved = warp(f, (x, y, u, v) => {
   const dx = u - 0.5, dy = v - 0.5;
   const bend = 1 + (dx * dx + dy * dy) * p.get('curvatura', 0.5) * 0.55 * p.amount;
   return [f.width / 2 + (x - f.width / 2) * bend,
    f.height / 2 + (y - f.height / 2) * bend];
  });
  return pointwise(curved, (r, g, b, a, x, y) => {
   const scan = 0.72 + 0.28 * Math.sin(y * (1 + p.get('frecuencia', 0.5) * 2) * Math.PI);
   const grille = [1, 0.86, 0.94][x % 3];
   const vignette = 1 - Math.pow(Math.hypot(x / f.width - 0.5, y / f.height - 0.5), 2) * 0.7;
   return [r * scan * vignette * (x % 3 === 0 ? 1.08 : grille),
    g * scan * vignette * (x % 3 === 1 ? 1.08 : grille),
    b * scan * vignette * (x % 3 === 2 ? 1.08 : grille), a];
  });
  void c;
 }),
 'FX-190': kernel(2, (f, p, c) => { // VHS Tracking
  const bandY = ((c.timeMs / 4200) % 1.3 - 0.15) * f.height;
  const jittered = warp(f, (x, y) => {
   const band = Math.exp(-Math.pow(y - bandY, 2) / 90);
   const jitter = (valueNoise(c.seed + Math.floor(c.timeMs / 80), 0, y) - 0.5)
    * p.get('jitter', 0.5) * 14 * p.amount;
   return [x + jitter + band * 16 * p.amount, y];
  });
  return pointwise(jittered, (r, g, b, a, x, y) => {
   const noise = (valueNoise(c.seed + Math.floor(c.timeMs / 60), x, y) - 0.5)
    * p.get('ruido', 0.5) * 66 * p.amount;
   const band = Math.exp(-Math.pow(y - bandY, 2) / 90);
   return [r + noise + band * 70, g + noise + band * 70,
    b + noise * 1.3 + band * 80, a];
  });
 }),
 'FX-191': kernel(2, (f, p, c) => { // Digital Block Glitch
  const block = Math.max(3, Math.round(3 + p.get('bloques', 0.4) * 13));
  const sliceSeed = c.seed + Math.floor(c.timeMs / 130);
  return pointwise(f, (r, g, b, a, x, y) => {
   const by = Math.floor(y / block);
   const n = valueNoise(sliceSeed, by, 0);
   if (n > 1 - (0.25 + p.get('tasa', 0.4) * 0.65) * p.amount) {
    const shift = Math.round((n - 0.5) * f.width * 0.5);
    const [sr, sg, sb, sa] = pixelAt(f, x + shift, y);
    return [sr, g, sb, sa];
   }
   return [r, g, b, a];
  });
 }),
 'FX-192': kernel(1, (f, p) => { // Posterization
  const levels = Math.max(2, Math.round(2 + p.get('niveles', 0.25) * 14));
  const quantize = (v: number) =>
   Math.round(v / 255 * (levels - 1)) / (levels - 1) * 255;
  return pointwise(f, (r, g, b, a) => [
   lerp(r, quantize(r), p.amount), lerp(g, quantize(g), p.amount),
   lerp(b, quantize(b), p.amount), a]);
 }),
 'FX-193': kernel(2, (f, p, c) => { // Palette Quantization
  const palette: [number, number, number][] = [
   [24, 24, 38], [88, 44, 120], [196, 60, 92], [244, 140, 70],
   [250, 214, 120], [120, 200, 160], [70, 140, 210], [240, 244, 248]];
  return pointwise(f, (r, g, b, a, x, y) => {
   const dither = (valueNoise(c.seed, x, y) - 0.5) * p.get('dither', 0.4) * 42;
   let best = palette[0], bestD = Infinity;
   for (const color of palette) {
    const d = (r + dither - color[0]) ** 2 + (g + dither - color[1]) ** 2
     + (b + dither - color[2]) ** 2;
    if (d < bestD) { bestD = d; best = color; }
   }
   const m = p.amount;
   return [lerp(r, best[0], m), lerp(g, best[1], m), lerp(b, best[2], m), a];
  });
 }),
 'FX-194': kernel(1, (f, p) => { // Duotone Gradient
  const dark: [number, number, number] = [26, 18, 64];
  const light: [number, number, number] = [255, 196, 110];
  return pointwise(f, (r, g, b, a) => {
   const lum = Math.pow(luminance(r, g, b), 1.3 - p.get('contraste', 0.5) * 0.6);
   const m = p.amount;
   return [lerp(r, lerp(dark[0], light[0], lum), m),
    lerp(g, lerp(dark[1], light[1], lum), m),
    lerp(b, lerp(dark[2], light[2], lum), m), a];
  });
 }),
 'FX-195': kernel(1, (f, p) => { // Solarization
  const threshold = p.get('umbral', 0.5);
  return pointwise(f, (r, g, b, a) => {
   const solar = (v: number) => v / 255 > threshold ? 255 - v : v;
   const m = p.amount;
   return [lerp(r, solar(r), m), lerp(g, solar(g), m), lerp(b, solar(b), m), a];
  });
 }),
 'FX-196': kernel(3, (f, p, c) => { // Edge Ink Outline
  const edges = edgeMap(f);
  const blurred = boxBlur(f, 1);
  return pointwise(blurred, (r, g, b, a, x, y) => {
   const e = smoothstep(p.get('umbral', 0.35), 0.85, edges[y * f.width + x])
    * (0.75 + valueNoise(c.seed, x / 2, y / 2) * 0.45) * p.amount;
   return [lerp(r, 18, e), lerp(g, 16, e), lerp(b, 22, e),
    Math.max(a, e * 255)];
  });
 }),
 'FX-197': kernel(3, (f, p, c) => { // Motion Vector Trails from history
  const out = cloneFrame(f);
  const decay = p.get('caída', 0.5);
  c.history.forEach((frame, i) => {
   const alpha = Math.pow(1 - decay * 0.7, i + 1) * 0.6 * p.amount;
   for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    const [r, g, b] = pixelAt(frame, x, y);
    if (luminance(r, g, b) > 0.3) paintPixel(out, x, y, [r, g, b], alpha);
   }
  });
  return out;
 }),
 'FX-198': kernel(2, (f, p, c) => { // Slit Scan from history columns
  if (!c.history.length) return cloneFrame(f);
  return pointwise(f, (r, g, b, a, x, y, u) => {
   const idx = Math.min(c.history.length - 1,
    Math.floor(u * c.history.length));
   const [hr, hg, hb, ha] = pixelAt(c.history[idx], x, y);
   const m = p.amount;
   return [lerp(r, hr, m), lerp(g, hg, m), lerp(b, hb, m), lerp(a, ha, m)];
  });
 }),
 'FX-199': kernel(2, (f, p, c) => { // Film Burn
  return pointwise(f, (r, g, b, a, x, y, u, v) => {
   const burn = fbm(c.seed, x / 16, y / 16 - c.timeMs / 7000);
   const edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
   const m = smoothstep(0.55, 1.05, edge + burn * p.get('umbral', 0.5))
    * p.amount;
   return [lerp(r, 255, m), lerp(g, 140, m * 0.9), lerp(b, 40, m * 0.85), a];
  });
 }),
 'FX-200': kernel(1, (f, p) => { // Thermal Vision false color
  return pointwise(f, (r, g, b, a) => {
   const lum = clamp01(luminance(r, g, b) * (0.7 + p.get('rango', 0.5) * 0.8));
   const [tr, tg, tb] = hslToRgb(0.72 - lum * 0.72, 0.95, 0.12 + lum * 0.5);
   const m = p.amount;
   return [lerp(r, tr, m), lerp(g, tg, m), lerp(b, tb, m), a];
  });
 }),
};
