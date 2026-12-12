import {bindPrecompiledPlan} from './precompiled-plan.js';
import type {createTemplateRegistry} from './template-registry.js';
import {instantiateConversationPlan} from './plan.js';
import {createConversationOrchestrator} from './orchestrator.js';
import {createDualRendering,type DualFrame} from './dual-rendering.js';
import type {PerceptualField} from './perceptual-core.js';
type Entry={generation:number;dual:ReturnType<typeof createDualRendering>;reduced:boolean};
export function createConversationCinematicSession(maxActive=64,registry?:ReturnType<typeof createTemplateRegistry>){
 const arrival=createConversationOrchestrator(maxActive), entries=new Map<string,Entry>();
 let disposed=false;
 const guard=()=>{if(disposed)throw Error('SESSION_DISPOSED');};
 return {
  admit(sceneId:string,generation:number,input:unknown,anchors:ReadonlyMap<string,number>,committedAtMs:number,visible=true,continuityDelayMs=0){
   guard();
   if(!Number.isFinite(continuityDelayMs)||continuityDelayMs<0||continuityDelayMs>80)throw Error('INVALID_CONTINUITY_DELAY');
   const isReference=typeof input==='object'&&input!==null&&'templateId' in input;
   if(isReference&&!registry)throw Error('MISSING_TEMPLATE_REGISTRY');
   const plan=isReference?bindPrecompiledPlan(registry!,input):instantiateConversationPlan(input);
   const dual=createDualRendering(sceneId,generation,plan.discovery.map(s=>{const anchor=anchors.get(s.slot);if(anchor===undefined)throw Error('MISSING_ANCHOR');return {...s,anchor};}));
   if(!arrival.admit({sceneId,generation,committedAtMs:committedAtMs+(visible&&!plan.reducedMotion?continuityDelayMs:0),visible,cues:plan.arrival.cues}))return false;
   entries.set(sceneId,{generation,dual,reduced:plan.reducedMotion});
   if(plan.reducedMotion||!visible||plan.arrival.cues.length===0){dual.settle();arrival.cancel(sceneId,generation);}
   return true;
  },
  settle(sceneId:string,generation:number){guard();const e=entries.get(sceneId);if(!e||e.generation!==generation)return null;arrival.cancel(sceneId,generation);return e.dual.settle();},
  hasPendingArrival(){return arrival.hasPending();},
  tick(nowMs:number,reduced=false,changedOnly=false){
   guard();const result=arrival.sample(nowMs,reduced);
   const frames=new Map<string,DualFrame>();
   const byScene=new Map<string,typeof result.samples>();
   for(const sample of result.samples){const group=byScene.get(sample.sceneId);if(group)group.push(sample);else byScene.set(sample.sceneId,[sample]);}
   const selected=changedOnly&&!reduced?byScene.keys():entries.keys();
   for(const id of selected){const e=entries.get(id);if(!e)continue;
    if(reduced||e.reduced){e.dual.settle();arrival.cancel(id,e.generation);}
    else e.dual.arrival(byScene.get(id)??[]);
    frames.set(id,e.dual.snapshot());
   }
   return {frames,degradedScenes:result.degradedScenes};
  },
  snapshot(sceneId:string,generation:number){guard();const e=entries.get(sceneId);return e?.generation===generation?e.dual.snapshot():null;},
  discover(sceneId:string,generation:number,viewportTop:number,viewportHeight:number,field:PerceptualField,blend=1,stable=false,anchors?:ReadonlyMap<string,number>,intensity=1){
   guard();const e=entries.get(sceneId);if(!e||e.generation!==generation)return null;
   const frame=e.dual.discover(viewportTop,viewportHeight,field,blend,stable||e.reduced,anchors,intensity);
   arrival.cancel(sceneId,generation);return frame;
  },
  remove(sceneId:string,generation:number){
   guard();const e=entries.get(sceneId);if(!e||e.generation!==generation)return false;
   arrival.cancel(sceneId,generation);entries.delete(sceneId);return true;
  },
  dispose(){if(disposed)return;disposed=true;entries.clear();arrival.reset();}
 };
}
