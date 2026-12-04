import {z} from 'zod';
import {compileExperienceMixer,ExperienceMixerSchema} from './experience-mixer.js';
import type {compileInstrumentComposition} from './instrument-composition.js';
const Id=z.string().regex(/^[a-z][a-z0-9.-]{0,95}$/);
const Unit=z.number().finite().min(0).max(1);
const Channel=z.enum(['motion','depth','glass','particles','illumination','background','camera']);
const Node=z.discriminatedUnion('kind',[
 z.strictObject({id:Id,kind:z.literal('constant'),value:Unit}),
 z.strictObject({id:Id,kind:z.literal('input'),ref:Id}),
 z.strictObject({id:Id,kind:z.literal('channel'),channel:Channel}),
 z.strictObject({id:Id,kind:z.literal('oscillator'),periodMs:z.number().int().min(250).max(600000),phase:Unit}),
 z.strictObject({id:Id,kind:z.literal('map'),source:Id,gain:z.number().finite().min(-4).max(4),bias:z.number().finite().min(-1).max(1),curve:z.enum(['linear','smooth','invert'])}),
 z.strictObject({id:Id,kind:z.literal('combine'),left:Id,right:Id,op:z.enum(['add','multiply','min','max'])})
]);
export const VisualModulationSchema=z.strictObject({schemaVersion:z.literal(1),id:Id,nodes:z.array(Node).max(128),outputs:z.array(z.strictObject({source:Id,channel:Channel,weight:Unit,mode:z.enum(['replace','add','multiply'])})).max(7)});
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export function compileVisualModulation(input:unknown,allowedInputs:ReadonlySet<string>){
 const spec=VisualModulationSchema.parse(input),index=new Map(spec.nodes.map(n=>[n.id,n]));
 if(index.size!==spec.nodes.length)throw Error('DUPLICATE_SIGNAL');
 const visiting=new Set<string>(),done=new Set<string>(),order:z.infer<typeof Node>[]=[];
 function visit(id:string){if(visiting.has(id))throw Error('SIGNAL_CYCLE');if(done.has(id))return;const n=index.get(id);if(!n)throw Error('MISSING_SIGNAL');visiting.add(id);
 if(n.kind==='input'&&!allowedInputs.has(n.ref))throw Error('SIGNAL_INPUT_DENIED');
 if(n.kind==='map')visit(n.source);if(n.kind==='combine'){visit(n.left);visit(n.right);}
 visiting.delete(id);done.add(id);order.push(n);}
 for(const n of spec.nodes)visit(n.id);
 const channels=new Set<string>();for(const o of spec.outputs){visit(o.source);if(channels.has(o.channel))throw Error('DUPLICATE_SIGNAL_OUTPUT');channels.add(o.channel);}
 function sample(ms:number,baseInput:unknown,inputs:ReadonlyMap<string,number>){
 if(!Number.isFinite(ms)||ms<0)throw Error('INVALID_SIGNAL_TIME');
 const base=ExperienceMixerSchema.shape.base.parse(baseInput),values={...base},signals=new Map<string,number>();
 const get=(id:string)=>signals.get(id)!;
 for(const n of order){let v:number;
 switch(n.kind){
 case 'constant':v=n.value;break;
 case 'input':v=Unit.parse(inputs.get(n.ref));break;
 case 'channel':v=base[n.channel];break;
 case 'oscillator':v=.5-.5*Math.cos(2*Math.PI*((ms%n.periodMs)/n.periodMs+n.phase));break;
 case 'map':{const x=get(n.source);v=(n.curve==='invert'?1-x:n.curve==='smooth'?x*x*(3-2*x):x)*n.gain+n.bias;break;}
 case 'combine':{const a=get(n.left),b=get(n.right);v=n.op==='add'?a+b:n.op==='multiply'?a*b:n.op==='min'?Math.min(a,b):Math.max(a,b);break;}
 }
 signals.set(n.id,clamp(v));
 }
 for(const o of spec.outputs){const a=base[o.channel],b=get(o.source),target=o.mode==='add'?a+b:o.mode==='multiply'?a*b:b;values[o.channel]=clamp(a+(target-a)*o.weight);}
 return {values,signals:Object.fromEntries(signals)};
 }
 return {snapshot:()=>structuredClone(spec),sample};
}
export function bindVisualModulation(composition:ReturnType<typeof compileInstrumentComposition>,graph:ReturnType<typeof compileVisualModulation>,policy:unknown,ambient:unknown){
 const durationMs=composition.snapshot().durationMs;
 return {sample(ms:number,inputs:ReadonlyMap<string,number>){
 const frame=composition.sample(ms),modulated=graph.sample(frame.timeMs,frame.values,inputs);
 const resolved=compileExperienceMixer({version:1,durationMs,base:modulated.values,tracks:[]},policy,ambient).sample(frame.timeMs);
 return {...resolved,active:frame.active,signals:modulated.signals};
 }};
}
