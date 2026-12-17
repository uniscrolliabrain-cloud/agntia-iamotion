import { z } from 'zod';
import { BehaviorSpecSchema } from '../factory/behaviors/spec.js';
import { MotionDocumentSchema } from './motion-document.js';
import { MotionFeatureSchema } from './visual-specs.js';
import { ParticleFieldSpec } from '../factory/graphics/particles/spec.js';
import { OrganicFieldSpec } from '../factory/graphics/particles/organic-field.js';
import { EditorialMotionSpec } from '../factory/graphics/editorial-motion.js';
import { AnalyticsLayout } from '../factory/graphics/analytics-sculpture.js';
import { SurfacePolicySchema } from '../factory/materials/surface.js';
import { AmbientFieldSchema } from '../factory/materials/ambient-field.js';
import {
 SpatialViewSpecSchema, SpatialLayoutSpecSchema,
} from '../factory/spatial/topography.js';
import { ReconstructionRecipeSchema } from '../factory/renderers/blender/recipe.js';
import { SculptureRecipeSchema } from '../factory/renderers/blender/sculpture.js';
import {
 ClaimSchema, EvidenceSchema,
} from '../factory/assets/schemas/index.js';

/**
 * Typed specification schemas for the Ola 3 engine wrappers (H4), same rule
 * as visual-specs.ts (H2): reuse the schema the engine already parses where
 * it is exported; where the engine keeps its schema private (layout, text,
 * tiles, particle recipes/checkpoint, RAG input/cards, behavior timeline)
 * mirror it exactly here so the host boundary is typed instead of unknown.
 * The executor parses the host specification with these before calling the
 * engine; engines keep re-validating (defense in depth).
 *
 * Specification is always host-supplied (refs-only caller): the caller sends
 * resourceId+revision plus bounded operational parameters (time, ticks,
 * query, stage, focus, edits), never the spec, dataset, cards or policy.
 */
export const MotionEngineSpecVersions = { engine: 1 } as const;

const Id = z.string().min(1).max(200);
const Hash = z.string().regex(/^[a-f0-9]{64}$/);
const unit = z.number().finite().min(0).max(1);
const point = z.tuple([unit, unit, unit]);

// --- behavior ---------------------------------------------------------------
const BehaviorPropertySchema = z.enum([
 'translateX', 'translateY', 'translateZ', 'rotateX', 'rotateY', 'rotateZ',
 'scale', 'opacity',
]);
export type MotionBehaviorProperty = z.infer<typeof BehaviorPropertySchema>;
/** Mirror of BehaviorTimeline (factory/behaviors/grammar.ts), which the
 * sampler consumes but no schema validates today. */
export const BehaviorTimelineSpecificationSchema = z.strictObject({
 schemaVersion: z.literal(1),
 visualId: Id,
 durationMs: z.number().int().min(0).max(60000),
 status: z.literal('proposed'),
 tracks: z.array(z.strictObject({
  behaviorId: Id,
  target: z.discriminatedUnion('kind', [
   z.strictObject({ kind: z.literal('visual') }),
   z.strictObject({ kind: z.literal('part'), partId: Id }),
  ]),
  property: BehaviorPropertySchema,
  unit: z.enum(['px', 'deg', 'ratio']),
  keyframes: z.array(z.strictObject({
   t: unit, value: z.number().finite(),
   easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']),
  })).min(2).max(128),
  startMs: z.number().int().min(0).max(60000),
  endMs: z.number().int().min(0).max(60000),
  fallbackAt: unit,
 })).max(512),
});
export type BehaviorTimelineSpecification =
 z.infer<typeof BehaviorTimelineSpecificationSchema>;
/** Mirror of the private Request schema expandBehavior parses. */
export const BehaviorExpandSpecificationSchema =
 BehaviorSpecSchema.omit({ tracks: true })
  .extend({ intensity: z.number().min(0).max(1) }).strict();
export type BehaviorExpandSpecification =
 z.infer<typeof BehaviorExpandSpecificationSchema>;

// --- document ---------------------------------------------------------------
/** Host document plus its undo/redo history: the child keeps no store, so
 * history travels in the host resource and the edited state+history travel
 * back in the result for the host to persist. */
