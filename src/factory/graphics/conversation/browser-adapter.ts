import {createConversationCinematicSession} from './session.js';
import {compileConversationEffect,effectPresets,type EffectPreset} from './effects.js';
import type {createTemplateRegistry} from './template-registry.js';
import type {DualFrame} from './dual-rendering.js';
import type {PerceptualField} from './perceptual-core.js';
import {projectOrnamentalFrame,sampleHandoffBlend} from './ornamental-projection.js';
type Binding={generation:number;slots:Map<string,HTMLElement>;discovery:boolean;handoffStart:number|null;sample:ReturnType<typeof compileConversationEffect>};
const properties=['ornamental-opacity','translate-y','connection-progress','light-intensity','effect-opacity','effect-lift','effect-scale','effect-light'] as const;
/** Only writes scoped custom properties. Host CSS must apply them to ornamental layers, never essential content. */
export function createConversationBrowserAdapter(root:HTMLElement,field:PerceptualField={top:.15,bottom:.15},registry?:ReturnType<typeof createTemplateRegistry>,scrollIntensity=1){
 if(!Number.isFinite(scrollIntensity)||scrollIntensity<0||scrollIntensity>1)throw Error('INVALID_SCROLL_INTENSITY');
 const win=root.ownerDocument.defaultView;if(!win)throw Error('MISSING_WINDOW');
 const session=createConversationCinematicSession(64,registry),bindings=new Map<string,Binding>();
 const media=win.matchMedia('(prefers-reduced-motion: reduce)');
 let raf:number|null=null,disposed=false,dirty=false,scrolling=false;
 const initial=new Set<string>();
 const handoffs=new Set<string>();
 const near=new Map<string,Set<Element>>();
 const departed=new Set<string>();
 let discoveryStarted=false;
 const owners=new WeakMap<HTMLElement,string>();
 const written=new WeakMap<HTMLElement,Map<string,string>>();
 const write=(el:HTMLElement,p:string,v:string)=>{let cache=written.get(el);if(!cache){cache=new Map();written.set(el,cache);}if(cache.get(p)===v)return;el.style.setProperty(p,v);cache.set(p,v);};
 const clear=(b:Binding)=>{for(const el of b.slots.values()){for(const p of properties)el.style.removeProperty('--ag-conversation-'+p);written.delete(el);}};
 const draw=(b:Binding,f:DualFrame)=>{if(f.samples.some(s=>s.generation!==b.generation))return;for(const p of projectOrnamentalFrame(f,b.sample,media.matches)){const el=b.slots.get(p.slot);if(!el||!root.contains(el))continue;for(const [channel,progress] of p.channels)write(el,'--ag-conversation-'+channel,String(progress));write(el,'--ag-conversation-effect-opacity',String(p.opacity));write(el,'--ag-conversation-effect-lift',p.lift+'px');write(el,'--ag-conversation-effect-scale',String(p.scale));write(el,'--ag-conversation-effect-light',String(p.light));}};
 const geometry=(slots:Map<string,HTMLElement>)=>new Map([...slots].map(([id,el])=>{const r=el.getBoundingClientRect();return [id,r.top+r.height/2] as const;}));
 function request(){if(!disposed&&raf===null)raf=win!.requestAnimationFrame(frame);}
 function frame(now:number){
  raf=null;if(disposed)return;
  const rect=root.getBoundingClientRect(),top=Math.max(0,rect.top+root.clientTop),bottom=Math.min(win!.innerHeight,rect.top+root.clientTop+root.clientHeight),height=bottom-top;
  if(scrolling){discoveryStarted=true;scrolling=false;}
  const pendingDraws:{binding:Binding;frame:DualFrame}[]=[];
  const clock=Math.max(now,win!.performance.now());
  const result=session.tick(clock,media.matches,true);
  const candidates=new Set([...result.frames.keys(),...initial,...departed,...handoffs]);
  if(dirty&&discoveryStarted){for(const id of intersection?near.keys():bindings.keys())candidates.add(id);}
  for(const id of candidates){const b=bindings.get(id);if(!b)continue;
   if(discoveryStarted&&(near.has(id)||!intersection||departed.has(id)))b.discovery=true;
   if(b.discovery&&height>0&&(dirty||media.matches||handoffs.has(id)||initial.has(id))){
    if(b.handoffStart===null)b.handoffStart=clock;
    const blend=media.matches?1:sampleHandoffBlend(b.handoffStart,clock);
    const f=session.discover(id,b.generation,top,height,field,blend,media.matches,geometry(b.slots),scrollIntensity);
    if(f)pendingDraws.push({binding:b,frame:f});
    if(blend<1&&!media.matches&&f?.owner==='discovery')handoffs.add(id);else handoffs.delete(id);
   }else if(handoffs.has(id)&&height<=0){
    handoffs.delete(id);const f=session.settle(id,b.generation);if(f)pendingDraws.push({binding:b,frame:f});
   }else{const f=result.frames.get(id)??(initial.has(id)?session.snapshot(id,b.generation):null);if(f)pendingDraws.push({binding:b,frame:f});}
  }
  for(const item of pendingDraws)draw(item.binding,item.frame);
  initial.clear();departed.clear();dirty=false;
  if(session.hasPendingArrival()||handoffs.size)request();
 }
 const onScroll=()=>{scrolling=true;dirty=true;request();};
 const onResize=()=>{dirty=true;request();};
 root.addEventListener('scroll',onScroll,{passive:true});win.addEventListener('scroll',onScroll,{passive:true});win.addEventListener('resize',onResize);media.addEventListener('change',onResize);
 const intersection=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  if(disposed)return;
  for(const entry of entries){const id=owners.get(entry.target as HTMLElement);if(id===undefined)continue;
   let set=near.get(id);if(entry.isIntersecting){if(!set){set=new Set();near.set(id,set);}set.add(entry.target);departed.delete(id);}
   else if(set){set.delete(entry.target);if(!set.size){near.delete(id);departed.add(id);}}
  }
  dirty=true;request();
 },{root,rootMargin:'15% 0px 15% 0px'});
 const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(onResize);observer?.observe(root);
 return {
  admit(id:string,generation:number,input:unknown,slots:ReadonlyMap<string,HTMLElement>,preset:EffectPreset['id']|EffectPreset='ceramic-editorial',continuityDelayMs=0){
   if(disposed)throw Error('ADAPTER_DISPOSED');
   const sample=compileConversationEffect(typeof preset==='string'?effectPresets[preset]:preset);
   const copy=new Map(slots);if(new Set(copy.values()).size!==copy.size)throw Error('DUPLICATE_ELEMENT');
   for(const el of copy.values()){const owner=owners.get(el);if(owner!==undefined&&owner!==id)throw Error('ELEMENT_ALREADY_BOUND');}
   if([...copy.values()].some(el=>!root.contains(el)))throw Error('OUTSIDE_ROOT');
   const anchors=geometry(copy),rect=root.getBoundingClientRect();
   const visible=[...copy.values()].some(el=>{const r=el.getBoundingClientRect();return r.bottom>Math.max(0,rect.top)&&r.top<Math.min(win.innerHeight,rect.bottom);});
   if(!session.admit(id,generation,input,anchors,win.performance.now(),visible,continuityDelayMs))return false;
   const old=bindings.get(id);if(old){clear(old);for(const el of old.slots.values()){observer?.unobserve(el);intersection?.unobserve(el);owners.delete(el);}}
   near.delete(id);departed.delete(id);handoffs.delete(id);
   bindings.set(id,{generation,slots:copy,discovery:false,handoffStart:null,sample});for(const el of copy.values()){owners.set(el,id);observer?.observe(el);intersection?.observe(el);}initial.add(id);request();return true;
  },
  remove(id:string,generation:number){const b=bindings.get(id);if(!b||!session.remove(id,generation))return false;clear(b);for(const el of b.slots.values()){observer?.unobserve(el);intersection?.unobserve(el);owners.delete(el);}initial.delete(id);handoffs.delete(id);near.delete(id);departed.delete(id);bindings.delete(id);return true;},
  dispose(){if(disposed)return;disposed=true;if(raf!==null)win.cancelAnimationFrame(raf);root.removeEventListener('scroll',onScroll);win.removeEventListener('scroll',onScroll);win.removeEventListener('resize',onResize);media.removeEventListener('change',onResize);observer?.disconnect();intersection?.disconnect();near.clear();departed.clear();for(const b of bindings.values())clear(b);bindings.clear();initial.clear();handoffs.clear();session.dispose();}
 };
}
