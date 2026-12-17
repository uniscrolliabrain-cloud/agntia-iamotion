import { z } from 'zod';
import { createMotionBehaviorExecutor, MOTION_BEHAVIOR_COMPILE, type MotionBehaviorHost, type MotionExecutionContext } from './behavior-executor.js';
import { compileAestheticScene, sampleAestheticScene } from '../factory/graphics/aesthetic-runtime.js';
import { compileCinematicSequence, sampleCinematicFrame } from '../factory/graphics/cinematic-sequence.js';
import { compileSpatialChoreography, sampleSpatialChoreography, sampleLivingGradient } from '../factory/graphics/spatial-choreography.js';
import { resolveOpticalLayers, opticalCss } from '../factory/materials/optical-layer.js';

import { bindCompositionBehaviors, sampleCompositionFrame } from '../factory/graphics/behavior-tracks.js';
import { readVisualAsset, type VisualManifestReader } from './visual-library.js';
import type { HostAuthority } from '../integration/host.js';
import { buildMotionEvidence, withMotionEvidence, boundedMotionJsonOutput, MotionSeedSchema, type MotionEvidenceOutput } from './evidence.js';
import { createMotionLifecycleExecutors, type MotionSessionStorePort, type MotionJobsPort, type MotionStatusInfo } from './lifecycle-executors.js';
import {
 parseMotionVisualSpec, type MotionFeature,
 type AestheticSpecification, type AestheticPolicy,
 type CinematicSpecification, type CinematicPolicy,
 type SpatialChoreographySpecification, type LivingGradientSpecification, type SpatialPolicy,
 type OpticalSpecification, type OpticalPolicyType,
 type CompositionSpecification, type CompositionPolicy, type BehaviorSpecification,
} from './visual-specs.js';
import type { GraphicsText } from '../factory/graphics/text.js';
import { motionEngineCapabilityIds, type MotionEnginePort } from './engine-core.js';
import { createBehaviorEngineExecutors } from './engine-behavior.js';
import { createParticleEngineExecutors } from './engine-particles.js';
import { createGraphicsEngineExecutors } from './engine-graphics.js';
import { createMaterialsSpatialEngineExecutors } from './engine-materials-spatial.js';
import { createAssetsBlenderEngineExecutors } from './engine-assets-blender.js';
import { createMotionFilterExecutors, motionFilterCapabilityIds, type MotionFilterPort } from './filter-executors.js';

export const MOTION_PACKAGE_VERSION = '0.0.1-alpha.4';
const visualIds = ['aesthetic.scene','aesthetic.sample','cinematic.sequence','cinematic.frame','spatial.compile','spatial.sample','spatial.gradient','optical.resolve','optical.css','composition.bind','composition.sample'] as const;
export type MotionVisualCapability = typeof visualIds[number];
const Ref = z.strictObject({resourceId:z.string().min(1).max(200),revision:z.string().min(1).max(200),seed:MotionSeedSchema.optional()});
const Time = Ref.extend({timeMs:z.number().finite().min(0).max(300000)});
const Frame = Ref.extend({frame:z.number().int().min(0).max(18000)});
type ResourceRef = z.infer<typeof Ref>;
interface MotionVisualResourceBase {
 tenantId:string; actorId:string; resourceId:string; revision:string;
 lockedText:ReadonlyMap<string,GraphicsText>; features:ReadonlySet<MotionFeature>;
 reducedMotion:boolean;
}
/**
 * Host-boundary resource, typed per family (Ola 1 H2): specification/policy
 * are the versioned schemas in visual-specs.ts, not unknown. The executor
 * still parses them at runtime, so a JS host or a stale TS host fails closed
 * with the engine's own ZodError instead of reaching the engine untyped.
 */