export const MotionDocumentSpecificationSchema = z.strictObject({
 document: MotionDocumentSchema,
 history: z.strictObject({
  past: z.array(MotionDocumentSchema).max(64),
  future: z.array(MotionDocumentSchema).max(64),
 }).optional(),
});
export type MotionDocumentSpecification =
 z.infer<typeof MotionDocumentSpecificationSchema>;

// --- aesthetic techniques ---------------------------------------------------
export const AestheticTechniquesSpecificationSchema = z.strictObject({
 features: z.array(MotionFeatureSchema).max(7),
});
export type AestheticTechniquesSpecification =
 z.infer<typeof AestheticTechniquesSpecificationSchema>;

// --- particles --------------------------------------------------------------
const RecipeId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u);
const recipeCommon = {
 schemaVersion: z.literal(1), id: RecipeId,
 seed: z.number().int().min(1).max(0xffffffff),
 label: z.string().min(1).max(100),
 capacity: z.number().int().min(12).max(180),
};
/** Mirror of the private Recipe schema in factory/graphics/recipes.ts. */
export const ParticleRecipeSchema = z.discriminatedUnion('kind', [
 z.strictObject({ ...recipeCommon, kind: z.literal('ambient') }),
 z.strictObject({ ...recipeCommon, kind: z.literal('flow'),
  heading: z.enum(['left', 'right']) }),
 z.strictObject({ ...recipeCommon, kind: z.literal('attraction'),
  intensity: z.number().int().min(100).max(900) }),
]);
export const ParticleRecipeSpecificationSchema = z.strictObject({
 recipes: z.array(ParticleRecipeSchema).min(1).max(32),
 /** Renderer capabilities the host actually has (e.g. canvas2d); the
  * engine denies compilation without canvas2d, the caller cannot grant it. */
 capabilities: z.array(z.string().min(1).max(64)).max(16),
});
export type ParticleRecipeSpecification =
 z.infer<typeof ParticleRecipeSpecificationSchema>;

/** Mirror of the private Checkpoint schema in particles/simulate.ts. */
export const ParticleCheckpointSchema = z.strictObject({
 schemaVersion: z.literal(1), spec: ParticleFieldSpec,
 tick: z.number().int().min(0).max(1_000_000),
 random: z.number().int().min(1).max(0xffffffff),
 nextId: z.number().int().min(1).max(32 * 1_000_000 + 1),
 particles: z.array(z.strictObject({
  id: z.number().int().min(1).max(32 * 1_000_000),
  x: z.number().int().min(0).max(999_999),
  y: z.number().int().min(0).max(999_999),
  vx: z.number().int().min(-40000).max(40000),
  vy: z.number().int().min(-40000).max(40000),
  age: z.number().int().min(0).max(3599),
 })).max(512),
});
export const ParticleFieldSpecificationSchema = z.strictObject({
 field: ParticleFieldSpec,
 checkpoint: ParticleCheckpointSchema.optional(),
});
export type ParticleFieldSpecification =
 z.infer<typeof ParticleFieldSpecificationSchema>;

export const OrganicFieldSpecificationSchema = z.strictObject({
 field: OrganicFieldSpec,
 /** Explicit targets (length must equal field.count) or a named form the
  * engine generates targets for; neither means targets stay at the seeded
  * initial positions. */
 targets: z.array(point).max(2048).optional(),
 form: z.enum(['constellation', 'ribbon']).optional(),
}).superRefine((spec, ctx) => {
 if (spec.targets && spec.targets.length !== spec.field.count) {
  ctx.addIssue({ code: 'custom', message: 'targets length must equal field.count' });
 }
 if (spec.targets && spec.form) {
  ctx.addIssue({ code: 'custom', message: 'targets and form are exclusive' });
 }
});
export type OrganicFieldSpecification =
 z.infer<typeof OrganicFieldSpecificationSchema>;

