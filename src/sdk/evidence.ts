import { z } from 'zod';

/**
 * PREP hook for the taste/evaluation loop that arrives when capabilities are
 * consumed as verticals. Today this only records which candidate was produced
 * (deterministic id from capability + resource + revision + seed + spec
 * digest) and honest measured metrics. It is not a quality oracle: violations
 * stays empty until real evaluation exists, and seed does not alter
 * compilation yet.
 *
 * P3 contract: the parent CapabilityExecutionResult has output/outcome/
 * externalRef and NO independent evidence field, so evidence travels INSIDE
 * output. Every C8 executor returns output = { result, evidence }, where
 * result is the untouched engine output (array, CSS record, spec or object)
 * and evidence is this record. A uniform wrapper is used instead of
 * output.evidence on the result itself because several results are arrays
 * (samples, optical poses) or flat records (CSS variables, spatial spec)
 * that cannot carry an extra key without breaking their own contract or
 * losing it at the JSON boundary.
 */
export const MotionSeedSchema = z.union([
 z.string().min(1).max(128),
 z.number().int().min(0).max(0xffffffff),
]);
export type MotionSeed = z.infer<typeof MotionSeedSchema>;

export interface MotionEvidenceViolation {
 code: string;
 severity: string;
 message: string;
}

export interface MotionEvidence {
 schemaVersion: 1;
 seed: string | null;
 candidateId: string;
 /** Digest of the validated specification (+policy where the family has
  * one), or null when the operation has no specification (assets.read). */
 specDigest: string | null;
 metrics: Record<string, number>;
 violations: MotionEvidenceViolation[];
}

/** The real output shape of every C8 executor: engine result + evidence. */
export interface MotionEvidenceOutput<T = unknown> {
 result: T;
 evidence: MotionEvidence;
}

/** FNV-1a 64-bit: deterministic across runs and platforms, no clock/random.
 * Content addressing for traceability, not a cryptographic digest. */
function fnv1a64(text: string): string {
 let hash = 0xcbf29ce484222325n;
 const prime = 0x100000001b3n;
 const mask = 0xffffffffffffffffn;
 for (const byte of new TextEncoder().encode(text)) {
  hash ^= BigInt(byte);
  hash = (hash * prime) & mask;
 }
 return hash.toString(16).padStart(16, '0');
}

function canonical(value: unknown): unknown {
 if (Array.isArray(value)) return value.map(canonical);
 if (value instanceof Map) {
  return [...value.entries()]
   .sort(([a], [b]) => String(a).localeCompare(String(b)))
   .map(([k, v]) => [String(k), canonical(v)]);
 }
 if (value instanceof Set) return [...value].map(canonical).sort((a, b) =>
  JSON.stringify(a).localeCompare(JSON.stringify(b)));
 if (value !== null && typeof value === 'object') {
  return Object.fromEntries(
   Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => [k, canonical(v)]),
  );
 }
 return value;
}

/** Deterministic digest of a validated specification/policy value. */
export function motionSpecDigest(spec: unknown): string {
 return 'fnv1a64:' + fnv1a64(JSON.stringify(canonical(spec)) ?? 'null');
}

export function buildMotionEvidence(input: {
 capabilityId: string;
 resourceId: string;
 revision: string;
 seed?: MotionSeed;
 /** Engine result before wrapping; metrics measure this, not the wrapper. */
 output: unknown;
 /** Validated specification (+policy) the result was produced from. */
 spec?: unknown;
 /** Precomputed specDigest (motion.spec.propose digests the proposal as
  * submitted, valid or not); overrides digesting `spec`. */
 specDigest?: string | null;
 /** Real validation violations when the operation evaluates one
  * (motion.spec.propose); empty hook otherwise. */
 violations?: MotionEvidenceViolation[];
 /** Extra measured metrics merged over outputBytes. */
 metrics?: Record<string, number>;
}): MotionEvidence {
 const seed = input.seed === undefined ? null : String(input.seed);
 const specDigest = input.specDigest !== undefined ? input.specDigest
  : input.spec === undefined ? null : motionSpecDigest(input.spec);
 const json = JSON.stringify(input.output);
 return {
  schemaVersion: 1,
  seed,
  candidateId: 'cand_' + fnv1a64(
   [input.capabilityId, input.resourceId, input.revision, seed ?? '', specDigest ?? ''].join('\0'),
  ),
  specDigest,
  metrics: {
   outputBytes: json === undefined ? 0 : new TextEncoder().encode(json).length,
   ...input.metrics,
  },
  violations: input.violations ?? [],
 };
}

/** JSON-boundary output: numeric buffers become arrays, non-finite numbers
 * and results over 4 MiB fail closed instead of crossing to the parent. */
export function boundedMotionJsonOutput(value: unknown): unknown {
 const json = JSON.stringify(value, (_key, v) => {
  if (typeof v === 'number' && !Number.isFinite(v)) throw Error('IAMOTION_NON_FINITE_OUTPUT');
  return ArrayBuffer.isView(v) && !(v instanceof DataView)
   ? Array.from(v as unknown as ArrayLike<number>) : v;
 });
 if (typeof json !== 'string' || new TextEncoder().encode(json).length > 4 * 1024 * 1024) {
  throw Error('IAMOTION_OUTPUT_BUDGET');
 }
 return JSON.parse(json);
}

/** Wrap an engine result with its evidence as the executor output. */
export function withMotionEvidence<T>(result: T, evidence: MotionEvidence): MotionEvidenceOutput<T> {
 return { result, evidence };
}
