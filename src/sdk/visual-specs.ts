import { z } from 'zod';
import {
 AestheticSceneSchema, AestheticPolicySchema,
} from '../factory/graphics/aesthetic-runtime.js';
import { CinematicSequenceSchema } from '../factory/graphics/cinematic-sequence.js';
import {
 SpatialChoreographySchema, LivingGradientSchema,
} from '../factory/graphics/spatial-choreography.js';
import { OpticalLayerSchema, OpticalPolicy } from '../factory/materials/optical-layer.js';
import { CompositionProjectSchema } from '../factory/graphics/composition.js';
import { BehaviorSpecSchema } from '../factory/behaviors/spec.js';

/**
 * Typed, versioned specification/policy schemas at the host boundary
 * (Ola 1, H2). These do not invent new shapes: each schema is the one the
 * underlying engine already parses, re-exported under a family name so a
 * host can type MotionVisualResource per capability instead of unknown.
 * The executor parses specification+policy with these before calling the
 * engine; engines keep re-validating (defense in depth, unchanged codes).
 *
 * Versioning: family spec version 1. Where the engine schema already
 * carries version/schemaVersion: 1 (aesthetic, cinematic, composition,
 * behavior clips) that literal is the version; spatial/optical schemas
 * have no version field in the engine today, so their version lives here
 * in MotionVisualSpecVersions until the engine grows one.
 */
export const MotionVisualSpecVersions = {
 aesthetic: 1,
 cinematic: 1,
 spatial: 1,
 optical: 1,
 composition: 1,
 behavior: 1,
} as const;
export type MotionVisualFamily = keyof typeof MotionVisualSpecVersions;

/** Features a host may grant; same closed set aesthetic-session accepts. */
export const MotionFeatureSchema = z.enum(
 ['surface', 'mesh', 'particles', 'editorial', 'blender', 'ambient', 'camera'],
);
export type MotionFeature = z.infer<typeof MotionFeatureSchema>;

// --- aesthetic -------------------------------------------------------------
export const AestheticSpecificationSchema = AestheticSceneSchema;
export type AestheticSpecification = z.infer<typeof AestheticSpecificationSchema>;
export { AestheticPolicySchema };
export type AestheticPolicy = z.infer<typeof AestheticPolicySchema>;

// --- cinematic (policy is the aesthetic scene policy, as the engine uses) --
export const CinematicSpecificationSchema = CinematicSequenceSchema;
export type CinematicSpecification = z.infer<typeof CinematicSpecificationSchema>;
export const CinematicPolicySchema = AestheticPolicySchema;
export type CinematicPolicy = AestheticPolicy;

// --- spatial ---------------------------------------------------------------
// The engine takes reducedMotion inside the specification; the host flag on
// the resource overrides it (OR) in the executor. Policy is not consumed by
// the spatial engine today, so it stays an open record: existing synthetic
// hosts pass {} and must keep working. Tightening it is a future contract
// change, not a silent break.
export const SpatialChoreographySpecificationSchema = SpatialChoreographySchema;
export type SpatialChoreographySpecification =
 z.infer<typeof SpatialChoreographySpecificationSchema>;
export const LivingGradientSpecificationSchema = LivingGradientSchema;
export type LivingGradientSpecification = z.infer<typeof LivingGradientSpecificationSchema>;
export const SpatialPolicySchema = z.looseObject({ reducedMotion: z.boolean().optional() });
export type SpatialPolicy = z.infer<typeof SpatialPolicySchema>;

// --- optical ---------------------------------------------------------------
export const OpticalSpecificationSchema = z.array(OpticalLayerSchema).max(64);
export type OpticalSpecification = z.infer<typeof OpticalSpecificationSchema>;
export const OpticalPolicySchema = OpticalPolicy;
/** Named *Type because the engine already exports the OpticalPolicy schema const. */
export type OpticalPolicyType = z.infer<typeof OpticalPolicySchema>;

// --- composition -----------------------------------------------------------
// Policy is not consumed by bind/sample today (reducedMotion comes from the
// resource flag); open record for the same reason as spatial.
export const CompositionSpecificationSchema = CompositionProjectSchema;
export type CompositionSpecification = z.infer<typeof CompositionSpecificationSchema>;
export const CompositionPolicySchema = z.looseObject({ reducedMotion: z.boolean().optional() });
export type CompositionPolicy = z.infer<typeof CompositionPolicySchema>;

// --- behavior --------------------------------------------------------------
// Mirrors the composition envelope composeBehaviors parses in
// factory/behaviors/grammar.ts (mode, 1-32 clips, repeat 1-16 default 1,
// delayMs 0-60000 default 0), with each clip spec typed as the
// BehaviorSpecSchema validateBehaviorSpec already requires. Context checks
// (target, properties, duration, loop) stay in the engine.
export const BehaviorSpecificationSchema = z.strictObject({
 mode: z.enum(['serial', 'parallel']),
 clips: z.array(z.strictObject({
  spec: BehaviorSpecSchema,
  repeat: z.number().int().min(1).max(16).default(1),
  delayMs: z.number().int().min(0).max(60000).default(0),
 })).min(1).max(32),
});
export type BehaviorSpecification = z.infer<typeof BehaviorSpecificationSchema>;
/** Behavior has no separate policy object: bounds live in each clip spec and
 * in the host-authorized asset (properties, maxDurationMs). */
