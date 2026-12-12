import type {DualFrame} from './dual-rendering.js';
import type {compileConversationEffect} from './effects.js';
type Sampler=ReturnType<typeof compileConversationEffect>;
/** Deterministic arbitration: one writer per effective ornamental property. */
export function projectOrnamentalFrame(frame:DualFrame,sample:Sampler,reduced=false){
 const bySlot=new Map<string,Map<string,number>>();
 for(const s of frame.samples){
  let channels=bySlot.get(s.slot);if(!channels){channels=new Map();bySlot.set(s.slot,channels);}
  channels.set(s.property,s.progress);
 }
 return [...bySlot].map(([slot,channels])=>{
  const staticFrame=reduced||frame.owner==='static';
  const base=sample(channels.get('ornamental-opacity')??1,staticFrame);
  const lift=channels.has('translate-y')?sample(channels.get('translate-y')!,staticFrame).translateYPx:base.translateYPx;
  const light=channels.has('light-intensity')?sample(channels.get('light-intensity')!,staticFrame).lightIntensity:base.lightIntensity;
  return {slot,channels:[...channels],opacity:base.ornamentalOpacity,lift,scale:base.scale,light};
 });
}
export function sampleHandoffBlend(startMs:number,nowMs:number,durationMs=120){
 if(![startMs,nowMs,durationMs].every(Number.isFinite)||durationMs<0||durationMs>300||nowMs<startMs)throw Error('INVALID_HANDOFF_CLOCK');
 return durationMs===0?1:Math.min(1,(nowMs-startMs)/durationMs);
}
