export const OUTPUT_BUDGET_BYTES = 4 * 1024 * 1024;
/** Serialize an SDK result to JSON with finite numbers, typed-array support and a fixed byte budget. */
export function jsonOutput(value: unknown): unknown {
  // Preserve numeric geometry buffers as arrays at the JSON boundary.
  const json = JSON.stringify(value, (_key, v) => {
    if (typeof v === 'number' && !Number.isFinite(v)) throw Error('IAMOTION_NON_FINITE_OUTPUT');
    return ArrayBuffer.isView(v) && !(v instanceof DataView)
      ? Array.from(v as unknown as ArrayLike<number>)
      : v;
  });
  if (typeof json !== 'string' || new TextEncoder().encode(json).length > OUTPUT_BUDGET_BYTES) throw Error('IAMOTION_OUTPUT_BUDGET');
  return JSON.parse(json);
}
