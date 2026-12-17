import { z } from 'zod';
import type { MotionExecutionContext } from './behavior-executor.js';
import {
 buildMotionEvidence, withMotionEvidence, boundedMotionJsonOutput,
 MotionSeedSchema, type MotionEvidenceOutput, type MotionSeed,
} from './evidence.js';
import {
 parseMotionEngineSpec, type MotionEngineCapabilityId,
 type MotionEngineSpecification, type MotionBehaviorProperty,
} from './engine-specs.js';
import type { LayoutMeasure } from '../factory/graphics/layout.js';
import type { GraphicsDatasetReader } from '../factory/graphics/data.js';

/**
 * Ola 3 (H4): governed wrappers around the 23 remaining engines of the
 * closed list, same pattern as Ola 1/2. Refs-only caller: resourceId +
 * revision + bounded operational parameters; the host resolves the typed
 * specification (engine-specs.ts) plus any host-side authority the engine
 * needs (asset context, layout measure, dataset reader, spatial authority,
 * authorized scopes). Identity is checked against the execution context,
 * currency is verified before the engine runs and revalidated after, and
 * the output is { result, evidence } with seed/specDigest.
 *
 * One optional host port for the whole family: without `engines` every
 * Ola 3 operation denies closed with IAMOTION_ENGINE_PORT_UNAVAILABLE.
 * The child keeps no state: stateful engines are wrapped as pure functions
 * of host-supplied state (document+history, particle checkpoint, tile
 * poses) and the next state travels back in the result for the host to
 * persist. DOM/canvas/font measurement and dataset/embedding reads stay
 * host-side through the resource callbacks; nothing here touches DOM,
 * canvas, network or disk.
 */
export const motionEngineCapabilityIds = [
 'motion.behavior.sample',
 'motion.behavior.expand',
 'motion.document.edit',
 'aesthetic.techniques.retrieve',
 'particles.recipe.compile',
 'particles.field.simulate',
 'particles.organic.field',
 'graphics.layout.resolve',
 'graphics.text.prepare',
 'graphics.data.bars',
 'editorial.compile',
 'editorial.sample',
 'analytics.sculpture.prepare',
 'surface.resolve',
 'ambient.sample',
 'spatial.view.compile',
 'spatial.camera.navigate',
 'spatial.tiles.layout',
 'assets.retrieve.scoped',
 'assets.brief.build',
 'assets.rag.compile',
 'blender.recipe.validate',
 'blender.sculpture.compile',
] as const satisfies readonly MotionEngineCapabilityId[];
export type { MotionEngineCapabilityId };

interface MotionEngineResourceBase {
 tenantId: string; actorId: string; resourceId: string; revision: string;
 reducedMotion: boolean;
}
/** Host-boundary resource, typed per capability: specification is the
 * versioned schema in engine-specs.ts; extra fields are the host authority
 * that engine needs and the caller can never supply. */
type EngineVariant<Id extends MotionEngineCapabilityId, Extra = object> = {
 capabilityId: Id; specification: MotionEngineSpecification<Id>;
} & Extra;
type SpatialAuthority = {
 authority: { scope: { tenantId: string; workspaceId: string };
  sourceRefs: ReadonlySet<string>; visualRefs: ReadonlySet<string> };
};
type ScopedAuthority = { authorizedScopes: ReadonlySet<string> };
type DatasetAuthority = ScopedAuthority & {
 datasetReader: GraphicsDatasetReader;
};
type PlainEngineId = Exclude<MotionEngineCapabilityId,
 'motion.behavior.expand' | 'graphics.layout.resolve' | 'graphics.data.bars'
 | 'analytics.sculpture.prepare' | 'spatial.view.compile'
 | 'spatial.camera.navigate' | 'assets.retrieve.scoped'
 | 'assets.brief.build' | 'assets.rag.compile'>;
export type MotionEngineResource = MotionEngineResourceBase & (
 | EngineVariant<'motion.behavior.expand', {
     asset: { visualId: string; partIds: readonly string[];
       properties: readonly MotionBehaviorProperty[]; maxDurationMs: number } }>
 | EngineVariant<'graphics.layout.resolve', { measure: LayoutMeasure }>
 | EngineVariant<'graphics.data.bars', DatasetAuthority>
 | EngineVariant<'analytics.sculpture.prepare', DatasetAuthority>
 | EngineVariant<'spatial.view.compile', SpatialAuthority>
 | EngineVariant<'spatial.camera.navigate', SpatialAuthority>
 | EngineVariant<'assets.retrieve.scoped', ScopedAuthority>
 | EngineVariant<'assets.brief.build', ScopedAuthority>
 | EngineVariant<'assets.rag.compile', ScopedAuthority>
 | { [Id in PlainEngineId]: EngineVariant<Id> }[PlainEngineId]
);

