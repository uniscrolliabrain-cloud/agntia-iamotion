import test from 'node:test';
import assert from 'node:assert/strict';
import { createIAMotionCapabilityPackage, buildMotionPackageManifest, sampleBehaviorTimeline, visualManifestId, compileCinematicSequence, renderCinematicFrames } from '../dist/index.js';
const ctx={tenantId:'tenant-a',actorId:'actor-a',idempotencyKey:'claim-a',signal:new AbortController().signal};
const assetId='v_00000000-0000-4000-8000-000000000001';
const asset={tenantId:ctx.tenantId,actorId:ctx.actorId,visualId:assetId,revision:'r1',partIds:[],properties:['opacity'],maxDurationMs:1000};
const behavior={assetId,specification:{mode:'serial',clips:[{spec:{schemaVersion:1,behaviorId:'fade',visualId:assetId,target:{kind:'visual'},primitive:'reveal',trigger:'manual',state:'manual',tracks:[{property:'opacity',unit:'ratio',keyframes:[{t:0,value:0.1,easing:'linear'},{t:1,value:0.3,easing:'linear'}]}],durationMs:500,loop:false,reducedMotion:{kind:'static',at:1},bounds:{maxDurationMs:1000},evidenceIds:[],status:'proposed'}}]}};
const spec={nodes:[{id:'card',group:'g',order:0,depth:2,from:{x:0,y:0,width:100,height:100},to:{x:20,y:10,width:100,height:100},relation:1,visibility:'retain'}],durationMs:300,staggerMs:0,intensity:1,reducedMotion:false};
const ref={resourceId:'visual-1',revision:'r1'};
const host={resolveAsset:async()=>asset,current:async()=>true,resolveVisual:async(c,id,r)=>({...r,tenantId:c.tenantId,actorId:c.actorId,capabilityId:id,specification:spec,policy:{},lockedText:new Map(),features:new Set(),reducedMotion:true}),currentVisual:async()=>true};
test('C8 manifest and executors match exactly and package version is stable',()=>{
 const p=createIAMotionCapabilityPackage(host);
 assert.deepEqual(p.manifest,buildMotionPackageManifest());
 assert.equal(p.manifest.version,'0.0.1-alpha.1');
 assert.equal(p.manifest.capabilities.length,13);
 assert.deepEqual(Object.keys(p.executors).sort(),p.manifest.capabilities.map(c=>c.id).sort());
});
test('compile real behavior, exact endpoint and reduced motion',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 const r=await p.executors['motion.behavior.compile'](behavior,ctx);
 assert.equal(r.outcome,'confirmed');assert.equal(r.output.status,'proposed');
 assert.equal(sampleBehaviorTimeline(r.output,500)[0].value,0.3);
 assert.equal(sampleBehaviorTimeline(r.output,0,true)[0].value,0.3);
});
test('deny mismatched actor and revoked asset',async()=>{
 const p=createIAMotionCapabilityPackage({...host,resolveAsset:async()=>({...asset,actorId:'other'})});
 await assert.rejects(p.executors['motion.behavior.compile'](behavior,ctx),/IAMOTION_ASSET_DENIED/);
 let calls=0;const q=createIAMotionCapabilityPackage({...host,current:async()=>++calls===1});
 await assert.rejects(q.executors['motion.behavior.compile'](behavior,ctx),/IAMOTION_ASSET_REVOKED/);
});
test('host reduced motion cannot be overridden by client',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 const result=await p.executors['spatial.sample']({...ref,timeMs:0},ctx);
 assert.equal(result.output[0].transform,'none');
 assert.equal(result.output[0].backdropBlurPx,0);
 await assert.rejects(p.executors['spatial.sample']({...ref,timeMs:0,reducedMotion:false},ctx));
});
test('resource revision/tenant/capability mismatch, revocation and cancel fail closed',async()=>{
 for(const bad of [{revision:'r2'},{tenantId:'other'},{capabilityId:'spatial.compile'}]){
  const p=createIAMotionCapabilityPackage({...host,resolveVisual:async(c,id,r)=>({...await host.resolveVisual(c,id,r),...bad})});
  await assert.rejects(p.executors['spatial.sample']({...ref,timeMs:0},ctx),/IAMOTION_RESOURCE_DENIED/);
 }
 let calls=0;const q=createIAMotionCapabilityPackage({...host,currentVisual:async()=>++calls===1});
 await assert.rejects(q.executors['spatial.sample']({...ref,timeMs:0},ctx),/IAMOTION_RESOURCE_REVOKED/);
 const controller=new AbortController();controller.abort();
 await assert.rejects(q.executors['spatial.sample']({...ref,timeMs:0},{...ctx,signal:controller.signal}));
});

