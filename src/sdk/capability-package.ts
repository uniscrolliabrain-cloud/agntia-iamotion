import { z } from 'zod';
import { createMotionBehaviorExecutor, MOTION_BEHAVIOR_COMPILE, type MotionBehaviorHost, type MotionExecutionContext } from './behavior-executor.js';
import { compileAestheticScene, sampleAestheticScene } from '../factory/graphics/aesthetic-runtime.js';
import { compileCinematicSequence, sampleCinematicFrame } from '../factory/graphics/cinematic-sequence.js';
import { compileSpatialChoreography, sampleSpatialChoreography, sampleLivingGradient } from '../factory/graphics/spatial-choreography.js';
import { resolveOpticalLayers } from '../factory/materials/optical-layer.js';

export const MOTION_PACKAGE_VERSION = '0.0.1-alpha.1';
const visualIds = ['aesthetic.scene','aesthetic.sample','cinematic.sequence','cinematic.frame','spatial.compile','spatial.sample','spatial.gradient','optical.resolve'] as const;
export type MotionVisualCapability = typeof visualIds[number];
const Ref = z.strictObject({resourceId:z.string().min(1).max(200),revision:z.string().min(1).max(200)});
const Time = Ref.extend({timeMs:z.number().finite().min(0).max(300000)});
const Frame = Ref.extend({frame:z.number().int().min(0).max(18000)});
type ResourceRef = z.infer<typeof Ref>;
export interface MotionVisualResource {
 tenantId:string; actorId:string; resourceId:string; revision:string; capabilityId:MotionVisualCapability;
 specification:unknown; policy:unknown; lockedText:ReadonlyMap<string,unknown>; features:ReadonlySet<string>;
 reducedMotion:boolean;
}
export interface MotionPackageHost extends MotionBehaviorHost {
 resolveVisual(ctx:MotionExecutionContext,id:MotionVisualCapability,ref:ResourceRef):Promise<MotionVisualResource|undefined>;
 currentVisual(ctx:MotionExecutionContext,resource:MotionVisualResource):Promise<boolean>;
}
const Identity = z.strictObject({tenantId:z.string().min(1),actorId:z.string().min(1),resourceId:z.string().min(1).max(200),revision:z.string().min(1).max(200),capabilityId:z.enum(visualIds)});
function contract(id:string,name:string,description:string,inputs:Record<string,unknown>,outputs:Record<string,unknown>){
 return {id,version:'1.0.0',name,description,kind:'tool' as const,inputs,outputs,preconditions:['Host resolves actor-authorized current resource revision; kernel grants execution.'],sideEffects:[],permissions:[],risk:'low' as const,cost:{},idempotency:'idempotent' as const,retryable:false,compensatable:false,requiresApproval:false,tags:['iamotion','child-repository']};
}
const refInputs={resourceId:{type:'string',required:true},revision:{type:'string',required:true}};
const timeInputs={...refInputs,timeMs:{type:'number',required:true,min:0,max:300000}};
const frameInputs={...refInputs,frame:{type:'integer',required:true,min:0,max:18000}};
const rows = [
 [MOTION_BEHAVIOR_COMPILE,'Compile visual behavior','Compile a proposed timeline against a host-authorized visual asset; no render.',{assetId:{type:'string',required:true},specification:{type:'object',required:true}},{timeline:{type:'object',status:'proposed'}}],
 ['aesthetic.scene','Compile aesthetic scene','Compile bounded visual layers using approved policy and text.',refInputs,{plan:{type:'object',status:'experimental'}}],
 ['aesthetic.sample','Sample aesthetic scene','Recompile authorized scene then sample at time.',timeInputs,{layers:{type:'array'}}],
 ['cinematic.sequence','Compile cinematic sequence','Compile a bounded sequence from authorized scenes.',refInputs,{plan:{type:'object'}}],
 ['cinematic.frame','Sample cinematic frame','Recompile authorized sequence then sample frame.',frameInputs,{frame:{type:'object'}}],
 ['spatial.compile','Compile spatial choreography','Validate bounded layout transitions with host reduced-motion policy.',refInputs,{plan:{type:'object'}}],
 ['spatial.sample','Sample spatial choreography','Sample authorized layout transition.',timeInputs,{poses:{type:'array'}}],
 ['spatial.gradient','Sample living gradient','Sample authorized palette with host reduced-motion policy.',timeInputs,{gradient:{type:'array'}}],
 ['optical.resolve','Resolve optical layers','Resolve authorized optical policies and contrast.',refInputs,{poses:{type:'array'}}],
] as const;
export function buildMotionPackageManifest(){
 return {packageName:'@agntia/motion',version:MOTION_PACKAGE_VERSION,contractVersion:1 as const,origin:'agntia-iamotion',capabilities:rows.map(([id,name,description,inputs,outputs])=>contract(id,name,description,inputs,outputs))};
}
function withReducedMotion(raw:unknown, reduced:boolean){
 const obj=z.record(z.string(),z.unknown()).parse(raw);
 if(typeof obj.reducedMotion!=='boolean')throw Error('IAMOTION_REDUCED_MOTION_POLICY_INVALID');
 return {...obj,reducedMotion:reduced||obj.reducedMotion};
}
function scenePolicy(raw:unknown,reduced:boolean){
 const obj=z.record(z.string(),z.unknown()).parse(raw);
 return {...obj,surface:withReducedMotion(obj.surface,reduced)};
}
function jsonOutput(value:unknown):unknown {
 // Preserve numeric geometry buffers as arrays at the JSON boundary.
 const json=JSON.stringify(value,(_key,v)=>{
  if(typeof v==='number'&&!Number.isFinite(v))throw Error('IAMOTION_NON_FINITE_OUTPUT');
  return ArrayBuffer.isView(v)&&!(v instanceof DataView)?Array.from(v as unknown as ArrayLike<number>):v;
 });
 if(typeof json!=='string'||new TextEncoder().encode(json).length>4*1024*1024)throw Error('IAMOTION_OUTPUT_BUDGET');
 return JSON.parse(json);
}
export function createIAMotionCapabilityPackage(host:MotionPackageHost){
 const executors:Record<string,(raw:unknown,ctx:MotionExecutionContext)=>Promise<{output:unknown;outcome:'confirmed'}>>={
  [MOTION_BEHAVIOR_COMPILE]:createMotionBehaviorExecutor(host)
 };
 for(const id of visualIds) executors[id]=async(raw,ctx)=>{
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId.trim()||!ctx.actorId.trim()||!ctx.idempotencyKey.trim())throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  const input=id==='cinematic.frame'?Frame.parse(raw):id==='aesthetic.sample'||id==='spatial.sample'||id==='spatial.gradient'?Time.parse(raw):Ref.parse(raw);
  const ref={resourceId:input.resourceId,revision:input.revision};
  const source=await host.resolveVisual(ctx,id,ref);
  if(!source)throw Error('IAMOTION_RESOURCE_DENIED');
  const resource=structuredClone(source);
  const identity=Identity.parse({tenantId:resource.tenantId,actorId:resource.actorId,resourceId:resource.resourceId,revision:resource.revision,capabilityId:resource.capabilityId});
  if(identity.tenantId!==ctx.tenantId||identity.actorId!==ctx.actorId||identity.resourceId!==ref.resourceId||identity.revision!==ref.revision||identity.capabilityId!==id||typeof resource.reducedMotion!=='boolean')throw Error('IAMOTION_RESOURCE_DENIED');
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_DENIED');
  ctx.signal.throwIfAborted();
  let output:unknown;
  const time=Time.safeParse(raw);
  switch(id){
   case 'aesthetic.scene':output=compileAestheticScene(resource.specification,scenePolicy(resource.policy,resource.reducedMotion),resource.lockedText,resource.features);break;
   case 'aesthetic.sample':output=sampleAestheticScene(compileAestheticScene(resource.specification,scenePolicy(resource.policy,resource.reducedMotion),resource.lockedText,resource.features),time.success?time.data.timeMs:0);break;
   case 'cinematic.sequence':output=compileCinematicSequence(resource.specification,scenePolicy(resource.policy,resource.reducedMotion),resource.lockedText,resource.features);break;
   case 'cinematic.frame':output=sampleCinematicFrame(compileCinematicSequence(resource.specification,scenePolicy(resource.policy,resource.reducedMotion),resource.lockedText,resource.features),Frame.parse(raw).frame);break;
   case 'spatial.compile':output=compileSpatialChoreography(withReducedMotion(resource.specification,resource.reducedMotion));break;
   case 'spatial.sample':output=sampleSpatialChoreography(withReducedMotion(resource.specification,resource.reducedMotion),time.success?time.data.timeMs:0);break;
   case 'spatial.gradient':output=sampleLivingGradient(withReducedMotion(resource.specification,resource.reducedMotion),time.success?time.data.timeMs:0);break;
   case 'optical.resolve':output=resolveOpticalLayers(resource.specification,withReducedMotion(resource.policy,resource.reducedMotion));break;
  }
  ctx.signal.throwIfAborted();
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_REVOKED');
  ctx.signal.throwIfAborted();
  return {outcome:'confirmed',output:jsonOutput(output)};
 };
 return {manifest:buildMotionPackageManifest(),executors};
}
