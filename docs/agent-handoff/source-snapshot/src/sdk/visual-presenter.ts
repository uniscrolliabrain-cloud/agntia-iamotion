import type {createExperienceRuntime} from '../factory/spatial/experience-runtime.js';
import {surfaceCss} from '../factory/materials/surface.js';
type Runtime=ReturnType<typeof createExperienceRuntime>;
type Snapshot=ReturnType<Runtime['sample']>;
type Cue=Snapshot['cues'][number];
export interface VisualTargetAdapter {apply(cue:Cue):void;reset():void;dispose?():void}
export function createVisualPresenter(runtime:Runtime,allowedTargets:ReadonlySet<string>){
 const allowed=new Set(allowedTargets),targets=new Map<string,VisualTargetAdapter>(),active=new Set<string>();let closed=false,busy=false;
 const guard=()=>{if(closed)throw Error('PRESENTER_DISPOSED');if(busy)throw Error('PRESENTER_REENTRANT');};
 function register(id:string,adapter:VisualTargetAdapter){guard();if(!allowed.has(id)||targets.has(id)||[...targets.values()].includes(adapter))throw Error('PRESENTER_TARGET_DENIED');targets.set(id,adapter);}
 function unregister(id:string){guard();const a=targets.get(id);if(!a)return;targets.delete(id);active.delete(id);try{a.reset();}finally{a.dispose?.();}}
 function draw(inputs:ReadonlyMap<string,number>=new Map()){
 guard();const snapshot=runtime.sample(inputs),winners=new Map<string,Cue>();
 // Runtime orders ascending priority and stable IDs. Last cue wins per target.
 for(const cue of snapshot.cues)if(targets.has(cue.target))winners.set(cue.target,cue);
 busy=true;
 try{
 for(const id of [...active])if(!winners.has(id)){targets.get(id)?.reset();active.delete(id);}
 for(const [id,cue] of winners){active.add(id);targets.get(id)!.apply(cue);}
 return snapshot;
 }catch(error){
 const errors:unknown[]=[error];
 for(const id of [...active].reverse())try{targets.get(id)?.reset();active.delete(id);}catch(e){errors.push(e);}
 if(errors.length>1)throw new AggregateError(errors,'PRESENTER_DRAW_FAILED');
 throw error;
 }finally{busy=false;}
 }
 function dispose(){if(closed)return;guard();const errors:unknown[]=[];for(const id of [...targets.keys()])try{unregister(id);}catch(e){errors.push(e);}closed=true;try{runtime.dispose();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'PRESENTER_CLEANUP_FAILED');}
 return {register,unregister,draw,dispose};
}
type StylePort={getPropertyValue(name:string):string;getPropertyPriority(name:string):string;setProperty(name:string,value:string,priority?:string):void;removeProperty(name:string):unknown};
export function createDomVisualTarget(style:StylePort,supportsGlass:boolean):VisualTargetAdapter{
 const saved=new Map<string,{value:string;priority:string}>();
 return {apply(cue){const vars=surfaceCss(cue.frame.surface,supportsGlass);for(const [k,v] of Object.entries(vars)){if(!saved.has(k))saved.set(k,{value:style.getPropertyValue(k),priority:style.getPropertyPriority(k)});style.setProperty(k,v);}},reset(){for(const [k,v] of saved){if(v.value)style.setProperty(k,v.value,v.priority);else style.removeProperty(k);}saved.clear();}};
}
type ObjectPort={position:{y:number};rotation:{z:number}};
type MaterialPort={roughness:number;envMapIntensity:number;needsUpdate?:boolean};
export function createThreeVisualTarget(object:ObjectPort,material:MaterialPort,options:{lift:number;tilt:number}):VisualTargetAdapter{
 if(!Number.isFinite(options.lift)||options.lift<0||options.lift>2||!Number.isFinite(options.tilt)||Math.abs(options.tilt)>.25)throw Error('INVALID_TARGET_RANGE');
 const base={y:object.position.y,z:object.rotation.z,roughness:material.roughness,light:material.envMapIntensity};
 if(!Object.values(base).every(Number.isFinite)||base.roughness<0||base.roughness>1||base.light<0)throw Error('INVALID_TARGET_BASE');
 const {lift,tilt}=options;
 return {apply(cue){const v=cue.frame.effective;object.position.y=base.y+lift*v.depth;object.rotation.z=base.z+tilt*v.motion;material.roughness=Math.max(.08,Math.min(1,base.roughness*(1-.6*v.glass)));material.envMapIntensity=base.light*(.5+v.illumination);},reset(){object.position.y=base.y;object.rotation.z=base.z;material.roughness=base.roughness;material.envMapIntensity=base.light;}};
}
