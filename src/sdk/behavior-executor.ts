import { z } from 'zod';
import { composeBehaviors } from '../factory/behaviors/grammar.js';
import type { BehaviorProperty } from '../factory/behaviors/spec.js';

const VisualId = z.string().regex(/^v_[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
export const MotionBehaviorCompileInputSchema = z.strictObject({
 assetId: VisualId, specification: z.unknown(),
});
export const MotionAuthorizedAssetSchema = z.strictObject({
 tenantId:z.string().min(1), actorId:z.string().min(1), visualId:VisualId,
 revision:z.string().min(1).max(200), partIds:z.array(z.string().min(1).max(192)).max(1024),
 properties:z.array(z.enum(['translateX','translateY','translateZ','rotateX','rotateY','rotateZ','scale','opacity'])).min(1).max(8),
 maxDurationMs:z.number().int().min(100).max(60000),
});
export type MotionAuthorizedAsset = z.infer<typeof MotionAuthorizedAssetSchema>;
export interface MotionExecutionContext {
 tenantId:string; actorId:string; idempotencyKey:string; signal:AbortSignal;
}
/** Trusted host resolves identity, current revision and rights, not the model. */
export interface MotionBehaviorHost {
 resolveAsset(ctx:MotionExecutionContext, assetId:string):Promise<MotionAuthorizedAsset|undefined>;
 current(ctx:MotionExecutionContext, asset:MotionAuthorizedAsset):Promise<boolean>;
}
export const MOTION_BEHAVIOR_COMPILE = 'motion.behavior.compile';
/** Pure compiler operation; confirmed means a timeline was compiled, not rendered or persisted. */
export async function compileAuthorizedBehavior(host:MotionBehaviorHost, raw:unknown, ctx:MotionExecutionContext) {
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId.trim()||!ctx.actorId.trim()||!ctx.idempotencyKey.trim()) throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  const input=MotionBehaviorCompileInputSchema.parse(raw);
  const resolved=await host.resolveAsset(ctx,input.assetId);
  if(!resolved)throw Error('IAMOTION_ASSET_DENIED');
  const asset=MotionAuthorizedAssetSchema.parse(resolved);
  if(asset.tenantId!==ctx.tenantId||asset.actorId!==ctx.actorId||asset.visualId!==input.assetId) throw Error('IAMOTION_ASSET_DENIED');
  if(new Set(asset.partIds).size!==asset.partIds.length||new Set(asset.properties).size!==asset.properties.length) throw Error('IAMOTION_ASSET_POLICY_INVALID');
  if(!await host.current(ctx,structuredClone(asset))) throw Error('IAMOTION_ASSET_DENIED');
  ctx.signal.throwIfAborted();
  const result=composeBehaviors(input.specification,{visualId:asset.visualId,partIds:new Set(asset.partIds),properties:new Set<BehaviorProperty>(asset.properties),maxDurationMs:asset.maxDurationMs,allowIdleLoop:false});
  if(!result.ok) throw Error('IAMOTION_COMPILATION_REJECTED');
  ctx.signal.throwIfAborted();
  if(!await host.current(ctx,structuredClone(asset))) throw Error('IAMOTION_ASSET_REVOKED');
  ctx.signal.throwIfAborted();
  return {timeline:result.timeline,asset};
}
export function createMotionBehaviorExecutor(host:MotionBehaviorHost) {
 return async (raw:unknown,ctx:MotionExecutionContext)=>{
  const result=await compileAuthorizedBehavior(host,raw,ctx);
  return {outcome:'confirmed' as const,output:result.timeline};
 };
}
