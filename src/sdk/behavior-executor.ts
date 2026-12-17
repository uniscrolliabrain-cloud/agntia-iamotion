import { z } from 'zod';
import { composeBehaviors, type BehaviorTimeline } from '../factory/behaviors/grammar.js';
import type { BehaviorProperty } from '../factory/behaviors/spec.js';
import {
 buildMotionEvidence, withMotionEvidence, MotionSeedSchema, type MotionEvidenceOutput,
} from './evidence.js';
import { BehaviorSpecificationSchema } from './visual-specs.js';

const VisualId = z.string().regex(/^v_[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
export const MotionBehaviorCompileInputSchema = z.strictObject({
 assetId: VisualId, specification: BehaviorSpecificationSchema, seed: MotionSeedSchema.optional(),
});
export type MotionBehaviorCompileInput = z.infer<typeof MotionBehaviorCompileInputSchema>;
const Asset = z.strictObject({
 tenantId:z.string().min(1), actorId:z.string().min(1), visualId:VisualId,
 revision:z.string().min(1).max(200), partIds:z.array(z.string().min(1).max(192)).max(1024),
 properties:z.array(z.enum(['translateX','translateY','translateZ','rotateX','rotateY','rotateZ','scale','opacity'])).min(1).max(8),
 maxDurationMs:z.number().int().min(100).max(60000),
});
export type MotionAuthorizedAsset = z.infer<typeof Asset>;
export interface MotionExecutionContext {
 tenantId:string; actorId:string; idempotencyKey:string; signal:AbortSignal;
}
/** Trusted host resolves identity, current revision and rights, not the model. */
export interface MotionBehaviorHost {
 resolveAsset(ctx:MotionExecutionContext, assetId:string):Promise<MotionAuthorizedAsset|undefined>;
 current(ctx:MotionExecutionContext, asset:MotionAuthorizedAsset):Promise<boolean>;
}
export const MOTION_BEHAVIOR_COMPILE = 'motion.behavior.compile';
/**
 * Pure compiler operation; confirmed means a timeline was compiled, not
 * rendered or persisted. Output is { result: timeline, evidence } — evidence
 * inside output because the parent result type has no evidence field (P3).
 */
export function createMotionBehaviorExecutor(host:MotionBehaviorHost) {
 return async (raw:unknown, ctx:MotionExecutionContext):
  Promise<{outcome:'confirmed'; output:MotionEvidenceOutput<BehaviorTimeline>}> => {
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId.trim()||!ctx.actorId.trim()||!ctx.idempotencyKey.trim()) throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  // Two-stage parse preserves the previous error surface: a malformed
  // specification was IAMOTION_COMPILATION_REJECTED (from composeBehaviors),
  // while a malformed envelope/seed was a ZodError.
  const envelope=z.strictObject({
   assetId:VisualId, specification:z.unknown(), seed:MotionSeedSchema.optional(),
  }).parse(raw);
  const specification=BehaviorSpecificationSchema.safeParse(envelope.specification);
  if(!specification.success) throw Error('IAMOTION_COMPILATION_REJECTED');
  const input={...envelope,specification:specification.data};
  const asset=Asset.parse(await host.resolveAsset(ctx,input.assetId));
  if(asset.tenantId!==ctx.tenantId||asset.actorId!==ctx.actorId||asset.visualId!==input.assetId) throw Error('IAMOTION_ASSET_DENIED');
  if(new Set(asset.partIds).size!==asset.partIds.length||new Set(asset.properties).size!==asset.properties.length) throw Error('IAMOTION_ASSET_POLICY_INVALID');
  if(!await host.current(ctx,structuredClone(asset))) throw Error('IAMOTION_ASSET_DENIED');
  ctx.signal.throwIfAborted();
  const result=composeBehaviors(input.specification,{visualId:asset.visualId,partIds:new Set(asset.partIds),properties:new Set<BehaviorProperty>(asset.properties),maxDurationMs:asset.maxDurationMs,allowIdleLoop:false});
  if(!result.ok) throw Error('IAMOTION_COMPILATION_REJECTED');
  ctx.signal.throwIfAborted();
  if(!await host.current(ctx,structuredClone(asset))) throw Error('IAMOTION_ASSET_REVOKED');
  ctx.signal.throwIfAborted();
  return {outcome:'confirmed' as const,output:withMotionEvidence(result.timeline,
   buildMotionEvidence({capabilityId:MOTION_BEHAVIOR_COMPILE,resourceId:asset.visualId,revision:asset.revision,seed:input.seed,output:result.timeline,spec:input.specification}))};
 };
}
