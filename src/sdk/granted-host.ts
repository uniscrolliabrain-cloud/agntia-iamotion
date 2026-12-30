import { z } from 'zod';
import { MotionAuthorizedAssetSchema } from './behavior-executor.js';
import { visualIds, type MotionPackageHost, type MotionVisualResource } from './capability-package.js';

const Id = z.string().min(1).max(200);
const VisualGrant = z.strictObject({
  tenantId: Id, actorId: Id, resourceId: Id, revision: Id, capabilityId: z.enum(visualIds),
  specification: z.unknown(), policy: z.unknown(),
  lockedText: z.array(z.tuple([z.string().min(1).max(120), z.unknown()])).max(256).default([]),
  features: z.array(z.string().min(1).max(64)).max(32).default([]),
  reducedMotion: z.boolean(),
  composition: z.strictObject({
    compositionId: z.string().min(1).max(200), assetId: z.string().min(1).max(200),
    behaviorSpecification: z.unknown(),
    targets: z.array(z.tuple([z.string().min(1).max(200), z.string().min(1).max(200)])).max(512),
  }).optional(),
  opticalLayerId: z.string().min(1).max(200).optional(),
  opticalSupported: z.boolean().optional(),
});
export const templateCapabilityIds = ['motion.templates.list', 'motion.templates.preview', 'motion.templates.render'] as const;
const TemplateGrant = z.strictObject({
  tenantId: Id, actorId: Id, capabilityId: z.enum(templateCapabilityIds),
  templateId: Id.or(z.literal('*')), revision: z.string().min(1).max(64),
});
const GrantConfig = z.strictObject({
  assets: z.array(MotionAuthorizedAssetSchema).max(2000).default([]),
  visuals: z.array(VisualGrant).max(2000).default([]),
  templates: z.array(TemplateGrant).max(2000).default([]),
});
export type MotionGrantConfig = z.input<typeof GrantConfig>;

function parseConfig(input: unknown) {
  const raw = typeof input === 'string' ? (() => {
    if (input.length > 4 * 1024 * 1024) throw Error('IAMOTION_GRANT_CONFIG_TOO_LARGE');
    try { return JSON.parse(input) as unknown; } catch { throw Error('IAMOTION_GRANT_CONFIG_INVALID'); }
  })() : input;
  const parsed = GrantConfig.safeParse(raw);
  if (!parsed.success) throw Error('IAMOTION_GRANT_CONFIG_INVALID');
  return parsed.data;
}

/**
 * Trusted deployment-owned host for the C8 package. Grants are explicit per tenant,
 * actor and resource; absent grants deny access. It reads no storage, network or model.
 * Optional host ports (assets, proposal, render, jobs) are passed through unchanged.
 */
export function createGrantedMotionHost(
  configInput: unknown,
  ports: Pick<MotionPackageHost, 'assets' | 'proposal' | 'render' | 'jobs'> = {},
): MotionPackageHost {
  const config = parseConfig(configInput);
  const assets = new Map<string, (typeof config.assets)[number]>();
  for (const asset of config.assets) {
    const key = JSON.stringify([asset.tenantId, asset.actorId, asset.visualId]);
    if (assets.has(key)) throw Error('IAMOTION_GRANT_DUPLICATE');
    assets.set(key, asset);
  }
  const templateGrants = new Set<string>();
  for (const grant of config.templates) {
    const key = JSON.stringify([grant.tenantId, grant.actorId, grant.capabilityId, grant.templateId, grant.revision]);
    if (templateGrants.has(key)) throw Error('IAMOTION_GRANT_DUPLICATE');
    templateGrants.add(key);
  }
  const visuals = new Map<string, MotionVisualResource>();
  for (const grant of config.visuals) {
    const key = JSON.stringify([grant.tenantId, grant.actorId, grant.capabilityId, grant.resourceId, grant.revision]);
    if (visuals.has(key)) throw Error('IAMOTION_GRANT_DUPLICATE');
    const lockedText = new Map(grant.lockedText);
    const features = new Set(grant.features);
    const targets = grant.composition?.targets ?? [];
    if (lockedText.size !== grant.lockedText.length || features.size !== grant.features.length ||
        new Set(targets.map(([key]) => key)).size !== targets.length) throw Error('IAMOTION_GRANT_DUPLICATE');
    const resource: MotionVisualResource = {
      tenantId: grant.tenantId, actorId: grant.actorId, resourceId: grant.resourceId,
      revision: grant.revision, capabilityId: grant.capabilityId,
      specification: grant.specification, policy: grant.policy,
      lockedText, features, reducedMotion: grant.reducedMotion,
    };
    if (grant.composition) {
      resource.composition = {
        compositionId: grant.composition.compositionId, assetId: grant.composition.assetId,
        behaviorSpecification: grant.composition.behaviorSpecification, targets: new Map(targets),
      };
    }
    if (grant.opticalLayerId !== undefined) resource.opticalLayerId = grant.opticalLayerId;
    if (grant.opticalSupported !== undefined) resource.opticalSupported = grant.opticalSupported;
    visuals.set(key, resource);
  }
  return {
    async resolveAsset(ctx, assetId) {
      const found = assets.get(JSON.stringify([ctx.tenantId, ctx.actorId, assetId]));
      return found ? structuredClone(found) : undefined;
    },
    async current(ctx, asset) {
      const found = assets.get(JSON.stringify([ctx.tenantId, ctx.actorId, asset.visualId]));
      return Boolean(found && found.revision === asset.revision);
    },
    async resolveVisual(ctx, capabilityId, ref) {
      const found = visuals.get(JSON.stringify([ctx.tenantId, ctx.actorId, capabilityId, ref.resourceId, ref.revision]));
      return found ? structuredClone(found) : undefined;
    },
    async currentVisual(ctx, resource) {
      const found = visuals.get(JSON.stringify([ctx.tenantId, ctx.actorId, resource.capabilityId, resource.resourceId, resource.revision]));
      return Boolean(found);
    },
    templates: {
      async authorize(ctx, capabilityId, templateId, revision) {
        return templateGrants.has(JSON.stringify([ctx.tenantId, ctx.actorId, capabilityId, templateId, revision]));
      },
    },
    ...ports,
  };
}
