import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createIAMotionCapabilityPackage,buildMotionPackageManifest,sampleBehaviorTimeline,buildMotionKnowledge} from '@agntia/motion';
// Same canonical JSON as parent storage.ts; parent must still parse/validate before pinning.
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)])):v;
const digest=v=>createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
const ctx={tenantId:'fixture-tenant',actorId:'fixture-actor',idempotencyKey:'fixture-claim',signal:new AbortController().signal};
const assetId='v_00000000-0000-4000-8000-000000000001';
const ref={resourceId:'fixture-scene',revision:'r1'};
const specification={version:1,id:'fixture-scene',durationMs:500,layers:[{id:'card',kind:'surface',stage:2,startMs:0,durationMs:500}]};
const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:false,maxParticles:0,maxVertices:0,maxSculptureParts:0};
const host={
 resolveAsset:async()=>({tenantId:ctx.tenantId,actorId:ctx.actorId,visualId:assetId,revision:'r1',partIds:[],properties:['opacity'],maxDurationMs:500}),
 current:async()=>true,
 resolveVisual:async(c,id,r)=>({...r,tenantId:c.tenantId,actorId:c.actorId,capabilityId:id,specification,policy,lockedText:new Map(),features:new Set(['surface']),reducedMotion:true}),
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
const knowledge=buildMotionKnowledge(manifest.version);
const packed=JSON.parse(readFileSync(new URL('./node_modules/@agntia/motion/dist/knowledge/capabilities.json',import.meta.url),'utf8'));
assert.deepEqual(packed,knowledge.capabilities);
console.log(JSON.stringify({packageName:manifest.packageName,version:manifest.version,manifestDigest:digest(manifest),contractDigests:Object.fromEntries(manifest.capabilities.map(c=>[c.id,digest(c)])),fixture:'synthetic-host-real-sdk',operations:['aesthetic.scene','aesthetic.sample','motion.behavior.compile'],checks:['manifest-parity','reduced-motion','exact-endpoint','denial','packed-living-skill'],outputDigest:digest({scene,sample,behavior})}));
