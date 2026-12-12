import {samplePerceptualField,type PerceptualField} from './perceptual-core.js';
import type {ChannelSample} from './orchestrator.js';
type Property=ChannelSample['property'];
export interface DiscoverySlot {slot:string;property:Property;group:number;anchor:number}
export interface DualFrame {owner:'arrival'|'discovery'|'static';samples:readonly ChannelSample[]}
export function createDualRendering(sceneId:string,generation:number,slots:readonly DiscoverySlot[]){
 if(!sceneId||!Number.isSafeInteger(generation)||generation<0||slots.length>4096)throw Error('INVALID_DUAL_SCENE');
 const key=(s:{slot:string;property:Property})=>JSON.stringify([s.slot,s.property]);
 const known=new Set(slots.map(key));
 if(known.size!==slots.length||slots.some(s=>!Number.isFinite(s.anchor)||!Number.isSafeInteger(s.group)||s.group<0))throw Error('INVALID_DISCOVERY_SLOT');
 let owner:DualFrame['owner']='arrival';
 let current=new Map<string,ChannelSample>();
 let handoffBlend=0;
 let handoff:Map<string,ChannelSample>|undefined;
 const frame=():DualFrame=>({owner,samples:[...current.values()].map(s=>({...s}))});
 const put=(s:DiscoverySlot,progress:number)=>current.set(key(s),{sceneId,generation,slot:s.slot,property:s.property,progress});
 return {
 arrival(samples:readonly ChannelSample[]){
  if(owner!=='arrival')return frame();
  for(const s of samples)if(s.sceneId===sceneId&&s.generation===generation&&known.has(key(s))&&Number.isFinite(s.progress)&&s.progress>=0&&s.progress<=1)current.set(key(s),{...s});
  return frame();
 },
 discover(viewportTop:number,viewportHeight:number,field:PerceptualField,blend=1,stable=false,anchors?:ReadonlyMap<string,number>,intensity=1){
  if(!Number.isFinite(blend)||blend<0||blend>1)throw Error('INVALID_HANDOFF_BLEND');
  if(!Number.isFinite(intensity)||intensity<0||intensity>1)throw Error('INVALID_SCROLL_INTENSITY');
  const targets=slots.map(s=>({s,p:1-(1-samplePerceptualField(anchors?.get(s.slot)??s.anchor,viewportTop,viewportHeight,field,stable).intensity)*intensity}));
  if(stable){owner='static';handoff=undefined;handoffBlend=0;for(const {s} of targets)put(s,1);return frame();}
  if(owner!=='discovery'){handoff=new Map(current);handoffBlend=0;owner='discovery';}
  if(handoff&&blend<handoffBlend)throw Error('NON_MONOTONIC_HANDOFF');
  handoffBlend=blend;
  for(const {s,p} of targets){const from=handoff?.get(key(s))?.progress??1;put(s,handoff?from+(p-from)*blend:p);}
  if(blend===1)handoff=undefined;
  return frame();
 },
 settle(){owner='static';handoff=undefined;handoffBlend=0;for(const s of slots)put(s,1);return frame();},
 snapshot:frame
 };
}