export type MotionVisualResource = MotionVisualResourceBase & (
 | {capabilityId:'aesthetic.scene'|'aesthetic.sample';
    specification:AestheticSpecification; policy:AestheticPolicy}
 | {capabilityId:'cinematic.sequence'|'cinematic.frame';
    specification:CinematicSpecification; policy:CinematicPolicy}
 | {capabilityId:'spatial.compile'|'spatial.sample';
    specification:SpatialChoreographySpecification; policy:SpatialPolicy}
 | {capabilityId:'spatial.gradient';
    specification:LivingGradientSpecification; policy:SpatialPolicy}
 | {capabilityId:'optical.resolve'|'optical.css';
    specification:OpticalSpecification; policy:OpticalPolicyType;
    opticalLayerId?:string; opticalSupported?:boolean}
 | {capabilityId:'composition.bind'|'composition.sample';
    specification:CompositionSpecification; policy:CompositionPolicy;
    composition?: {compositionId:string; assetId:string;
     behaviorSpecification:BehaviorSpecification; targets:ReadonlyMap<string,string>}}
);
export interface MotionPackageHost extends MotionBehaviorHost {
 resolveVisual(ctx:MotionExecutionContext,id:MotionVisualCapability,ref:ResourceRef):Promise<MotionVisualResource|undefined>;
 currentVisual(ctx:MotionExecutionContext,resource:MotionVisualResource):Promise<boolean>;
 assets?: {authority:HostAuthority; reader(ctx:MotionExecutionContext):VisualManifestReader};
 /** Ola 2 optional ports; absent means the operation denies closed. The
  * parent owns session persistence and the job lifecycle/queue/approvals. */
 sessions?: MotionSessionStorePort;
 jobs?: MotionJobsPort;
 /** Ola 3 optional port for the 23 engine wrappers; absent denies closed. */
 engines?: MotionEnginePort;
 /** Ola 4 optional port for filter.apply/chain/preview; absent denies. */
 filters?: MotionFilterPort;
}
const Identity = z.strictObject({tenantId:z.string().min(1),actorId:z.string().min(1),resourceId:z.string().min(1).max(200),revision:z.string().min(1).max(200),capabilityId:z.enum(visualIds)});
const noSeedIds=new Set(['motion.assets.read','motion.status','motion.jobs.read']);
// Honest effect declaration per operation (Ola 2): session/preview/render
// write only through host ports the parent owns; status/propose have no
// effect and grant no authority. Render requires parent approval.
const contractEffects:Record<string,{sideEffects:{kind:string;target:string;reversible:boolean}[];requiresApproval?:boolean;precondition?:string;hostPort:string;effect:string}> = {
 'motion.behavior.compile':{sideEffects:[],hostPort:'asset',effect:'none'},
 'motion.assets.read':{sideEffects:[{kind:'read',target:'visual-manifest',reversible:true}],hostPort:'assets',effect:'read'},
 'aesthetic.session':{sideEffects:[{kind:'write',target:'host-session-store',reversible:true}],precondition:'Host session store port configured; without it the operation denies closed.',hostPort:'sessions+visual',effect:'host-delegated'},
 'motion.status':{sideEffects:[],precondition:'Principal context only; grants no authority and reads no tenant data.',hostPort:'none',effect:'none'},
 'motion.spec.propose':{sideEffects:[],precondition:'Host resolves actor-authorized current resource revision; proposal is validated only, never stored or applied.',hostPort:'visual',effect:'none'},
 'motion.preview.request':{sideEffects:[{kind:'write',target:'host-job-queue',reversible:true}],precondition:'Host jobs port configured; parent runtime owns queue, approval, retries and artifacts.',hostPort:'jobs+visual',effect:'host-delegated'},
 'motion.render.request':{sideEffects:[{kind:'write',target:'host-job-queue',reversible:false}],requiresApproval:true,precondition:'Host jobs port configured; parent runtime owns queue, approval, retries and artifacts.',hostPort:'jobs+visual',effect:'host-delegated'},
 'motion.jobs.read':{sideEffects:[{kind:'read',target:'host-job-queue',reversible:true}],precondition:'Host jobs port configured; reads the parent job record only.',hostPort:'jobs',effect:'read'},
};
// Ola 3: every engine wrapper is pure in the child (state travels in/out
// through the host resource/result, measurement/data/index authority is
// host-side); read-effect only where the engine reads host data/indexes.
const engineReadIds=new Set(['graphics.data.bars','analytics.sculpture.prepare','assets.retrieve.scoped','assets.brief.build']);
for(const id of motionEngineCapabilityIds){
 const read=engineReadIds.has(id);
 contractEffects[id]={sideEffects:read?[{kind:'read',target:'host-engine-resource',reversible:true}]:[],
  precondition:'Host engines port resolves actor-authorized current resource revision with typed specification; without it the operation denies closed.',
  hostPort:'engines',effect:read?'read':'none'};
}
for(const id of motionFilterCapabilityIds){
 contractEffects[id]={sideEffects:[],
  precondition:'Host filters port resolves actor-authorized current resource revision with typed filter specification and policy; without it the operation denies closed. Declared non-frame filters deny as not implemented.',
  hostPort:'filters',effect:'none'};
}
function contract(id:string,name:string,description:string,inputs:Record<string,unknown>,outputs:Record<string,unknown>){
 const declaredInputs=noSeedIds.has(id)?inputs:{...inputs,seed:{type:'string|integer',required:false,maxLength:128}};
 // Real shape (P3): output={result,evidence}; result is the untouched
 // engine output described by `outputs`, evidence is inside output because
 // the parent result type has no independent evidence field.
 const declaredOutputs={
  result:{required:true,description:'Untouched engine result',properties:outputs},
  evidence:{type:'object',required:true,schemaVersion:1,
   fields:['candidateId','seed','specDigest','metrics','violations']},
 };
 const fx=contractEffects[id];
 return {id,version:'1.0.0',name,description,kind:'tool' as const,inputs:declaredInputs,outputs:declaredOutputs,preconditions:[fx?.precondition??'Host resolves actor-authorized current resource revision; kernel grants execution.'],sideEffects:fx?.sideEffects??[],permissions:[],risk:'low' as const,cost:{},idempotency:'idempotent' as const,retryable:false,compensatable:false,requiresApproval:fx?.requiresApproval??false,tags:['iamotion','child-repository']};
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
 ['aesthetic.session','Aesthetic session lifecycle','Create/read/close a pure referenced aesthetic session state through the host store port; no child persistence or adapter.',{action:{type:'string',required:true,enum:['create','read','close']},kind:{type:'string',required:false,enum:['scene','film']},resourceId:{type:'string',required:false},revision:{type:'string',required:false},sessionId:{type:'string',required:false},expectedStateRevision:{type:'integer',required:false}},{session:{type:'object',status:'open|closed'}}],
 ['motion.status','Motion package status','Report package version, operations, maturity and configured host ports; no authority.',{},{operations:{type:'array'},hostPorts:{type:'object'}}],
 ['motion.spec.propose','Propose visual specification','Validate a proposed specification against the typed family schema and host policy; no effect, returns digest and violations.',{capabilityId:{type:'string',required:true},resourceId:{type:'string',required:true},revision:{type:'string',required:true},specification:{type:'object',required:true}},{valid:{type:'boolean'},specDigest:{type:'string'},violations:{type:'array'}}],
 ['motion.preview.request','Request preview job','Prepare and validate a single-frame preview request and delegate it to the host jobs port; no child queue or renderer.',{capabilityId:{type:'string',required:true},resourceId:{type:'string',required:true},revision:{type:'string',required:true},format:{type:'string',required:true,enum:['png','webp']},width:{type:'integer',required:true,min:16,max:4096},height:{type:'integer',required:true,min:16,max:4096},frame:{type:'integer',required:false,min:0,max:18000},timeMs:{type:'number',required:false,min:0,max:300000}},{job:{type:'object',status:'host-delegated'}}],
 ['motion.render.request','Request render job','Prepare and validate a render request with frame/pixel budgets and delegate it to the host jobs port; parent owns approval, queue and retries.',{capabilityId:{type:'string',required:true},resourceId:{type:'string',required:true},revision:{type:'string',required:true},format:{type:'string',required:true,enum:['mp4','webm','webp']},width:{type:'integer',required:true,min:16,max:4096},height:{type:'integer',required:true,min:16,max:4096},fps:{type:'integer',required:true,enum:[24,25,30,60]}},{job:{type:'object',status:'host-delegated'}}],
 ['motion.jobs.read','Read motion job','Read a parent-owned preview/render job record through the host jobs port; artifact refs only.',{jobId:{type:'string',required:true}},{job:{type:'object'}}],
 ['motion.behavior.sample','Sample behavior timeline','Sample a host-authorized compiled timeline at time with host reduced-motion; no recompile.',timeInputs,{channels:{type:'array'}}],
 ['motion.behavior.expand','Expand behavior primitive','Expand host primitive request at bounded intensity against host asset context; validation verdict is the result, nothing applied.',{...refInputs,intensity:{type:'number',required:false,min:0,max:1}},{validation:{type:'object',status:'proposed'}}],
 ['motion.document.edit','Edit motion document','Apply edit/replace/undo/redo/snapshot to host document+history and return next state; child persists nothing, host decides storage.',{...refInputs,action:{type:'string',required:true,enum:['edit','replace','undo','redo','snapshot']},expectedRevision:{type:'integer',required:true,min:0},edits:{type:'array',required:false},composition:{type:'object',required:false}},{document:{type:'object'},history:{type:'object'}}],
 ['aesthetic.techniques.retrieve','Retrieve aesthetic techniques','Retrieve techniques matching query within host-granted features only.',{...refInputs,query:{type:'string',required:true,maxLength:512}},{techniques:{type:'array',status:'experimental'}}],
 ['particles.recipe.compile','Compile particle recipe','Compile host recipe by id within host renderer capabilities; unknown/unsupported is a verdict result.',{...refInputs,recipeId:{type:'string',required:true}},{recipe:{type:'object'}}],
 ['particles.field.simulate','Simulate particle field','Advance host field from its checkpoint by bounded ticks and return sample plus next checkpoint for host persistence; host reduced-motion freezes ticks.',{...refInputs,ticks:{type:'integer',required:true,min:0,max:4096},pointer:{type:'object',required:false}},{particles:{type:'array'},checkpoint:{type:'object'}}],
 ['particles.organic.field','Sample organic field','Pure function of host seed/targets: recompute from origin for bounded ticks and return positions; engine has no checkpoint, so no resumable session is claimed.',{...refInputs,ticks:{type:'integer',required:true,min:0,max:2400},assembly:{type:'number',required:true,min:0,max:1},pointer:{type:'object',required:false}},{positions:{type:'array'}}],
 ['graphics.layout.resolve','Resolve graphics layout','Resolve host layout using host measure callback; DOM/font measurement stays host-side.',refInputs,{layout:{type:'object'}}],
 ['graphics.text.prepare','Prepare graphics text','Prepare host locked text grapheme-safe with validated spans.',refInputs,{text:{type:'object'}}],
 ['graphics.data.bars','Prepare bar chart data','Read host-authorized dataset through host reader and prepare exact bars; scope denial throws.',refInputs,{chart:{type:'object'}}],
 ['editorial.compile','Compile editorial motion','Compile editorial choreography over host locked text.',refInputs,{plan:{type:'object'}}],
 ['editorial.sample','Sample editorial motion','Recompile host editorial plan and sample at time with host reduced-motion.',timeInputs,{groups:{type:'array'}}],
 ['analytics.sculpture.prepare','Prepare analytics sculpture','Read host-authorized dataset through host reader and prepare exact sculpture marks; scope denial throws.',refInputs,{sculpture:{type:'object'}}],
 ['surface.resolve','Resolve surface pose','Resolve surface target/sampled pose and CSS from host policy with host reduced-motion.',{...refInputs,stage:{type:'integer',required:true,min:0,max:3},elapsedMs:{type:'number',required:false,min:0},durationMs:{type:'number',required:false,min:0,max:1000}},{pose:{type:'object'},css:{type:'object'}}],
 ['ambient.sample','Sample ambient field','Sample and optionally blend host ambient fields at time, with CSS; host reduced-motion freezes drift.',{...refInputs,timeMs:{type:'number',required:true,min:0,max:300000},blendProgress:{type:'number',required:false,min:0,max:1}},{frame:{type:'object'},css:{type:'string'}}],
 ['spatial.view.compile','Compile spatial view','Compile host spatial view against host scope/reference authority and previous layout revision.',refInputs,{world:{type:'object'}}],
 ['spatial.camera.navigate','Navigate spatial camera','Bookmark and interpolate camera by semantic focus over host spatial view with host reduced-motion.',{...refInputs,focus:{type:'object',required:true},progress:{type:'number',required:false,min:0,max:1}},{pose:{type:'object'}}],
 ['spatial.tiles.layout','Layout spatial tiles','Layout host tiles and optionally sample the pure transition from host previous poses at time.',{...refInputs,timeMs:{type:'number',required:false,min:0},durationMs:{type:'number',required:false,min:120,max:1200},staggerMs:{type:'number',required:false,min:0,max:100}},{poses:{type:'array'}}],
 ['assets.retrieve.scoped','Retrieve scoped assets','Lexical or host-vector hybrid retrieval over host cards within authorized scope only; scope denial throws, index built per call and discarded.',{...refInputs,query:{type:'string',required:true,maxLength:512},limit:{type:'integer',required:false,min:1,max:50}},{hits:{type:'array'}}],
 ['assets.brief.build','Build scoped visual brief','Build evidence-bounded visual brief from host cards within authorized scope and character budget; scope denial throws.',{...refInputs,query:{type:'string',required:true,maxLength:512}},{brief:{type:'object'}}],
 ['assets.rag.compile','Compile RAG cards','Compile host approved sources/evidence into RAG cards with digests, changed and tombstones within authorized scope.',refInputs,{cards:{type:'array'},tombstones:{type:'array'}}],
 ['blender.recipe.validate','Validate Blender recipe','Validate host reconstruction recipe against host authorized assets only; no Blender process is spawned.',refInputs,{validation:{type:'object',status:'proposed'}}],
 ['blender.sculpture.compile','Compile sculpture recipe','Validate and compile host sculpture recipe; no Blender process is spawned.',refInputs,{recipe:{type:'object'}}],
 ['filter.apply','Apply visual filter','Apply one catalog filter node from the host specification to the host frame; declared non-frame filters deny closed.',{...refInputs,timeMs:{type:'number',required:false,min:0,max:300000}},{frame:{type:'object'},checksum:{type:'string'}}],
 ['filter.chain','Apply filter chain/graph','Execute the typed filter chain/graph from the host specification with signal compatibility and node/memory/perf budgets.',{...refInputs,timeMs:{type:'number',required:false,min:0,max:300000}},{frame:{type:'object'},checksum:{type:'string'},nodeChecksums:{type:'array'}}],
 ['filter.preview','Preview filter chain','Execute the host filter graph on a downscaled frame for preview; same validation and budgets.',{...refInputs,timeMs:{type:'number',required:false,min:0,max:300000},maxDimension:{type:'integer',required:false,min:8,max:1024}},{frame:{type:'object'},checksum:{type:'string'},previewScale:{type:'number'}}],
] as const;
export function buildMotionPackageManifest(){
 return {packageName:'@agntia/motion',version:MOTION_PACKAGE_VERSION,contractVersion:1 as const,origin:'agntia-iamotion',capabilities:rows.map(([id,name,description,inputs,outputs])=>contract(id,name,description,inputs,outputs))};
}
function motionStatusInfo(host:MotionPackageHost):MotionStatusInfo{
 return {packageName:'@agntia/motion',version:MOTION_PACKAGE_VERSION,contractVersion:1,
  operations:rows.map(([id])=>({id,version:'1.0.0',maturity:'implemented',
   hostPort:contractEffects[id]?.hostPort??'visual',
   effect:contractEffects[id]?.effect??'none',
   requiresApproval:contractEffects[id]?.requiresApproval??false})),
  hostPorts:{
   asset:typeof host.resolveAsset==='function'&&typeof host.current==='function',
   visual:typeof host.resolveVisual==='function'&&typeof host.currentVisual==='function',
   assets:host.assets!==undefined,sessions:host.sessions!==undefined,
   jobs:host.jobs!==undefined,engines:host.engines!==undefined,
   filters:host.filters!==undefined}};
}
export function createIAMotionCapabilityPackage(host:MotionPackageHost){
 const executors:Record<string,(raw:unknown,ctx:MotionExecutionContext)=>Promise<{output:MotionEvidenceOutput;outcome:'confirmed'}>>={
  [MOTION_BEHAVIOR_COMPILE]:createMotionBehaviorExecutor(host)
 };
 // Governed visual authorization shared by the 11 visual operations and
 // Ola 2: host resolves, identity is checked against ctx+ref, currency is
 // verified before use and revalidatable after, spec/policy are parsed with
 // the typed family schemas. A missing visual port denies closed with a
 // code instead of a TypeError from an unconfigured JS host.
 const authorizeVisual=async(ctx:MotionExecutionContext,id:MotionVisualCapability,ref:{resourceId:string;revision:string})=>{
  if(typeof host.resolveVisual!=='function'||typeof host.currentVisual!=='function')throw Error('IAMOTION_VISUAL_PORT_UNAVAILABLE');
  const source=await host.resolveVisual(ctx,id,ref);
  if(!source)throw Error('IAMOTION_RESOURCE_DENIED');
  const resource=structuredClone(source);
  const identity=Identity.parse({tenantId:resource.tenantId,actorId:resource.actorId,resourceId:resource.resourceId,revision:resource.revision,capabilityId:resource.capabilityId});
  if(identity.tenantId!==ctx.tenantId||identity.actorId!==ctx.actorId||identity.resourceId!==ref.resourceId||identity.revision!==ref.revision||identity.capabilityId!==id||typeof resource.reducedMotion!=='boolean')throw Error('IAMOTION_RESOURCE_DENIED');
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_DENIED');
  ctx.signal.throwIfAborted();
  const compositionBehavior=resource.capabilityId==='composition.bind'||resource.capabilityId==='composition.sample'
   ? resource.composition?.behaviorSpecification : undefined;
  const parsed=parseMotionVisualSpec(id,resource.specification,resource.policy,compositionBehavior);
  return {resource,parsed,auth:{capabilityId:id,resourceId:ref.resourceId,revision:ref.revision,
   specification:parsed.specification,policy:parsed.policy,digestInput:parsed.digestInput,
   reducedMotion:resource.reducedMotion,
   revalidate:async()=>host.currentVisual(ctx,structuredClone(resource))}};
 };
 for(const id of visualIds) executors[id]=async(raw,ctx)=>{
  ctx.signal.throwIfAborted();
  if(!ctx.tenantId.trim()||!ctx.actorId.trim()||!ctx.idempotencyKey.trim())throw Error('IAMOTION_PRINCIPAL_REQUIRED');
  const input=id==='cinematic.frame'||id==='composition.sample'?Frame.parse(raw):id==='aesthetic.sample'||id==='spatial.sample'||id==='spatial.gradient'?Time.parse(raw):Ref.parse(raw);
  const ref={resourceId:input.resourceId,revision:input.revision};
  const {resource,parsed}=await authorizeVisual(ctx,id,ref);
  const specification=parsed.specification as never;
  const scenePolicy=():AestheticPolicy=>{
   const policy=parsed.policy as AestheticPolicy;
   return {...policy,surface:{...policy.surface,
    reducedMotion:resource.reducedMotion||policy.surface.reducedMotion}};
  };
  const spatialSpec=()=>{
   const spec=parsed.specification as {reducedMotion:boolean};
   return {...spec,reducedMotion:resource.reducedMotion||spec.reducedMotion};
  };
  const opticalPolicy=():OpticalPolicyType=>{
   const policy=parsed.policy as OpticalPolicyType;
   return {...policy,reducedMotion:resource.reducedMotion||policy.reducedMotion};
  };
  let output:unknown;
  const time=Time.safeParse(raw);
  switch(id){
   case 'aesthetic.scene':output=compileAestheticScene(specification,scenePolicy(),resource.lockedText,resource.features);break;
   case 'aesthetic.sample':output=sampleAestheticScene(compileAestheticScene(specification,scenePolicy(),resource.lockedText,resource.features),time.success?time.data.timeMs:0);break;
   case 'cinematic.sequence':output=compileCinematicSequence(specification,scenePolicy(),resource.lockedText,resource.features);break;
   case 'cinematic.frame':output=sampleCinematicFrame(compileCinematicSequence(specification,scenePolicy(),resource.lockedText,resource.features),Frame.parse(raw).frame);break;
   case 'spatial.compile':output=compileSpatialChoreography(spatialSpec());break;
   case 'spatial.sample':output=sampleSpatialChoreography(spatialSpec(),time.success?time.data.timeMs:0);break;
   case 'spatial.gradient':output=sampleLivingGradient(spatialSpec(),time.success?time.data.timeMs:0);break;
   case 'optical.resolve':output=resolveOpticalLayers(specification,opticalPolicy());break;
   case 'optical.css':{
    if(resource.capabilityId!=='optical.css'||typeof resource.opticalLayerId!=='string'||typeof resource.opticalSupported!=='boolean')throw Error('IAMOTION_OPTICAL_POLICY_INVALID');
    const pose=resolveOpticalLayers(specification,opticalPolicy()).find(p=>p.id===resource.opticalLayerId);
    if(!pose||!pose.readable)throw Error('IAMOTION_OPTICAL_LAYER_DENIED');
    output=opticalCss(pose,resource.opticalSupported);break;
   }
   case 'composition.bind':
   case 'composition.sample':{
    const c=resource.capabilityId==='composition.bind'||resource.capabilityId==='composition.sample'
     ? resource.composition : undefined;
    if(!c||!(c.targets instanceof Map))throw Error('IAMOTION_COMPOSITION_POLICY_INVALID');
    const compiled=await createMotionBehaviorExecutor(host)({assetId:c.assetId,specification:c.behaviorSpecification,seed:input.seed},ctx);
    const binding=bindCompositionBehaviors(specification,c.compositionId,compiled.output.result,c.targets);
    if(!binding.ok)throw Error('IAMOTION_COMPOSITION_REJECTED');
    output=id==='composition.bind'?binding:sampleCompositionFrame(binding,Frame.parse(raw).frame,resource.reducedMotion);break;
   }
  }
  ctx.signal.throwIfAborted();
  if(!await host.currentVisual(ctx,structuredClone(resource)))throw Error('IAMOTION_RESOURCE_REVOKED');
  ctx.signal.throwIfAborted();
  const bounded=boundedMotionJsonOutput(output);
  return {outcome:'confirmed',output:withMotionEvidence(bounded,buildMotionEvidence({capabilityId:id,resourceId:ref.resourceId,revision:ref.revision,seed:input.seed,output:bounded,spec:parsed.digestInput}))};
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
  return {outcome:'confirmed',output:withMotionEvidence(result,buildMotionEvidence({capabilityId:'motion.assets.read',resourceId:input.snapshotId,revision:input.binaryId,output:result}))};
 };
 Object.assign(executors,createMotionLifecycleExecutors({host,
  authorize:async(ctx,id,ref)=>(await authorizeVisual(ctx,id,ref)).auth,
  status:()=>motionStatusInfo(host)}));
 const getEnginePort=()=>host.engines;
 Object.assign(executors,
  createBehaviorEngineExecutors(getEnginePort),
  createParticleEngineExecutors(getEnginePort),
  createGraphicsEngineExecutors(getEnginePort),
  createMaterialsSpatialEngineExecutors(getEnginePort),
  createAssetsBlenderEngineExecutors(getEnginePort));
 Object.assign(executors,createMotionFilterExecutors(()=>host.filters));
 return {manifest:buildMotionPackageManifest(),executors};
}
