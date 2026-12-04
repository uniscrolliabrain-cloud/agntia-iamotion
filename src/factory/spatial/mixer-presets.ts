import {z} from 'zod';
import {ExperienceMixerSchema,compileExperienceMixer} from './experience-mixer.js';
const Id=z.string().regex(/^[a-z][a-z0-9.-]{0,95}$/);
const Channel=z.enum(['motion','depth','glass','particles','illumination','background','camera']);
const Unit=z.number().finite().min(0).max(1);
const Parameter=z.strictObject({channel:Channel,min:Unit,max:Unit,default:Unit});
export const MixerPresetSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,revision:z.number().int().positive(),title:z.string().min(1).max(120),tags:z.array(Id).max(24),mix:ExperienceMixerSchema,parameters:z.array(Parameter).max(7)});
type Preset=z.infer<typeof MixerPresetSchema>;
const Instance=z.strictObject({id:Id,revision:z.number().int().positive(),durationMs:z.number().int().min(120).max(600000).optional(),values:z.partialRecord(Channel,Unit)});
export function createMixerPresetLibrary(input:unknown,policy:unknown,ambient:unknown){
 const presets=z.array(MixerPresetSchema).max(256).parse(input),index=new Map<string,Preset>();
 for(const p of presets){
 const key=p.id+'@'+p.revision;if(index.has(key))throw Error('DUPLICATE_PRESET');
 compileExperienceMixer(p.mix,policy,ambient);
 const channels=new Set<string>();
 for(const param of p.parameters){if(channels.has(param.channel)||param.min>param.default||param.default>param.max)throw Error('INVALID_PRESET_PARAMETER');channels.add(param.channel);}
 index.set(key,p);
 }
 function instantiate(input:unknown){
 const request=Instance.parse(input),p=index.get(request.id+'@'+request.revision);if(!p)throw Error('PRESET_NOT_FOUND');
 const mix=structuredClone(p.mix),duration=request.durationMs??mix.durationMs;
 for(const channel of Object.keys(request.values)){if(!p.parameters.some(x=>x.channel===channel))throw Error('PRESET_PARAMETER_DENIED');}
 for(const param of p.parameters){
 const value=request.values[param.channel]??param.default;
 if(value<param.min||value>param.max)throw Error('PRESET_PARAMETER_RANGE');
 mix.base[param.channel]=value;
 // Exposed intensity is an absolute ceiling for the authored normalized curve.
 const track=mix.tracks.find(t=>t.channel===param.channel);
 if(track)for(const k of track.keys)k.value*=value;
 }
 for(const track of mix.tracks){for(const k of track.keys)k.ms=Math.round(k.ms*duration/mix.durationMs);}
 mix.durationMs=duration;
 return compileExperienceMixer(mix,policy,ambient);
 }
 return {list:()=>structuredClone(presets),search:(query:string)=>{const q=query.trim().toLowerCase();return structuredClone(presets.filter(p=>[p.id,p.title,...p.tags].join(' ').toLowerCase().includes(q)));},instantiate};
}
const base={motion:.3,depth:.2,glass:.1,particles:0,illumination:.6,background:.2,camera:0};
export const builtinMixerPresets:Preset[]=[
 {schemaVersion:1,id:'editorial.reveal',revision:1,title:'Editorial reveal',tags:['editorial','ceramic'],mix:{version:1,durationMs:680,base,tracks:[{channel:'motion',keys:[{ms:0,value:0,ease:'smooth'},{ms:680,value:1,ease:'linear'}]}]},parameters:[{channel:'motion',min:0,max:.7,default:.35}]},
 {schemaVersion:1,id:'ceramic.optical',revision:1,title:'Ceramic optical transition',tags:['ceramic','glass'],mix:{version:1,durationMs:600,base,tracks:[{channel:'glass',keys:[{ms:0,value:0,ease:'smooth'},{ms:300,value:1,ease:'smooth'},{ms:600,value:0,ease:'linear'}]}]},parameters:[{channel:'glass',min:0,max:.8,default:.4}]},
 {schemaVersion:1,id:'ambient.constellation',revision:1,title:'Ambient constellation',tags:['particles','ambient'],mix:{version:1,durationMs:8000,base,tracks:[{channel:'particles',keys:[{ms:0,value:0,ease:'smooth'},{ms:2000,value:1,ease:'hold'},{ms:6000,value:1,ease:'smooth'},{ms:8000,value:0,ease:'linear'}]}]},parameters:[{channel:'particles',min:0,max:.6,default:.25}]}
];
