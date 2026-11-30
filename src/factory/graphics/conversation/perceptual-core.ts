/** Pure ornamental viewport sampling. Never controls semantic visibility. */
export interface PerceptualField { top: number; bottom: number }
export interface PerceptualSample { position: number; construction: number; dissolution: number; intensity: number }
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number): number { const t = clamp(x); return t*t*(3-2*t); }
export function samplePerceptualField(anchor: number, viewportTop: number, viewportHeight: number, field: PerceptualField, stable = false): PerceptualSample {
  if (![anchor, viewportTop, viewportHeight, field.top, field.bottom].every(Number.isFinite) || viewportHeight <= 0 || field.top <= 0 || field.bottom <= 0 || field.top + field.bottom >= 1) throw new RangeError('INVALID_PERCEPTUAL_FIELD');
  const position = (anchor - viewportTop) / viewportHeight;
  if (!Number.isFinite(position)) throw new RangeError('INVALID_PERCEPTUAL_POSITION');
  const construction = stable ? 1 : smooth((1-position)/field.bottom);
  const dissolution = stable ? 1 : smooth(position/field.top);
  return { position, construction, dissolution, intensity: construction*dissolution };
}