// --- graphics layout / text / data ------------------------------------------
const Scalar = z.number().min(0).max(8192);
const Positive = Scalar.positive();
const LayoutId = z.string().regex(/^[a-z0-9-]{1,96}$/u);
const LayoutBox = z.strictObject({ width: Positive, height: Positive });
const LayoutPadding = z.strictObject({
 top: Scalar, right: Scalar, bottom: Scalar, left: Scalar,
});
const LayoutRule = z.strictObject({
 minWidth: Positive, maxWidth: Positive,
 minHeight: Positive, maxHeight: Positive,
 horizontal: z.enum(['start', 'center', 'end']),
 vertical: z.enum(['start', 'center', 'end']),
 overflow: z.enum(['wrap', 'reflow', 'reject']),
 padding: LayoutPadding,
});
/** Mirror of the private Layout schema in factory/graphics/layout.ts. The
 * measure callback is host-side (DOM/font measurement stays with the host);
 * it travels in the resource, not in this specification. */
export const GraphicsLayoutSpecificationSchema = z.strictObject({
 viewport: LayoutBox,
 safeArea: LayoutPadding,
 layers: z.array(z.strictObject({
  id: LayoutId, parentId: LayoutId.nullable(), rule: LayoutRule,
  compact: z.strictObject({ maxViewportWidth: Positive, rule: LayoutRule })
   .optional(),
 })).max(256),
});
export type GraphicsLayoutSpecification =
 z.infer<typeof GraphicsLayoutSpecificationSchema>;

/** Mirror of the private Text schema in factory/graphics/text.ts. */
export const GraphicsTextSpecificationSchema = z.strictObject({
 schemaVersion: z.literal(1),
 sourceText: z.string().min(1).max(12000),
 locale: z.string().min(2).max(64),
 direction: z.enum(['auto', 'ltr', 'rtl']),
 writingMode: z.enum(['horizontal-tb', 'vertical-rl']),
 spans: z.array(z.strictObject({
  start: z.number().int().min(0), end: z.number().int().positive(),
  styleId: z.string().regex(/^[a-z0-9-]{1,96}$/u),
 })).max(128),
});
export type GraphicsTextSpecification =
 z.infer<typeof GraphicsTextSpecificationSchema>;

const DataId = z.string().regex(/^[a-zA-Z0-9_.:-]{1,96}$/u);
export const GraphicsDataRequestSchema = z.strictObject({
 scope: DataId, id: DataId,
 revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});
export const GraphicsDataDomainSchema = z.strictObject({
 min: z.literal(0), max: z.number().positive().max(1e12),
});
/** Dataset identity+domain are host-bound; rows come from the host reader
 * in the resource, never from the caller. */
export const GraphicsDataSpecificationSchema = z.strictObject({
 request: GraphicsDataRequestSchema,
 domain: GraphicsDataDomainSchema,
});
export type GraphicsDataSpecification =
 z.infer<typeof GraphicsDataSpecificationSchema>;

export const EditorialSpecificationSchema = z.strictObject({
 text: GraphicsTextSpecificationSchema,
 motion: EditorialMotionSpec,
});
export type EditorialSpecification = z.infer<typeof EditorialSpecificationSchema>;

export const AnalyticsSculptureSpecificationSchema = z.strictObject({
 request: GraphicsDataRequestSchema,
 domain: GraphicsDataDomainSchema,
 layout: AnalyticsLayout,
});
export type AnalyticsSculptureSpecification =
 z.infer<typeof AnalyticsSculptureSpecificationSchema>;

// --- materials --------------------------------------------------------------
export const SurfaceSpecificationSchema = z.strictObject({
 policy: SurfacePolicySchema,
 fromStage: z.number().int().min(0).max(3).optional(),
 supportsGlass: z.boolean(),
});
export type SurfaceSpecification = z.infer<typeof SurfaceSpecificationSchema>;

export const AmbientSpecificationSchema = z.strictObject({
 field: AmbientFieldSchema,
 blendField: AmbientFieldSchema.optional(),
});
export type AmbientSpecification = z.infer<typeof AmbientSpecificationSchema>;

// --- spatial ----------------------------------------------------------------
export const SpatialViewSpecificationSchema = z.strictObject({
 view: SpatialViewSpecSchema,
 previous: SpatialLayoutSpecSchema.optional(),
});
export type SpatialViewSpecification =
 z.infer<typeof SpatialViewSpecificationSchema>;

