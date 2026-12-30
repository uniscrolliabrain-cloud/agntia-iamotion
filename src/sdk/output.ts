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

/** SHA-256 hex digest for UTF-8 text or raw bytes. */
export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Base64 encode raw bytes without Node globals. */
export function encodeBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += BASE64[a >> 2] + BASE64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? BASE64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? BASE64[c & 63] : '=';
  }
  return out;
}