export const BehaviorPolicySchema = z.looseObject({ reducedMotion: z.boolean().optional() });
export type BehaviorPolicy = z.infer<typeof BehaviorPolicySchema>;

/** Capability -> family, for the 11 visual operations. */
export const motionVisualFamily = {
 'aesthetic.scene': 'aesthetic',
 'aesthetic.sample': 'aesthetic',
 'cinematic.sequence': 'cinematic',
 'cinematic.frame': 'cinematic',
 'spatial.compile': 'spatial',
 'spatial.sample': 'spatial',
 'spatial.gradient': 'spatial',
 'optical.resolve': 'optical',
 'optical.css': 'optical',
 'composition.bind': 'composition',
 'composition.sample': 'composition',
} as const satisfies Record<string, MotionVisualFamily>;
export type MotionVisualCapabilityId = keyof typeof motionVisualFamily;

export interface ParsedVisualSpec {
 specification: unknown;
 policy: unknown;
 /** Value digested into evidence.specDigest: validated spec + policy. */
 digestInput: unknown;
}

export interface MotionSpecViolation {
 code: string;
 severity: 'error';
 path: string;
 message: string;
}

export type MotionVisualSpecValidation =
 | { valid: true; specification: unknown; policy: unknown; digestInput: unknown;
     violations: [] }
 | { valid: false; specification: null; policy: unknown; digestInput: null;
     violations: MotionSpecViolation[] };

function visualSchemas(capabilityId: MotionVisualCapabilityId) {
 switch (capabilityId) {
  case 'aesthetic.scene':
  case 'aesthetic.sample':
   return { specification: AestheticSpecificationSchema, policy: AestheticPolicySchema,
    policyOptional: false };
  case 'cinematic.sequence':
  case 'cinematic.frame':
   return { specification: CinematicSpecificationSchema, policy: CinematicPolicySchema,
    policyOptional: false };
  case 'spatial.compile':
  case 'spatial.sample':
   return { specification: SpatialChoreographySpecificationSchema,
    policy: SpatialPolicySchema, policyOptional: true };
  case 'spatial.gradient':
   return { specification: LivingGradientSpecificationSchema,
    policy: SpatialPolicySchema, policyOptional: true };
  case 'optical.resolve':
  case 'optical.css':
   return { specification: OpticalSpecificationSchema, policy: OpticalPolicySchema,
    policyOptional: false };
  case 'composition.bind':
  case 'composition.sample':
   return { specification: CompositionSpecificationSchema,
    policy: CompositionPolicySchema, policyOptional: true };
 }
}

/**
 * Validate a host-supplied specification+policy for one visual capability.
 * Throws the same ZodError the engine would have thrown for a bad shape.
 * spatial.gradient is the one capability whose specification is the living
 * gradient, not the choreography; composition additionally carries its
 * behavior specification inside resource.composition (validated by the
 * behavior executor), so its digest input includes it when supplied.
 */
export function parseMotionVisualSpec(
 capabilityId: MotionVisualCapabilityId,
 specification: unknown,
 policy: unknown,
 compositionBehavior?: unknown,
): ParsedVisualSpec {
 const schemas = visualSchemas(capabilityId);
 const parsedSpecification = schemas.specification.parse(specification);
 const parsedPolicy = schemas.policy.parse(
  schemas.policyOptional ? policy ?? {} : policy);
 const digestInput = compositionBehavior === undefined
  ? { specification: parsedSpecification, policy: parsedPolicy }
  : { specification: parsedSpecification, policy: parsedPolicy,
      behavior: BehaviorSpecificationSchema.parse(compositionBehavior) };
 return { specification: parsedSpecification, policy: parsedPolicy, digestInput };
}

/**
 * Non-throwing validation for motion.spec.propose (Ola 2): the proposed
 * specification is checked against the typed family schema and the
 * host-supplied policy (never a caller policy); every Zod issue becomes a
 * violation instead of an exception, so a bad proposal is a result, not an
 * effect or a crash. Composition behavior is host-side and not proposed.
 */
export function validateMotionVisualSpec(
 capabilityId: MotionVisualCapabilityId,
 specification: unknown,
 policy: unknown,
): MotionVisualSpecValidation {
 const schemas = visualSchemas(capabilityId);
 const spec = schemas.specification.safeParse(specification);
 const pol = schemas.policy.safeParse(schemas.policyOptional ? policy ?? {} : policy);
 const violations: MotionSpecViolation[] = [];
 const collect = (error: z.ZodError, root: string) => {
  for (const issue of error.issues.slice(0, 50)) {
   violations.push({
    code: issue.code,
    severity: 'error',
    path: [root, ...issue.path.map(String)].join('.'),
    message: issue.message.slice(0, 300),
   });
  }
 };
 if (!spec.success) collect(spec.error, 'specification');
 if (!pol.success) collect(pol.error, 'policy');
 if (!spec.success || !pol.success) {
  return { valid: false, specification: null,
   policy: pol.success ? pol.data : null, digestInput: null, violations };
 }
 return { valid: true, specification: spec.data, policy: pol.data,
  digestInput: { specification: spec.data, policy: pol.data }, violations: [] };
}
