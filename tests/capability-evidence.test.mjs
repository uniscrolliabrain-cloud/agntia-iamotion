import test from 'node:test';
import assert from 'node:assert/strict';
import { createIAMotionCapabilityPackage, buildMotionPackageManifest, visualManifestId } from '../dist/index.js';
const ctx={tenantId:'tenant-a',actorId:'actor-a',idempotencyKey:'claim-a',signal:new AbortController().signal};
const assetId='v_00000000-0000-4000-8000-000000000001';
const asset={tenantId:ctx.tenantId,actorId:ctx.actorId,visualId:assetId,revision:'r1',partIds:[],properties:['opacity'],maxDurationMs:1000};
const behavior={assetId,specification:{mode:'serial',clips:[{spec:{schemaVersion:1,behaviorId:'fade',visualId:assetId,target:{kind:'visual'},primitive:'reveal',trigger:'manual',state:'manual',tracks:[{property:'opacity',unit:'ratio',keyframes:[{t:0,value:0.1,easing:'linear'},{t:1,value:0.3,easing:'linear'}]}],durationMs:500,loop:false,reducedMotion:{kind:'static',at:1},bounds:{maxDurationMs:1000},evidenceIds:[],status:'proposed'}}]}};
const spec={nodes:[{id:'card',group:'g',order:0,depth:2,from:{x:0,y:0,width:100,height:100},to:{x:20,y:10,width:100,height:100},relation:1,visibility:'retain'}],durationMs:300,staggerMs:0,intensity:1,reducedMotion:false};
const ref={resourceId:'visual-1',revision:'r1'};
const host={resolveAsset:async()=>asset,current:async()=>true,resolveVisual:async(c,id,r)=>({...r,tenantId:c.tenantId,actorId:c.actorId,capabilityId:id,specification:spec,policy:{},lockedText:new Map(),features:new Set(),reducedMotion:true}),currentVisual:async()=>true};
function assertEvidence(evidence,seed,hasSpec=true){
 assert.equal(evidence.schemaVersion,1);
 assert.equal(evidence.seed,seed);
 assert.match(evidence.candidateId,/^cand_[0-9a-f]{16}$/);
 if(hasSpec) assert.match(evidence.specDigest,/^fnv1a64:[0-9a-f]{16}$/);
 else assert.equal(evidence.specDigest,null);
 assert.equal(typeof evidence.metrics.outputBytes,'number');
 assert.ok(evidence.metrics.outputBytes>0);
 assert.deepEqual(evidence.violations,[]);
}
test('evidence inside output: behavior result untouched, seed stable and discriminating',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 const plain=await p.executors['motion.behavior.compile'](behavior,ctx);
 assert.equal(plain.outcome,'confirmed');
 assert.deepEqual(Object.keys(plain).sort(),['outcome','output']);
 assert.deepEqual(Object.keys(plain.output).sort(),['evidence','result']);
 assert.equal(plain.output.result.status,'proposed');
 assertEvidence(plain.output.evidence,null);
 const a=await p.executors['motion.behavior.compile']({...behavior,seed:'vertical-1'},ctx);
 const b=await p.executors['motion.behavior.compile']({...behavior,seed:'vertical-1'},ctx);
 const c=await p.executors['motion.behavior.compile']({...behavior,seed:42},ctx);
 assertEvidence(a.output.evidence,'vertical-1');
 assert.equal(a.output.evidence.candidateId,b.output.evidence.candidateId);
 assert.notEqual(a.output.evidence.candidateId,c.output.evidence.candidateId);
 assert.notEqual(a.output.evidence.candidateId,plain.output.evidence.candidateId);
 assert.deepEqual(a.output.result,plain.output.result);
 const changed=structuredClone(behavior);
 changed.specification.clips[0].spec.durationMs=400;
 const d=await p.executors['motion.behavior.compile']({...changed,seed:'vertical-1'},ctx);
 assert.notEqual(d.output.evidence.specDigest,a.output.evidence.specDigest);
 assert.notEqual(d.output.evidence.candidateId,a.output.evidence.candidateId);
});
test('evidence inside output: visual array result stays an array',async()=>{
 const p=createIAMotionCapabilityPackage(host);
 const plain=await p.executors['spatial.sample']({...ref,timeMs:0},ctx);
 assert.ok(Array.isArray(plain.output.result));
 assertEvidence(plain.output.evidence,null);
 const seeded=await p.executors['spatial.sample']({...ref,timeMs:0,seed:'s1'},ctx);
 const again=await p.executors['spatial.sample']({...ref,timeMs:0,seed:'s1'},ctx);
 assertEvidence(seeded.output.evidence,'s1');
 assert.equal(seeded.output.evidence.candidateId,again.output.evidence.candidateId);
 assert.deepEqual(seeded.output.result,plain.output.result);
 await assert.rejects(p.executors['spatial.sample']({...ref,timeMs:0,seed:''},ctx));
});
test('evidence inside output: assets.read has null seed and null specDigest',async()=>{
 const binaryId='b'.repeat(64),manifest={schemaVersion:1,tenantId:ctx.tenantId,revision:1,assets:[{binaryId,mime:'image/png',bytes:100,rights:'approved'}]};
 const snapshotId=await visualManifestId(manifest);
 const reader={readManifest:async()=>manifest,isAssetReadable:async()=>true};
 const p=createIAMotionCapabilityPackage({...host,assets:{authority:{authorize:async()=>true},reader:()=>reader}});
 const r=await p.executors['motion.assets.read']({snapshotId,binaryId},ctx);
 assert.equal(r.output.result.asset.binaryId,binaryId);
 assertEvidence(r.output.evidence,null,false);
});
test('manifest declares alpha.4, optional seed and output={result,evidence}',()=>{
 const m=buildMotionPackageManifest();
 assert.equal(m.version,'0.0.1-alpha.4');
 assert.equal(m.capabilities.length,45);
 for(const cap of m.capabilities){
  assert.equal(cap.outputs.evidence.required,true,cap.id);
  assert.equal(cap.outputs.result.required,true,cap.id);
  assert.ok(cap.outputs.evidence.fields.includes('specDigest'),cap.id);
  if(['motion.assets.read','motion.status','motion.jobs.read'].includes(cap.id)) assert.equal(cap.inputs.seed,undefined,cap.id);
  else assert.equal(cap.inputs.seed.required,false,cap.id);
 }
});
