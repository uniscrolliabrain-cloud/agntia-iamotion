import { z } from 'zod';
import { createMotionBehaviorExecutor, compileAuthorizedBehavior, MOTION_BEHAVIOR_COMPILE, type MotionBehaviorHost, type MotionAuthorizedAsset, type MotionExecutionContext } from './behavior-executor.js';
import { compileAestheticScene, sampleAestheticScene } from '../factory/graphics/aesthetic-runtime.js';
import { compileCinematicSequence, sampleCinematicFrame } from '../factory/graphics/cinematic-sequence.js';
import { compileSpatialChoreography, sampleSpatialChoreography, sampleLivingGradient } from '../factory/graphics/spatial-choreography.js';
import { resolveOpticalLayers, opticalCss } from '../factory/materials/optical-layer.js';

import { bindCompositionBehaviors, sampleCompositionFrame } from '../factory/graphics/behavior-tracks.js';
import { readVisualAsset, type VisualManifestReader } from './visual-library.js';
import type { HostAuthority } from '../integration/host.js';
import { jsonOutput, sha256Hex, encodeBase64 } from './output.js';
import { rasterizePreviewValue } from '../factory/renderers/web/raster.js';
import { encodePng } from '../factory/renderers/web/png.js';
import { applyEffectChain, EffectChainSchema, type EffectStep } from '../factory/graphics/effect-chain.js';
import {
  createMotionTemplatesListExecutor, createMotionTemplatePreviewExecutor, createMotionTemplateRenderExecutor,
} from './template-executors.js';
import {
 createMotionStatusExecutor, createMotionProposalExecutor, createMotionRenderExecutor, createMotionJobsExecutor,
 type MotionProposalPort, type MotionRenderPort, type MotionJobsPort,
} from './workflow-executors.js';

