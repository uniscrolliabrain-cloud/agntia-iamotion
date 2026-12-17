import test from 'node:test';
import assert from 'node:assert/strict';
import {
 createIAMotionCapabilityPackage, MotionVisualSpecVersions, motionSpecDigest,
 AestheticSpecificationSchema, CinematicSpecificationSchema,
 SpatialChoreographySpecificationSchema, LivingGradientSpecificationSchema,
 OpticalSpecificationSchema, CompositionSpecificationSchema, BehaviorSpecificationSchema,
} from '../dist/index.js';
const ctx={tenantId:'tenant-a',actorId:'actor-a',idempotencyKey:'claim-a',signal:new AbortController().signal};
const assetId='v_00000000-0000-4000-8000-000000000001';
const asset={tenantId:ctx.tenantId,actorId:ctx.actorId,visualId:assetId,revision:'r1',partIds:[],properties:['opacity'],maxDurationMs:1000};
const ref={resourceId:'visual-1',revision:'r1'};
const scenePolicy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:false,maxParticles:0,maxVertices:0,maxSculptureParts:0};
const scene={version:1,id:'scene',durationMs:500,layers:[{id:'card',kind:'surface',stage:2,startMs:0,durationMs:500}]};
const camera={position:[0,0,5],target:[0,0,0],fov:40};
const ambient={base:[1,1,1],lights:[],periodMs:10000,intensity:1,reducedMotion:false,active:true};
const film={version:1,id:'film',fps:24,shots:[{id:'one',overlapMs:0,ambient,cameraFrom:camera,cameraTo:camera,scene:{...scene,id:'one',durationMs:1000,layers:[{id:'card',kind:'surface',stage:1,startMs:0,durationMs:1000}]}}]};
const spatial={nodes:[{id:'card',group:'g',order:0,depth:2,from:{x:0,y:0,width:100,height:100},to:{x:20,y:10,width:100,height:100},relation:1,visibility:'retain'}],durationMs:300,staggerMs:0,intensity:1,reducedMotion:false};
const gradient={colors:[[1,0,0],[0,0,1]],periodMs:8000,amplitude:.5,reducedMotion:false,active:true};
const optical=[{id:'card',depth:1,focus:1,relation:1,press:0,base:[1,1,1],ink:[0,0,0],backdrop:[1,1,1]}];
const opticalPolicy={glass:true,refraction:true,reducedMotion:false,intensity:1,maxGlassLayers:1};
const project={schemaVersion:1,rootId:'main',timebase:1000,fps:{numerator:30,denominator:1},compositions:[{id:'main',viewport:{width:100,height:100},durationTicks:1000,layers:[{id:'layer-1',kind:'shape',shapeId:'box',inTick:0,outTick:1000}]}]};
const behaviorSpec={mode:'serial',clips:[{spec:{schemaVersion:1,behaviorId:'fade',visualId:assetId,target:{kind:'visual'},primitive:'reveal',trigger:'manual',state:'manual',tracks:[{property:'opacity',unit:'ratio',keyframes:[{t:0,value:0.1,easing:'linear'},{t:1,value:0.3,easing:'linear'}]}],durationMs:500,loop:false,reducedMotion:{kind:'static',at:1},bounds:{maxDurationMs:1000},evidenceIds:[],status:'proposed'}}]};
const resources={
 'aesthetic.scene':{specification:scene,policy:scenePolicy,features:new Set(['surface'])},
 'aesthetic.sample':{specification:scene,policy:scenePolicy,features:new Set(['surface'])},
 'cinematic.sequence':{specification:film,policy:scenePolicy,features:new Set(['surface','ambient','camera'])},
 'cinematic.frame':{specification:film,policy:scenePolicy,features:new Set(['surface','ambient','camera'])},
 'spatial.compile':{specification:spatial,policy:{}},
 'spatial.sample':{specification:spatial,policy:{}},
 'spatial.gradient':{specification:gradient,policy:{}},
 'optical.resolve':{specification:optical,policy:opticalPolicy},
 'optical.css':{specification:optical,policy:opticalPolicy,opticalLayerId:'card',opticalSupported:false},
 'composition.bind':{specification:project,policy:{},composition:{compositionId:'main',assetId,behaviorSpecification:behaviorSpec,targets:new Map([['visual','layer-1']])}},
 'composition.sample':{specification:project,policy:{},composition:{compositionId:'main',assetId,behaviorSpecification:behaviorSpec,targets:new Map([['visual','layer-1']])}},
};
const host={resolveAsset:async()=>asset,current:async()=>true,currentVisual:async()=>true,
 resolveVisual:async(c,id,r)=>({tenantId:c.tenantId,actorId:c.actorId,...r,capabilityId:id,
  lockedText:new Map(),features:new Set(),reducedMotion:true,...resources[id]})};