export const SpatialFocusSchema = z.discriminatedUnion('kind', [
 z.strictObject({ kind: z.literal('overview') }),
 z.strictObject({ kind: z.literal('room'), id: Id }),
 z.strictObject({ kind: z.literal('entity'), id: Id }),
]);
export type SpatialFocusInput = z.infer<typeof SpatialFocusSchema>;
export const SpatialCameraSpecificationSchema = z.strictObject({
 view: SpatialViewSpecSchema,
 previous: SpatialLayoutSpecSchema.optional(),
 fromFocus: SpatialFocusSchema.optional(),
});
export type SpatialCameraSpecification =
 z.infer<typeof SpatialCameraSpecificationSchema>;

const tileId = z.string().min(1).max(96);
export const SpatialTilePoseSchema = z.strictObject({
 id: tileId, group: tileId, x: z.number().finite(), y: z.number().finite(),
 width: z.number().finite().positive(), height: z.number().finite().positive(),
 opacity: unit, depth: z.number().int().min(0).max(8),
});
/** Mirror of the private Layout/Poses schemas in spatial-layout.ts. */
export const SpatialTilesSpecificationSchema = z.strictObject({
 layout: z.strictObject({
  width: z.number().finite().min(120).max(8192),
  height: z.number().finite().min(120).max(8192),
  gap: z.number().finite().min(0).max(32),
  tiles: z.array(z.strictObject({
   id: tileId, group: tileId,
   weight: z.number().finite().min(.1).max(8),
   depth: z.number().int().min(0).max(8), relation: unit,
  })).min(1).max(32),
 }),
 /** Previous poses to transition from; absent means layout only. */
 from: z.array(SpatialTilePoseSchema).max(64).optional(),
});
export type SpatialTilesSpecification =
 z.infer<typeof SpatialTilesSpecificationSchema>;

// --- assets retrieval / brief / RAG -----------------------------------------
export const RagBasisSchema = z.enum([
 'observed', 'measured', 'source-spec', 'path-inference', 'proposed',
]);
/** Mirror of the RagCard type in factory/assets/rag-compiler.ts. Cards are
 * host-supplied index content; the index is built per call in the child and
 * discarded (no child persistence). */
export const RagCardSchema = z.strictObject({
 id: z.string().min(1).max(256),
 scope: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
 visualId: Id,
 facet: Id,
 locale: z.enum(['es', 'en']),
 basis: RagBasisSchema,
 revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
 title: z.string().min(1).max(160),
 text: z.string().min(1).max(16000),
 conflicting: z.boolean(),
 claimIds: z.array(Id).max(1024),
 evidenceIds: z.array(Id).max(1024),
 contentHash: Hash,
});
export type RagCardInput = z.infer<typeof RagCardSchema>;

const VectorValues = z.array(z.number().finite()).min(1).max(4096);
export const AssetsRetrieveSpecificationSchema = z.strictObject({
 cards: z.array(RagCardSchema).max(2000),
 scope: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
 locale: z.enum(['es', 'en']),
 bases: z.array(RagBasisSchema).max(5).optional(),
 /** Present means hybrid retrieval; the query vector is host-supplied
  * (embedding stays host-side), never caller-supplied. */
 hybrid: z.strictObject({
  vectors: z.array(z.strictObject({
   cardId: z.string().min(1).max(256),
   scope: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
   modelId: Id, modelVersion: Id, values: VectorValues,
  })).max(2000),
  model: z.strictObject({
   modelId: Id, modelVersion: Id,
   dimension: z.number().int().min(1).max(4096),
  }),
  queryVector: z.strictObject({
   modelId: Id, modelVersion: Id, values: VectorValues,
  }).optional(),
  weights: z.strictObject({
   lexical: z.number().finite().positive().max(10),
   vector: z.number().finite().positive().max(10),
  }).optional(),
 }).optional(),
});
export type AssetsRetrieveSpecification =
 z.infer<typeof AssetsRetrieveSpecificationSchema>;