export const MOTION_PACKAGE_VERSION = '0.0.1-alpha.1';
export const visualIds = ['aesthetic.scene','aesthetic.sample','cinematic.sequence','cinematic.frame','spatial.compile','spatial.sample','spatial.gradient','optical.resolve','optical.css','composition.bind','composition.sample'] as const;
export type MotionVisualCapability = typeof visualIds[number];
const Ref = z.strictObject({resourceId:z.string().min(1).max(200),revision:z.string().min(1).max(200)});
const Time = Ref.extend({timeMs:z.number().finite().min(0).max(300000)});
const Frame = Ref.extend({frame:z.number().int().min(0).max(18000)});
type ResourceRef = z.infer<typeof Ref>;
export interface MotionVisualResource {
 tenantId:string; actorId:string; resourceId:string; revision:string; capabilityId:MotionVisualCapability;
 specification:unknown; policy:unknown; lockedText:ReadonlyMap<string,unknown>; features:ReadonlySet<string>;
 reducedMotion:boolean;
 composition?: {compositionId:string; assetId:string; behaviorSpecification:unknown; targets:ReadonlyMap<string,string>};
 opticalLayerId?:string;
 opticalSupported?:boolean;
}
export type TemplateCapabilityId = 'motion.templates.list' | 'motion.templates.preview' | 'motion.templates.render';
/** Host-owned template permissions per tenant, actor, capability, templateId and catalog revision. */
export interface MotionTemplatesPort {
 authorize(ctx: MotionExecutionContext, capabilityId: TemplateCapabilityId, templateId: string, revision: string): Promise<boolean> | boolean;
}
export interface MotionPackageHost extends MotionBehaviorHost {
 resolveVisual(ctx:MotionExecutionContext,id:MotionVisualCapability,ref:ResourceRef):Promise<MotionVisualResource|undefined>;
 currentVisual(ctx:MotionExecutionContext,resource:MotionVisualResource):Promise<boolean>;
   assets?: {authority:HostAuthority; reader(ctx:MotionExecutionContext):VisualManifestReader};
  proposal?: MotionProposalPort;
  render?: MotionRenderPort;
  jobs?: MotionJobsPort;
  templates?: MotionTemplatesPort;
}
const Identity = z.strictObject({tenantId:z.string().min(1),actorId:z.string().min(1),resourceId:z.string().min(1).max(200),revision:z.string().min(1).max(200),capabilityId:z.enum(visualIds)});
function sideEffectsFor(id:string){
 if(id==='motion.assets.read')return [{kind:'read' as const,target:'visual-manifest',reversible:true}];
 if(id==='motion.jobs.read')return [{kind:'read' as const,target:'render-job',reversible:true}];
 if(id==='motion.render.request'||id==='motion.templates.render')return [{kind:'write' as const,target:'render-job-queue',reversible:false}];
 if(id==='motion.templates.list'||id==='motion.templates.preview')return [{kind:'read' as const,target:'template-catalog',reversible:true}];
 return [];
}
function contract(id:string,name:string,description:string,inputs:Record<string,unknown>,outputs:Record<string,unknown>){
 return {id,version:'1.0.0',name,description,kind:'tool' as const,inputs,outputs,preconditions:['Host resolves actor-authorized current resource revision; kernel grants execution.'],sideEffects:sideEffectsFor(id),permissions:[],risk:'low' as const,cost:{},idempotency:'idempotent' as const,retryable:false,compensatable:false,requiresApproval:false,tags:['iamotion','child-repository']};
}
const refInputs={resourceId:{type:'string',required:true},revision:{type:'string',required:true}};
const timeInputs={...refInputs,timeMs:{type:'number',required:true,min:0,max:300000}};
const frameInputs={...refInputs,frame:{type:'integer',required:true,min:0,max:18000}};
const AssetRead = z.strictObject({snapshotId:z.string().regex(/^[a-f0-9]{64}$/),binaryId:z.string().regex(/^[a-f0-9]{64}$/)});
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
 ['optical.css','Resolve optical CSS','Generate CSS from authorized optical layer and renderer policy.',refInputs,{css:{type:'object'}}],
 ['composition.bind','Bind composition behavior','Compile and bind host-authorized behavior and composition.',refInputs,{binding:{type:'object'}}],
 ['composition.sample','Sample composition frame','Recompile authorized binding and sample frame.',frameInputs,{frame:{type:'object'}}],
 ['motion.assets.read','Read visual asset metadata','Resolve approved metadata from a versioned manifest; no binary delivery.',{snapshotId:{type:'string',required:true},binaryId:{type:'string',required:true}},{asset:{type:'object'}}],
 ['motion.status','Motion status','Report package version, static integration flags and bound host ports; no network or activation.',{},{status:{type:'object'}}],
 ['motion.spec.propose','Propose motion spec','Draft a MotionSpec v1 from a host-authorised scoped brief; proposal only, never persisted.',{query:{type:'string',required:true},promptVersion:{type:'integer',required:true,enum:[1]}},{draft:{type:'object',status:'proposal_only'}}],
 ['motion.preview.request','Request visual preview','Compile an authorised visual resource and sample bounded preview frames; optional deterministic PNG images and optional raster effects chain, no network.',{capabilityId:{type:'string',required:true},resourceId:{type:'string',required:true},revision:{type:'string',required:true},samples:{type:'array',required:true,min:1,max:64},format:{type:'string',required:false,enum:['json','png']},width:{type:'integer',required:false,min:16,max:1024},height:{type:'integer',required:false,min:16,max:1024},effects:{type:'array',required:false,min:1,max:16}},{samples:{type:'array'},format:{type:'string'}}],
 ['motion.render.request','Request render job','Validate a versioned export spec against host renderer policy and dispatch to the host render port; optional raster effects chain with png format; no local render.',{spec:{type:'object',required:true},effects:{type:'array',required:false,min:1,max:16}},{jobId:{type:'string'},status:{type:'string',value:'requested'}}],
 ['motion.jobs.read','Read render job','Read a render job record from the host job port; read only.',{jobId:{type:'string',required:true}},{job:{type:'object'}}],
 ['motion.templates.list','List motion templates','Return the versioned machine-readable template catalog: ids, natural-language descriptions, activation examples, bounded editable params, defaults, default effects and operations used.',{},{templates:{type:'array'},catalogVersion:{type:'string'},receipt:{type:'object'}}],
 ['motion.templates.preview','Preview template scene','Validate an interpreted intent against a granted template and sample bounded rendered frames; optional deterministic PNG images with the resolved effect chain, no network.',{intent:{type:'object',required:true},samples:{type:'array',required:true,min:1,max:64},format:{type:'string',required:false,enum:['json','png']},width:{type:'integer',required:false,min:16,max:1024},height:{type:'integer',required:false,min:16,max:1024}},{samples:{type:'array'},format:{type:'string'},receipt:{type:'object'}}],
 ['motion.templates.render','Render template scene','Validate an interpreted intent, compile the real composed scene and dispatch a PNG or SVG job to the host render queue; mp4, webm and webp are prepared and rejected until implemented.',{intent:{type:'object',required:true},width:{type:'integer',required:false,min:16,max:4096},height:{type:'integer',required:false,min:16,max:4096},alpha:{type:'boolean',required:false},byteBudget:{type:'integer',required:false,min:1},atTimeMs:{type:'number',required:false,min:0,max:300000}},{jobId:{type:'string'},status:{type:'string',value:'requested'},receipt:{type:'object'}}],
] as const;
export function buildMotionPackageManifest(){
 return {packageName:'@agntia/motion',version:MOTION_PACKAGE_VERSION,contractVersion:1 as const,origin:'agntia-iamotion',capabilities:rows.map(([id,name,description,inputs,outputs])=>contract(id,name,description,structuredClone(inputs),structuredClone(outputs)))};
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
const previewIds = ['aesthetic.sample','cinematic.frame','spatial.sample','spatial.gradient','composition.sample'] as const;
const PreviewSample = z.union([
 z.strictObject({timeMs:z.number().finite().min(0).max(300000)}),
 z.strictObject({frame:z.number().int().min(0).max(18000)}),
]);
const PreviewInput = z.strictObject({
 capabilityId:z.enum(previewIds), resourceId:z.string().min(1).max(200), revision:z.string().min(1).max(200),
 samples:z.array(PreviewSample).min(1).max(64),
 format:z.enum(['json','png']).default('json'),
 width:z.number().int().min(16).max(1024).optional(),
 height:z.number().int().min(16).max(1024).optional(),
 effects:z.array(z.unknown()).max(16).optional(),
});
type ExecutorResult = {output:unknown;outcome:'confirmed'|'accepted';externalRef?:string};
export function createIAMotionCapabilityPackage(host:MotionPackageHost){
 const capabilityIds = rows.map(row=>row[0]);
 const executors:Record<string,(raw:unknown,ctx:MotionExecutionContext)=>Promise<ExecutorResult>>={
  [MOTION_BEHAVIOR_COMPILE]:createMotionBehaviorExecutor(host),
  'motion.status':createMotionStatusExecutor(host,{version:MOTION_PACKAGE_VERSION,capabilities:capabilityIds}),
  'motion.spec.propose':createMotionProposalExecutor(host),
  'motion.render.request':createMotionRenderExecutor(host),
  'motion.jobs.read':createMotionJobsExecutor(host),
  'motion.templates.list':createMotionTemplatesListExecutor(host),
  'motion.templates.preview':createMotionTemplatePreviewExecutor(host),
  'motion.templates.render':createMotionTemplateRenderExecutor(host),
 };
 for(const id of visualIds) executors[id]=async(raw,ctx)=>{
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId.trim()||!ctx.actorId.trim()||!ctx.idempotencyKey.trim())throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  const input=id==='cinematic.frame'||id==='composition.sample'?Frame.parse(raw):id==='aesthetic.sample'||id==='spatial.sample'||id==='spatial.gradient'?Time.parse(raw):Ref.parse(raw);
  const ref={resourceId:input.resourceId,revision:input.revision};
  const source=await host.resolveVisual(ctx,id,ref);
  if(!source)throw Error('IAMOTION_RESOURCE_DENIED');
  const resource=structuredClone(source);
  const identity=Identity.parse({tenantId:resource.tenantId,actorId:resource.actorId,resourceId:resource.resourceId,revision:resource.revision,capabilityId:resource.capabilityId});
  if(identity.tenantId!==ctx.tenantId||identity.actorId!==ctx.actorId||identity.resourceId!==ref.resourceId||identity.revision!==ref.revision||identity.capabilityId!==id||typeof resource.reducedMotion!=='boolean')throw Error('IAMOTION_RESOURCE_DENIED');
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_DENIED');
  ctx.signal.throwIfAborted();
  let output:unknown;
  let dependency:MotionAuthorizedAsset|undefined;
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
   case 'optical.css':{
    if(typeof resource.opticalLayerId!=='string'||typeof resource.opticalSupported!=='boolean')throw Error('IAMOTION_OPTICAL_POLICY_INVALID');
    const pose=resolveOpticalLayers(resource.specification,withReducedMotion(resource.policy,resource.reducedMotion)).find(p=>p.id===resource.opticalLayerId);
    if(!pose||!pose.readable)throw Error('IAMOTION_OPTICAL_LAYER_DENIED');
    output=opticalCss(pose,resource.opticalSupported);break;
   }
   case 'composition.bind':
   case 'composition.sample':{
    const c=resource.composition;
    if(!c||!(c.targets instanceof Map))throw Error('IAMOTION_COMPOSITION_POLICY_INVALID');
    const compiled=await compileAuthorizedBehavior(host,{assetId:c.assetId,specification:c.behaviorSpecification},ctx);
    dependency=compiled.asset;
    const binding=bindCompositionBehaviors(resource.specification,c.compositionId,compiled.timeline,c.targets);
    if(!binding.ok)throw Error('IAMOTION_COMPOSITION_REJECTED');
    output=id==='composition.bind'?binding:sampleCompositionFrame(binding,Frame.parse(raw).frame,resource.reducedMotion);break;
   }
  }
  ctx.signal.throwIfAborted();
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_REVOKED');
  ctx.signal.throwIfAborted();
  if(dependency&&!await host.current(ctx,structuredClone(dependency)))throw Error('IAMOTION_ASSET_REVOKED');
  ctx.signal.throwIfAborted();
  return {outcome:'confirmed',output:jsonOutput(output)};
 };
 executors['motion.assets.read']=async(raw,ctx)=>{
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId.trim()||!ctx.actorId.trim()||!ctx.idempotencyKey.trim())throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  const input=AssetRead.parse(raw);
  if(!host.assets)throw Error('IAMOTION_ASSET_PORT_UNAVAILABLE');
  const identity={tenantId:ctx.tenantId,actorId:ctx.actorId,correlationId:ctx.idempotencyKey};
  const reader=host.assets.reader(ctx);
  const result=await readVisualAsset(input,identity,host.assets.authority,reader);
  ctx.signal.throwIfAborted();
  if(result.status!=='available')throw Error('IAMOTION_ASSET_'+result.status.toUpperCase());
  if(!await reader.isAssetReadable({tenantId:ctx.tenantId,binaryId:input.binaryId})||!await host.assets.authority.authorize(identity,'motion.assets.read'))throw Error('IAMOTION_ASSET_REVOKED');
  ctx.signal.throwIfAborted();
  return {outcome:'confirmed',output:result};
 };
 executors['motion.preview.request']=async(raw,ctx)=>{
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId?.trim()||!ctx.actorId?.trim()||!ctx.idempotencyKey?.trim())throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  const input=PreviewInput.parse(raw);
  const id=input.capabilityId, ref={resourceId:input.resourceId,revision:input.revision};
  const source=await host.resolveVisual(ctx,id,ref);
  if(!source)throw Error('IAMOTION_RESOURCE_DENIED');
  const resource=structuredClone(source);
  const identity=Identity.parse({tenantId:resource.tenantId,actorId:resource.actorId,resourceId:resource.resourceId,revision:resource.revision,capabilityId:resource.capabilityId});
  if(identity.tenantId!==ctx.tenantId||identity.actorId!==ctx.actorId||identity.resourceId!==ref.resourceId||identity.revision!==ref.revision||identity.capabilityId!==id||typeof resource.reducedMotion!=='boolean')throw Error('IAMOTION_RESOURCE_DENIED');
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_DENIED');
  ctx.signal.throwIfAborted();
  let previewEffects: EffectStep[] | undefined;
  if(input.effects!==undefined){
   const chain=EffectChainSchema.safeParse({schemaVersion:1,steps:input.effects});
   if(!chain.success)throw Error('IAMOTION_PREVIEW_EFFECTS_INVALID: cadena de efectos inválida');
   if(input.format!=='png')throw Error('IAMOTION_PREVIEW_EFFECTS_REQUIRE_PNG: los efectos de raster necesitan format png');
   previewEffects=chain.data.steps as EffectStep[];
  }
  const timeBased=id==='aesthetic.sample'||id==='spatial.sample'||id==='spatial.gradient';
  for(const sample of input.samples)if(timeBased?!('timeMs' in sample):!('frame' in sample))throw Error('IAMOTION_PREVIEW_SAMPLE_INVALID');
  let dependency:MotionAuthorizedAsset|undefined;
  let frames:unknown[];
  if(id==='aesthetic.sample'){
   const plan=compileAestheticScene(resource.specification,scenePolicy(resource.policy,resource.reducedMotion),resource.lockedText,resource.features);
   frames=input.samples.map(sample=>{const timeMs=(sample as {timeMs:number}).timeMs;return {timeMs,value:sampleAestheticScene(plan,timeMs)};});
  }else if(id==='cinematic.frame'){
   const plan=compileCinematicSequence(resource.specification,scenePolicy(resource.policy,resource.reducedMotion),resource.lockedText,resource.features);
   frames=input.samples.map(sample=>{const frame=(sample as {frame:number}).frame;return {frame,value:sampleCinematicFrame(plan,frame)};});
  }else if(id==='spatial.sample'){
   const spec=withReducedMotion(resource.specification,resource.reducedMotion);
   frames=input.samples.map(sample=>{const timeMs=(sample as {timeMs:number}).timeMs;return {timeMs,value:sampleSpatialChoreography(spec,timeMs)};});
  }else if(id==='spatial.gradient'){
   const spec=withReducedMotion(resource.specification,resource.reducedMotion);
   frames=input.samples.map(sample=>{const timeMs=(sample as {timeMs:number}).timeMs;return {timeMs,value:sampleLivingGradient(spec,timeMs)};});
  }else{
   const c=resource.composition;
   if(!c||!(c.targets instanceof Map))throw Error('IAMOTION_COMPOSITION_POLICY_INVALID');
   const compiled=await compileAuthorizedBehavior(host,{assetId:c.assetId,specification:c.behaviorSpecification},ctx);
   dependency=compiled.asset;
   const binding=bindCompositionBehaviors(resource.specification,c.compositionId,compiled.timeline,c.targets);
   if(!binding.ok)throw Error('IAMOTION_COMPOSITION_REJECTED');
   frames=input.samples.map(sample=>{const frame=(sample as {frame:number}).frame;return {frame,value:sampleCompositionFrame(binding,frame,resource.reducedMotion)};});
  }
  ctx.signal.throwIfAborted();
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_REVOKED');
  ctx.signal.throwIfAborted();
  if(dependency&&!await host.current(ctx,structuredClone(dependency)))throw Error('IAMOTION_ASSET_REVOKED');
  ctx.signal.throwIfAborted();
  if(input.format==='png'){
   if(input.samples.length>4)throw Error('IAMOTION_PREVIEW_IMAGE_BUDGET');
   const width=input.width??256, height=input.height??144;
   if(width*height*input.samples.length>262144)throw Error('IAMOTION_PREVIEW_IMAGE_BUDGET');
   for(const frame of frames as Array<{value:unknown;image?:unknown}>){
    let image=rasterizePreviewValue(id,frame.value,width,height);
    if(previewEffects)image=applyEffectChain(image,{schemaVersion:1,steps:previewEffects});
    const png=encodePng(image.width,image.height,image.rgba);
    frame.image={mime:'image/png',width:image.width,height:image.height,bytes:png.length,sha256:await sha256Hex(png),base64:encodeBase64(png)};
    ctx.signal.throwIfAborted();
   }
  }
  return {outcome:'confirmed',output:jsonOutput({schemaVersion:1,format:input.format,capabilityId:id,resourceId:ref.resourceId,revision:ref.revision,reducedMotion:resource.reducedMotion,...(previewEffects?{effects:previewEffects.map(step=>step.id)}:{}),samples:frames})};
 };
 return {manifest:buildMotionPackageManifest(),executors};
}