const inputs={'aesthetic.sample':{...ref,timeMs:100},'cinematic.frame':{...ref,frame:0},
 'spatial.sample':{...ref,timeMs:0},'spatial.gradient':{...ref,timeMs:0},
 'composition.sample':{...ref,frame:0}};
test('typed specs: all 11 visual operations execute with specDigest evidence',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 for(const id of Object.keys(resources)){
  const r=await p.executors[id](inputs[id]??ref,ctx);
  assert.equal(r.outcome,'confirmed',id);
  assert.match(r.output.evidence.specDigest,/^fnv1a64:[0-9a-f]{16}$/,id);
  assert.deepEqual(r.output.evidence.violations,[],id);
 }
});
test('typed specs: family schemas are versioned and reject bad shapes',()=>{
 assert.deepEqual({...MotionVisualSpecVersions},
  {aesthetic:1,cinematic:1,spatial:1,optical:1,composition:1,behavior:1});
 for(const [schema,good] of [[AestheticSpecificationSchema,scene],
  [CinematicSpecificationSchema,film],[SpatialChoreographySpecificationSchema,spatial],
  [LivingGradientSpecificationSchema,gradient],[OpticalSpecificationSchema,optical],
  [CompositionSpecificationSchema,project],[BehaviorSpecificationSchema,behaviorSpec]]){
  assert.equal(schema.safeParse(good).success,true);
  assert.equal(schema.safeParse({nope:true}).success,false);
 }
 assert.equal(motionSpecDigest({b:1,a:2}),motionSpecDigest({a:2,b:1}));
 assert.notEqual(motionSpecDigest({a:2}),motionSpecDigest({a:3}));
});
test('typed specs: bad host spec/policy fails closed, synthetic {} policy still works',async()=>{
 const badSpec=createIAMotionCapabilityPackage({...host,
  resolveVisual:async(c,id,r)=>({...(await host.resolveVisual(c,id,r)),specification:{nope:true}})});
 await assert.rejects(badSpec.executors['aesthetic.scene'](ref,ctx));
 await assert.rejects(badSpec.executors['spatial.sample']({...ref,timeMs:0},ctx));
 const badPolicy=createIAMotionCapabilityPackage({...host,
  resolveVisual:async(c,id,r)=>({...(await host.resolveVisual(c,id,r)),policy:{}})});
 await assert.rejects(badPolicy.executors['aesthetic.scene'](ref,ctx));
 await assert.rejects(badPolicy.executors['optical.resolve'](ref,ctx));
 // spatial/composition engines do not consume policy: {} keeps working.
 const p=createIAMotionCapabilityPackage(host);
 assert.equal((await p.executors['spatial.compile'](ref,ctx)).outcome,'confirmed');
 assert.equal((await p.executors['composition.bind'](ref,ctx)).outcome,'confirmed');
});
test('typed specs: malformed behavior specification keeps compilation-rejected code',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 await assert.rejects(
  p.executors['motion.behavior.compile']({assetId,specification:{mode:'serial',clips:[]}},ctx),
  /IAMOTION_COMPILATION_REJECTED/);
 await assert.rejects(
  p.executors['motion.behavior.compile']({assetId,specification:behaviorSpec,seed:''},ctx));
});