test('asset metadata read fails closed without host port',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 await assert.rejects(p.executors['motion.assets.read']({snapshotId:'a'.repeat(64),binaryId:'b'.repeat(64)},ctx),/IAMOTION_ASSET_PORT_UNAVAILABLE/);
});
test('optical CSS uses authorized layer and rejects caller policy',async()=>{
 const p=createIAMotionCapabilityPackage({...host,resolveVisual:async(c,id,r)=>({...await host.resolveVisual(c,id,r),specification:[{id:'card',depth:1,focus:1,relation:1,press:0,base:[1,1,1],ink:[0,0,0],backdrop:[1,1,1]}],policy:{glass:true,refraction:true,reducedMotion:false,intensity:1,maxGlassLayers:1},opticalLayerId:'card',opticalSupported:false})});
 const result=await p.executors['optical.css'](ref,ctx);
 assert.equal(result.output['--ag-optical-blur'],'0px');
 await assert.rejects(p.executors['optical.css']({...ref,opticalSupported:true},ctx));
});

test('asset metadata uses verified manifest and revocation fails closed',async()=>{
 const binaryId='b'.repeat(64),manifest={schemaVersion:1,tenantId:ctx.tenantId,revision:1,assets:[{binaryId,mime:'image/png',bytes:100,rights:'approved'}]};
 const snapshotId=await visualManifestId(manifest);
 const reader={readManifest:async()=>manifest,isAssetReadable:async()=>true};
 const p=createIAMotionCapabilityPackage({...host,assets:{authority:{authorize:async()=>true},reader:()=>reader}});
 const r=await p.executors['motion.assets.read']({snapshotId,binaryId},ctx);
 assert.equal(r.output.asset.binaryId,binaryId);assert.equal(r.output.revision,1);
 let calls=0;const q=createIAMotionCapabilityPackage({...host,assets:{authority:{authorize:async()=>++calls===1},reader:()=>reader}});
 await assert.rejects(q.executors['motion.assets.read']({snapshotId,binaryId},ctx),/IAMOTION_ASSET_REVOKED/);
});

test('composition rejects asset revoked during final resource validation',async()=>{
 const project={schemaVersion:1,rootId:'root',timebase:1000,fps:{numerator:25,denominator:1},compositions:[{id:'root',viewport:{width:100,height:100},durationTicks:1000,layers:[{id:'card',kind:'shape',shapeId:'rect',inTick:0,outTick:1000}]}]};
 let assetChecks=0;
 const p=createIAMotionCapabilityPackage({...host,current:async()=>++assetChecks<3,resolveVisual:async(c,id,r)=>({...await host.resolveVisual(c,id,r),specification:project,composition:{compositionId:'root',assetId,behaviorSpecification:behavior.specification,targets:new Map([['visual','card']])}})});
 await assert.rejects(p.executors['composition.bind'](ref,ctx),/IAMOTION_ASSET_REVOKED/);
 assert.equal(assetChecks,3);
});
test('manifest copies do not mutate subsequent factory contracts',()=>{
 const first=buildMotionPackageManifest();
 first.capabilities.find(c=>c.id==='spatial.compile').inputs.resourceId.type='invalid';
 const second=buildMotionPackageManifest();
 assert.equal(second.capabilities.find(c=>c.id==='spatial.compile').inputs.resourceId.type,'string');
});

test('cinematic sink rejects cancellation during final frame and closes once',async()=>{
 const scene={version:1,id:'scene',durationMs:120,layers:[{id:'card',kind:'surface',stage:2,startMs:0,durationMs:120}]};
 const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:false,maxParticles:0,maxVertices:0,maxSculptureParts:0};
 const camera={position:[0,0,5],target:[0,0,0],fov:45};
 const film={version:1,id:'film',fps:25,shots:[{id:'shot',scene,ambient:{base:[0,0,0],lights:[],periodMs:8000,intensity:1,reducedMotion:false,active:true},cameraFrom:camera,cameraTo:camera,overlapMs:0}]};
 const plan=compileCinematicSequence(film,policy,new Map(),new Set(['surface','ambient','camera']));
 const controller=new AbortController();let frames=0,closed=0;
 await assert.rejects(renderCinematicFrames(plan,{render:async()=>{if(++frames===3)controller.abort()},close:async()=>{closed++}},{signal:controller.signal,maxFrames:3}),/CINEMATIC_ABORTED/);
 assert.equal(frames,3);assert.equal(closed,1);
});
