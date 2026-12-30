import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createIAMotionCapabilityPackage,buildMotionPackageManifest,sampleBehaviorTimeline,buildMotionKnowledge,visualManifestId,compileCinematicSequence,renderCinematicFrames,ScopedLexicalIndex} from '@agntia/motion';
// Same canonical JSON as parent storage.ts; parent must still parse/validate before pinning.
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const digest=v=>createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
const ctx={tenantId:'fixture-tenant',actorId:'fixture-actor',idempotencyKey:'fixture-claim',signal:new AbortController().signal};
const assetId='v_00000000-0000-4000-8000-000000000001';
const ref={resourceId:'fixture-scene',revision:'r1'};
const specification={version:1,id:'fixture-scene',durationMs:500,layers:[{id:'card',kind:'surface',stage:2,startMs:0,durationMs:500}]};
const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:false,maxParticles:0,maxVertices:0,maxSculptureParts:0};
const project={schemaVersion:1,rootId:'root',timebase:1000,fps:{numerator:25,denominator:1},compositions:[{id:'root',viewport:{width:100,height:100},durationTicks:500,layers:[{id:'card',kind:'shape',shapeId:'rect',inTick:0,outTick:500}]}]};
const behaviorInput={assetId,specification:{mode:'serial',clips:[{spec:{schemaVersion:1,behaviorId:'fade',visualId:assetId,target:{kind:'visual'},primitive:'reveal',trigger:'manual',state:'manual',tracks:[{property:'opacity',unit:'ratio',keyframes:[{t:0,value:0.1,easing:'linear'},{t:1,value:0.3,easing:'linear'}]}],durationMs:500,loop:false,reducedMotion:{kind:'static',at:1},bounds:{maxDurationMs:500},evidenceIds:[],status:'proposed'}}]}};
const camera={position:[0,0,5],target:[0,0,0],fov:45};
const film={version:1,id:'film',fps:25,shots:[{id:'shot',scene:specification,ambient:{base:[0,0,0],lights:[],periodMs:8000,intensity:1,reducedMotion:false,active:true},cameraFrom:camera,cameraTo:camera,overlapMs:0}]};
const spatial={nodes:[{id:'card',group:'g',order:0,depth:2,from:{x:0,y:0,width:100,height:100},to:{x:20,y:10,width:100,height:100},relation:1,visibility:'retain'}],durationMs:300,staggerMs:0,intensity:1,reducedMotion:false};
const gradient={colors:[[0,0,0],[1,1,1]],periodMs:4000,amplitude:1,reducedMotion:false,active:true};
const optical=[{id:'card',depth:1,focus:1,relation:1,press:0,base:[1,1,1],ink:[0,0,0],backdrop:[1,1,1]}];
const opticalPolicy={glass:true,refraction:true,reducedMotion:false,intensity:1,maxGlassLayers:1};
const binaryId='b'.repeat(64),assetManifest={schemaVersion:1,tenantId:ctx.tenantId,revision:1,assets:[{binaryId,mime:'image/png',bytes:100,rights:'approved'}]};
const snapshotId=await visualManifestId(assetManifest);
const ragCard={id:'rag:fixture',scope:'fixture',visualId:'fixture',locale:'es',basis:'source-spec',title:'Fixtures',text:'fixture motion',conflicting:false,evidenceIds:['fixture:spec']};
const briefAccess={scope:'fixture',authorizedScopes:new Set(['fixture']),locale:'es',approvedAssetsByVisualId:new Map(),characterBudget:300};
const proposalProvider={mode:'mock',modelId:'fixture',async generate(){return JSON.stringify({spec:{schemaVersion:1,title:'Fixture',behavior:'float',assetIds:[],output:'svg',durationMs:500},referenceIds:[ragCard.id]});}};
const exportSpec={schemaVersion:1,renderer:'fixture-renderer',sourceRevision:1,colorSpace:'srgb',byteBudget:100000,format:'svg',width:100,height:100,alpha:false,fallback:'png'};
const host={
 resolveAsset:async()=>({tenantId:ctx.tenantId,actorId:ctx.actorId,visualId:assetId,revision:'r1',partIds:[],properties:['opacity'],maxDurationMs:500}),
 current:async()=>true,
 proposal:{resolve:async()=>({index:new ScopedLexicalIndex([ragCard]),access:briefAccess,provider:proposalProvider,config:{mode:'mock',modelId:'fixture',timeoutMs:1000,maxInputCharacters:4000,maxOutputCharacters:2000,repairOnce:false}})},
 render:{inspect:async()=>({capabilities:{renderer:'fixture-renderer',formats:new Set(['svg','png']),alphaFormats:new Set([]),sanitizedSvg:true,maxPixels:1000000,maxBytes:1000000,maxFrames:100},currentRevision:1}),dispatch:async()=>({jobId:'job-fixture-1'}),inspectTemplate:async()=>({capabilities:{renderer:'fixture-renderer',formats:new Set(['svg','png']),alphaFormats:new Set(['png']),maxPixels:1000000,maxBytes:1000000,maxDimension:2048},currentRevision:1}),dispatchTemplate:async()=>({jobId:'job-fixture-template-1'})},
templates:{authorize:async()=>true},
 jobs:{read:async(c,id)=>({jobId:id,status:'queued'})},
 resolveVisual:async(c,id,r)=>({...r,tenantId:c.tenantId,actorId:c.actorId,capabilityId:id,specification:id.startsWith('cinematic.')?film:id.startsWith('composition.')?project:id==='spatial.gradient'?gradient:id.startsWith('spatial.')?spatial:id.startsWith('optical.')?optical:specification,policy:id.startsWith('optical.')?opticalPolicy:policy,lockedText:new Map(),features:new Set(['surface','ambient','camera']),reducedMotion:true,composition:{compositionId:'root',assetId,behaviorSpecification:behaviorInput.specification,targets:new Map([['visual','card']])},opticalLayerId:'card',opticalSupported:false}),
 assets:{authority:{authorize:async()=>true},reader:()=>({readManifest:async()=>assetManifest,isAssetReadable:async()=>true})},
 currentVisual:async()=>true
};
const pkg=createIAMotionCapabilityPackage(host),manifest=buildMotionPackageManifest();
assert.deepEqual(pkg.manifest,manifest);
assert.deepEqual(Object.keys(pkg.executors).sort(),manifest.capabilities.map(c=>c.id).sort());
const scene=await pkg.executors['aesthetic.scene'](ref,ctx);
assert.equal(scene.outcome,'confirmed');assert.equal(scene.output.layers[0].pose.tiltDeg,0);
const sample=await pkg.executors['aesthetic.sample']({...ref,timeMs:100},ctx);
assert.equal(sample.output[0].id,'card');assert.equal(sample.output[0].pose.elevationPx,0);
const behavior=await pkg.executors['motion.behavior.compile']({assetId,specification:{mode:'serial',clips:[{spec:{schemaVersion:1,behaviorId:'fade',visualId:assetId,target:{kind:'visual'},primitive:'reveal',trigger:'manual',state:'manual',tracks:[{property:'opacity',unit:'ratio',keyframes:[{t:0,value:0.1,easing:'linear'},{t:1,value:0.3,easing:'linear'}]}],durationMs:500,loop:false,reducedMotion:{kind:'static',at:1},bounds:{maxDurationMs:500},evidenceIds:[],status:'proposed'}}]}},ctx);
assert.equal(behavior.outcome,'confirmed');assert.equal(sampleBehaviorTimeline(behavior.output,500)[0].value,0.3);
const denied=createIAMotionCapabilityPackage({...host,currentVisual:async()=>false});
await assert.rejects(denied.executors['aesthetic.scene'](ref,ctx),/IAMOTION_RESOURCE_DENIED/);
const results={'aesthetic.scene':scene,'aesthetic.sample':sample,'motion.behavior.compile':behavior};
for(const id of ['cinematic.sequence','cinematic.frame','composition.bind','composition.sample','spatial.compile','spatial.sample','spatial.gradient','optical.resolve','optical.css','motion.assets.read','motion.status','motion.spec.propose','motion.preview.request','motion.render.request','motion.jobs.read','motion.templates.list','motion.templates.preview','motion.templates.render']){
 const input=id==='motion.assets.read'?{snapshotId,binaryId}:id==='motion.status'?{}:id==='motion.spec.propose'?{query:'fixture',promptVersion:1}:id==='motion.preview.request'?{capabilityId:'aesthetic.sample',...ref,samples:[{timeMs:100}]}:id==='motion.render.request'?{spec:exportSpec}:id==='motion.jobs.read'?{jobId:'job-fixture-1'}:id==='motion.templates.list'?{}:id==='motion.templates.preview'?{intent:{templateId:'logo-vivo',text:'Fixture',format:'png'},samples:[{timeMs:0},{timeMs:600}],format:'json'}:id==='motion.templates.render'?{intent:{templateId:'logo-vivo',text:'Fixture',format:'png'},atTimeMs:600}:id.endsWith('.frame')||id==='composition.sample'?{...ref,frame:1}:id==='spatial.sample'||id==='spatial.gradient'?{...ref,timeMs:100}:ref;
 const a=await pkg.executors[id](input,ctx),b=await pkg.executors[id](input,ctx);
 assert.equal(a.outcome,id==='motion.render.request'||id==='motion.templates.render'?'accepted':'confirmed');assert.deepEqual(a,b);results[id]=a;
}
assert.equal(results['composition.sample'].output.properties[0].value,0.3);
assert.equal(results['composition.bind'].output.tracks.length,1);
assert.equal(results['cinematic.frame'].output.shots[0].id,'shot');
assert.equal(results['optical.css'].output['--ag-optical-blur'],'0px');
assert.equal(results['motion.assets.read'].output.asset.binaryId,binaryId);
assert.equal(results['motion.status'].output.localOnly,true);
assert.equal(results['motion.spec.propose'].output.status,'proposal_only');
assert.equal(results['motion.preview.request'].output.samples[0].value[0].id,'card');
assert.equal(results['motion.render.request'].externalRef,'job-fixture-1');
assert.equal(results['motion.jobs.read'].output.status,'queued');
assert.ok(results['motion.templates.list'].output.templates.length>=15);
assert.equal(results['motion.templates.list'].output.templates.find(t=>t.id==='logo-vivo').engine,'logo');
assert.equal(results['motion.templates.preview'].output.samples.length,2);
assert.equal(results['motion.templates.render'].externalRef,'job-fixture-template-1');
assert.equal(results['motion.templates.render'].output.effects.length,1);
assert.deepEqual(Object.keys(results).sort(),manifest.capabilities.map(c=>c.id).sort());
const plan=compileCinematicSequence(film,policy,new Map(),new Set(['surface','ambient','camera']));
const frames=[];let closed=0;
const rendered=await renderCinematicFrames(plan,{render:async f=>{frames.push(f)},close:async()=>{closed++}},{maxFrames:20});
assert.equal(rendered.rendered,13);assert.equal(closed,1);
const knowledge=buildMotionKnowledge(manifest.version);
const packed=JSON.parse(readFileSync(new URL('./node_modules/@agntia/motion/dist/knowledge/capabilities.json',import.meta.url),'utf8'));
assert.deepEqual(packed,knowledge.capabilities);
console.log(JSON.stringify({packageName:manifest.packageName,version:manifest.version,manifestDigest:digest(manifest),contractDigests:Object.fromEntries(manifest.capabilities.map(c=>[c.id,digest(c)])),fixture:'synthetic-host-real-sdk',operations:Object.keys(results).sort(),checks:['manifest-parity','reduced-motion','exact-endpoint','denial','packed-living-skill'],outputDigest:digest(results),frameStreamDigest:digest(frames),frameCount:rendered.rendered}));
