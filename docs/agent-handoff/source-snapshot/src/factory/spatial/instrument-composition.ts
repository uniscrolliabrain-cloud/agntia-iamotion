import {z} from 'zod';
import {createMixerPresetLibrary} from './mixer-presets.js';
import {compileExperienceMixer,ExperienceMixerSchema} from './experience-mixer.js';
const Id=z.string().regex(/^[a-z][a-z0-9.-]{0,95}$/);
const Channel=z.enum(['motion','depth','glass','particles','illumination','background','camera']);
const Unit=z.number().finite().min(0).max(1);
const Ms=z.number().int().min(0).max(600000);
const Layer=z.strictObject({id:Id,presetId:Id,revision:z.number().int().positive(),startMs:Ms,durationMs:Ms.min(120),fadeInMs:Ms,fadeOutMs:Ms,weight:Unit,priority:z.number().int().min(0).max(100),blend:z.enum(['replace','add','multiply','max']),channels:z.array(Channel).min(1).max(7),values:z.partialRecord(Channel,Unit)});
export const InstrumentCompositionSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,durationMs:Ms.min(120),base:ExperienceMixerSchema.shape.base,layers:z.array(Layer).max(64)});
type Library=ReturnType<typeof createMixerPresetLibrary>;
export function compileInstrumentComposition(input:unknown,library:Library,policy:unknown,ambient:unknown){
 const spec=InstrumentCompositionSchema.parse(input),ids=new Set<string>();
 const layers=spec.layers.map(l=>{
 if(ids.has(l.id)||new Set(l.channels).size!==l.channels.length)throw Error('DUPLICATE_INSTRUMENT');
 ids.add(l.id);
 if(l.startMs+l.durationMs>spec.durationMs||l.fadeInMs+l.fadeOutMs>l.durationMs)throw Error('INVALID_INSTRUMENT_INTERVAL');
 return {layer:l,plan:library.instantiate({id:l.presetId,revision:l.revision,durationMs:l.durationMs,values:l.values})};
 }).sort((a,b)=>a.layer.priority-b.layer.priority||(a.layer.id<b.layer.id?-1:a.layer.id>b.layer.id?1:0));
 // Policy and ambient are validated even for an empty composition.
 compileExperienceMixer({version:1,durationMs:spec.durationMs,base:spec.base,tracks:[]},policy,ambient);
 const smooth=(x:number)=>x*x*(3-2*x);
 function sample(ms:number){
 if(!Number.isFinite(ms))throw Error('INVALID_COMPOSITION_TIME');
 const timeMs=Math.max(0,Math.min(spec.durationMs,ms)),values={...spec.base};
 const active:{id:string;localMs:number;weight:number}[]=[];
 for(const {layer:l,plan} of layers){
 const localMs=timeMs-l.startMs;if(localMs<0||localMs>=l.durationMs)continue;
 const weight=l.weight*smooth(Math.min(1,l.fadeInMs?localMs/l.fadeInMs:1,l.fadeOutMs?(l.durationMs-localMs)/l.fadeOutMs:1));
 const frame=plan.sample(localMs).values;
 for(const c of l.channels){const a=values[c],b=frame[c];const target=l.blend==='add'?a+b:l.blend==='multiply'?a*b:l.blend==='max'?Math.max(a,b):b;values[c]=Math.max(0,Math.min(1,a+(target-a)*weight));}
 active.push({id:l.id,localMs,weight});
 }
 const resolved=compileExperienceMixer({version:1,durationMs:spec.durationMs,base:values,tracks:[]},policy,ambient).sample(timeMs);
 return {...resolved,active};
 }
 return {snapshot:()=>structuredClone(spec),sample};
}
