// Deterministic reference frames for Ola 4 filter checksums: gradient +
// bright disc + dark block + stripes on a transparent border, so alpha,
// edge, sorting and extrusion kernels all have something to bite on.
export function buildReferenceFrames() {
  const W = 32, H = 24;
  const make = (fn) => {
    const data = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const [r, g, b, a] = fn(x, y);
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
    }
    return { width: W, height: H, data };
  };
  const frame = make((x, y) => {
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return [0, 0, 0, 0];
    let r = x / W * 255, g = y / H * 255, b = (x + y) / (W + H) * 255;
    if (Math.hypot(x - 10, y - 8) < 5) { r = 245; g = 225; b = 180; }
    if (x > 20 && y > 14) { r = 28; g = 38; b = 92; }
    if (x % 6 === 0) { r = 255 - r; g = 255 - g; }
    return [r, g, b, 255];
  });
  const secondary = make((x, y) => [255 - x / W * 255, 90 + y / H * 120, 200 - y / H * 140, 255]);
  const history = [
    make((x, y) => [60 + x * 4, 180 - y * 5, 90, 255]),
    make((x, y) => [200 - x * 3, 70 + y * 6, 160, 255]),
    make((x, y) => [90, 120 + x * 3, 230 - y * 6, 255]),
  ];
  const ctx = {
    seed: 42, timeMs: 500, reducedMotion: false, secondary, history,
    events: [
      { tMs: 0, x: 0.2, y: 0.3, pressure: 0.4 },
      { tMs: 250, x: 0.5, y: 0.5, pressure: 0.8 },
      { tMs: 500, x: 0.7, y: 0.6, pressure: 0.6 },
    ],
    audio: [0.2, 0.6, 0.9, 0.4],
    maskFrame: frame,
  };
  return { frame, secondary, history, ctx };
}
