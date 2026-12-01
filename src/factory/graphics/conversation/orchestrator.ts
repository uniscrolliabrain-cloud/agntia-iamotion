import type {CompiledCue} from './score-compiler.js';
export interface SceneAdmission {sceneId:string;generation:number;committedAtMs:number;visible:boolean;cues:readonly CompiledCue[]}
export interface ChannelSample {sceneId:string;slot:string;property:CompiledCue['property'];progress:number;generation:number}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export function createConversationOrchestrator(maxActive=64){
 if(!Number.isSafeInteger(maxActive)||maxActive<1||maxActive>4096)throw Error('INVALID_ACTIVE_BUDGET');
 const scenes=new Map<string,SceneAdmission>(), revisions=new Map<string,number>();
 let lastTime=-Infinity;
 return {
 admit(scene:SceneAdmission){
  if(!scene.sceneId||!Number.isSafeInteger(scene.generation)||scene.generation<0||!Number.isFinite(scene.committedAtMs)||scene.cues.length>1024)throw Error('INVALID_SCENE');
  const ids=new Set<string>();
  for(const c of scene.cues){if(ids.has(c.id)||!Number.isFinite(c.startMs)||!Number.isFinite(c.endMs)||!Number.isFinite(c.durationMs)||c.startMs<0||c.durationMs<0||c.endMs!==c.startMs+c.durationMs||c.endMs>60000)throw Error('INVALID_COMPILED_CUE');ids.add(c.id);}
  if(scene.generation<=(revisions.get(scene.sceneId)??-1))return false;
  if(!revisions.has(scene.sceneId)&&revisions.size>=4096)throw Error('SCENE_CAPACITY');
  revisions.set(scene.sceneId,scene.generation);scenes.set(scene.sceneId,structuredClone(scene));return true;
 },
 cancel(sceneId:string,generation:number){
  const scene=scenes.get(sceneId);if(!scene||scene.generation!==generation)return false;
  scenes.delete(sceneId);return true;
 },
 sample(nowMs:number,reducedMotion=false){
  if(!Number.isFinite(nowMs)||nowMs<lastTime)throw Error('NON_MONOTONIC_ARRIVAL_CLOCK');
  lastTime=nowMs;
  const active:{cue:CompiledCue;scene:SceneAdmission;progress:number}[]=[];
  const settled:ChannelSample[]=[];
  for(const scene of scenes.values()){
   const local=nowMs-scene.committedAtMs;
   if(local<0)continue;
   const channels=new Map<string,CompiledCue>();
   for(const cue of scene.cues){
    if(cue.startMs>local&&!reducedMotion&&scene.visible)continue;
    const key=JSON.stringify([cue.slot,cue.property]),old=channels.get(key);
    if(!old||cue.startMs>old.startMs)channels.set(key,cue);
   }
   for(const cue of channels.values()){
    const progress=reducedMotion||!scene.visible||cue.durationMs===0?1:clamp((local-cue.startMs)/cue.durationMs);
    if(progress<1)active.push({cue,scene,progress});
    else settled.push({sceneId:scene.sceneId,slot:cue.slot,property:cue.property,progress:1,generation:scene.generation});
   }
   if(reducedMotion||!scene.visible||scene.cues.every(c=>c.endMs<=local))scenes.delete(scene.sceneId);
  }
  active.sort((a,b)=>a.cue.priority-b.cue.priority||a.scene.committedAtMs-b.scene.committedAtMs||(a.scene.sceneId<b.scene.sceneId?-1:a.scene.sceneId>b.scene.sceneId?1:0)||(a.cue.id<b.cue.id?-1:a.cue.id>b.cue.id?1:0));
  const samples=active.map(({cue,scene,progress},i)=>({sceneId:scene.sceneId,slot:cue.slot,property:cue.property,progress:i<maxActive?progress:1,generation:scene.generation}));
  // A degraded scene settles permanently rather than replaying a skipped cue.
  const degraded=new Set(active.slice(maxActive).map(x=>x.scene.sceneId));
  for(const id of degraded){
   const scene=scenes.get(id);if(!scene)continue;
   for(const cue of scene.cues){
    const sample={sceneId:id,slot:cue.slot,property:cue.property,progress:1,generation:scene.generation};
    settled.push(sample);
   }
   scenes.delete(id);
  }
  const output=new Map<string,ChannelSample>();
  for(const s of [...samples,...settled])output.set(JSON.stringify([s.sceneId,s.slot,s.property]),s);
  return {samples:[...output.values()],degradedScenes:[...degraded]};
 },
 hasPending(){return scenes.size>0;},
 reset(){scenes.clear();revisions.clear();lastTime=-Infinity;}
 };
}