export const AssetsBriefSpecificationSchema = z.strictObject({
 cards: z.array(RagCardSchema).max(2000),
 scope: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
 locale: z.enum(['es', 'en']),
 approvedAssetsByVisualId: z.record(Id, z.array(Hash).max(256)),
 characterBudget: z.number().int().min(0).max(16000),
});
export type AssetsBriefSpecification =
 z.infer<typeof AssetsBriefSpecificationSchema>;

/** Mirror of the private Input/Previous schemas in rag-compiler.ts, reusing
 * the exported Claim/Evidence schemas. */
export const AssetsRagSpecificationSchema = z.strictObject({
 input: z.strictObject({
  schemaVersion: z.literal(1),
  scope: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
  sources: z.array(z.strictObject({
   locale: z.enum(['es', 'en']), title: z.string().min(1).max(160),
   claim: ClaimSchema,
  })).max(10000),
  evidence: z.array(EvidenceSchema).max(10000),
 }),
 previous: z.array(z.strictObject({
  scope: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
  id: z.string().regex(/^[a-zA-Z0-9_.:/-]{1,192}$/u),
  contentHash: Hash,
 })).max(10000).optional(),
});
export type AssetsRagSpecification = z.infer<typeof AssetsRagSpecificationSchema>;

// --- blender ----------------------------------------------------------------
export const BlenderRecipeSpecificationSchema = z.strictObject({
 recipe: ReconstructionRecipeSchema,
 authorizedAssets: z.array(Hash).max(1024),
});
export type BlenderRecipeSpecification =
 z.infer<typeof BlenderRecipeSpecificationSchema>;
export const BlenderSculptureSpecificationSchema = SculptureRecipeSchema;
export type BlenderSculptureSpecification =
 z.infer<typeof BlenderSculptureSpecificationSchema>;

/** Capability -> specification schema, for the 23 Ola 3 operations. */
export const motionEngineSpecSchemas = {
 'motion.behavior.sample': BehaviorTimelineSpecificationSchema,
 'motion.behavior.expand': BehaviorExpandSpecificationSchema,
 'motion.document.edit': MotionDocumentSpecificationSchema,
 'aesthetic.techniques.retrieve': AestheticTechniquesSpecificationSchema,
 'particles.recipe.compile': ParticleRecipeSpecificationSchema,
 'particles.field.simulate': ParticleFieldSpecificationSchema,
 'particles.organic.field': OrganicFieldSpecificationSchema,
 'graphics.layout.resolve': GraphicsLayoutSpecificationSchema,
 'graphics.text.prepare': GraphicsTextSpecificationSchema,
 'graphics.data.bars': GraphicsDataSpecificationSchema,
 'editorial.compile': EditorialSpecificationSchema,
 'editorial.sample': EditorialSpecificationSchema,
 'analytics.sculpture.prepare': AnalyticsSculptureSpecificationSchema,
 'surface.resolve': SurfaceSpecificationSchema,
 'ambient.sample': AmbientSpecificationSchema,
 'spatial.view.compile': SpatialViewSpecificationSchema,
 'spatial.camera.navigate': SpatialCameraSpecificationSchema,
 'spatial.tiles.layout': SpatialTilesSpecificationSchema,
 'assets.retrieve.scoped': AssetsRetrieveSpecificationSchema,
 'assets.brief.build': AssetsBriefSpecificationSchema,
 'assets.rag.compile': AssetsRagSpecificationSchema,
 'blender.recipe.validate': BlenderRecipeSpecificationSchema,
 'blender.sculpture.compile': BlenderSculptureSpecificationSchema,
} as const;
export type MotionEngineCapabilityId = keyof typeof motionEngineSpecSchemas;
export type MotionEngineSpecification<Id extends MotionEngineCapabilityId> =
 z.infer<(typeof motionEngineSpecSchemas)[Id]>;

/** Parse a host specification for one engine capability; throws the same
 * ZodError shape the visual boundary throws for a bad host spec. */
export function parseMotionEngineSpec<Id extends MotionEngineCapabilityId>(
 capabilityId: Id, specification: unknown,
): MotionEngineSpecification<Id> {
 return motionEngineSpecSchemas[capabilityId].parse(specification) as
  MotionEngineSpecification<Id>;
}