/** Optional host port for Ola 3; absent means every operation denies. */
export interface MotionEnginePort {
 resolveEngine(ctx: MotionExecutionContext, id: MotionEngineCapabilityId,
  ref: { resourceId: string; revision: string }):
  Promise<MotionEngineResource | undefined>;
 currentEngine(ctx: MotionExecutionContext,
  resource: MotionEngineResource): Promise<boolean>;
}
export type MotionEnginePortProvider = () => MotionEnginePort | undefined;

export const EngineRefFields = {
 resourceId: z.string().min(1).max(200),
 revision: z.string().min(1).max(200),
 seed: MotionSeedSchema.optional(),
};
export type EngineInput = {
 resourceId: string; revision: string; seed?: MotionSeed;
} & Record<string, unknown>;

const Identity = z.strictObject({
 tenantId: z.string().min(1), actorId: z.string().min(1),
 resourceId: EngineRefFields.resourceId, revision: EngineRefFields.revision,
 capabilityId: z.enum(motionEngineCapabilityIds),
});

/**
 * Build one governed engine executor. `run` receives the identity-checked,
 * current resource and the parsed specification; its return value is the
 * untouched engine result (bounded at the JSON boundary). Engine verdicts
 * shaped { ok: false, code } are results, not exceptions, except scope
 * denial which family executors throw as IAMOTION_ENGINE_DENIED before
 * calling the engine so authorization failure never looks like empty data.
 */
export function createEngineExecutor<Id extends MotionEngineCapabilityId>(
 getPort: MotionEnginePortProvider,
 capabilityId: Id,
 inputSchema: z.ZodType<EngineInput>,
 run: (args: {
  ctx: MotionExecutionContext;
  input: EngineInput;
  resource: MotionEngineResource;
  specification: MotionEngineSpecification<Id>;
 }) => unknown | Promise<unknown>,
) {
 return async (raw: unknown, ctx: MotionExecutionContext):
  Promise<{ outcome: 'confirmed'; output: MotionEvidenceOutput }> => {
  ctx.signal.throwIfAborted();
  if (!ctx.tenantId.trim() || !ctx.actorId.trim()
   || !ctx.idempotencyKey.trim()) {
   throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  }
  const input = inputSchema.parse(raw);
  const port = getPort();
  if (!port || typeof port.resolveEngine !== 'function'
   || typeof port.currentEngine !== 'function') {
   throw Error('IAMOTION_ENGINE_PORT_UNAVAILABLE');
  }
  const ref = { resourceId: input.resourceId, revision: input.revision };
  const resource = await port.resolveEngine(ctx, capabilityId, ref);
  if (!resource) throw Error('IAMOTION_RESOURCE_DENIED');
  const identity = Identity.parse({
   tenantId: resource.tenantId, actorId: resource.actorId,
   resourceId: resource.resourceId, revision: resource.revision,
   capabilityId: resource.capabilityId,
  });
  if (identity.tenantId !== ctx.tenantId || identity.actorId !== ctx.actorId
   || identity.resourceId !== ref.resourceId
   || identity.revision !== ref.revision
   || identity.capabilityId !== capabilityId
   || typeof resource.reducedMotion !== 'boolean') {
   throw Error('IAMOTION_RESOURCE_DENIED');
  }
  if (!await port.currentEngine(ctx, resource)) {
   throw Error('IAMOTION_RESOURCE_DENIED');
  }
  ctx.signal.throwIfAborted();
  const specification = parseMotionEngineSpec(
   capabilityId, structuredClone(resource.specification));
  const result = await run({ ctx, input, resource, specification });
  ctx.signal.throwIfAborted();
  if (!await port.currentEngine(ctx, resource)) {
   throw Error('IAMOTION_RESOURCE_REVOKED');
  }
  ctx.signal.throwIfAborted();
  const bounded = boundedMotionJsonOutput(result);
  const { resourceId: _r, revision: _v, seed: _s, ...parameters } = input;
  return { outcome: 'confirmed', output: withMotionEvidence(bounded,
   buildMotionEvidence({
    capabilityId, resourceId: ref.resourceId, revision: ref.revision,
    seed: input.seed, output: bounded,
    spec: { specification, parameters },
   })) };
 };
}

/** Runtime check for host authority extras a JS host may omit or mistype;
 * missing authority denies closed instead of reaching the engine. */
export function requireEngineAuthority(condition: boolean): void {
 if (!condition) throw Error('IAMOTION_ENGINE_POLICY_INVALID');
}
export function isStringSet(value: unknown): value is ReadonlySet<string> {
 return value instanceof Set
  && [...value].every(entry => typeof entry === 'string');
}
