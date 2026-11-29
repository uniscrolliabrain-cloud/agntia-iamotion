import {z} from 'zod';
import {CompositionGraphSchema,compileCompositionGraph} from './composition-graph.js';
import {compileVisualModulation,VisualModulationSchema} from '../spatial/visual-modulation.js';
const Id=z.string().regex(/^[a-z][a-z0-9.-]{0,95}$/);
const NodeId=z.string().min(1).max(96);
const finite=z.number().finite().min(-100000).max(100000);
const Measurement=z.discriminatedUnion('kind',[
 z.strictObject({ref:Id,kind:z.literal('distance'),from:NodeId,to:NodeId,min:finite,max:finite}),
 z.strictObject({ref:Id,kind:z.literal('property'),node:NodeId,property:z.enum(['x','y','z','scale','yaw','opacity']),min:finite,max:finite})
]);
const Binding=z.strictObject({node:NodeId,signal:Id,property:z.enum(['x','y','z','scale','yaw','opacity']),min:finite,max:finite});
export const CompositionModulationSchema=z.strictObject({schemaVersion:z.literal(1),graph:VisualModulationSchema,measurements:z.array(Measurement).max(64),bindings:z.array(Binding).max(128)});
const base={motion:0,depth:0,glass:0,particles:0,illumination:0,background:0,camera:0};
export function compileCompositionModulation(composition:unknown,input:unknown,authority:{resources:ReadonlySet<string>;inputs:ReadonlySet<string>}){
 const spec=CompositionGraphSchema.parse(composition),mod=CompositionModulationSchema.parse(input),resources=new Set(authority.resources),external=new Set(authority.inputs);
 const original=compileCompositionGraph(spec,resources),nodes=new Map(original.nodes.map(n=>[n.id,n.world]));
 const refs=new Set(external),signals=new Set(mod.graph.nodes.map(n=>n.id)),destinations=new Set<string>();
 for(const m of mod.measurements){if(refs.has(m.ref)||m.max<=m.min)throw Error('INVALID_MEASUREMENT');refs.add(m.ref);if(m.kind==='distance'?(!nodes.has(m.from)||!nodes.has(m.to)):!nodes.has(m.node))throw Error('MEASUREMENT_NODE_MISSING');}
 for(const b of mod.bindings){const key=b.node+':'+b.property;if(destinations.has(key)||!nodes.has(b.node)||!signals.has(b.signal)||b.max<b.min)throw Error('INVALID_COMPOSITION_BINDING');destinations.add(key);}
 const graph=compileVisualModulation(mod.graph,refs);
 function sample(ms:number,inputs:ReadonlyMap<string,number>){
 const values=new Map<string,number>();for(const [key,value] of inputs){if(!external.has(key))throw Error('COMPOSITION_INPUT_DENIED');values.set(key,value);}
 for(const m of mod.measurements){let v:number;if(m.kind==='distance'){const a=nodes.get(m.from)!,b=nodes.get(m.to)!;v=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);}else v=nodes.get(m.node)![m.property];values.set(m.ref,Math.max(0,Math.min(1,(v-m.min)/(m.max-m.min))));}
 const frame=graph.sample(ms,base,values),next=structuredClone(spec),index=new Map(next.nodes.map(n=>[n.id,n]));
 for(const b of mod.bindings){const v=b.min+(b.max-b.min)*frame.signals[b.signal]!;const n=index.get(b.node)!;if(b.property==='opacity')n.opacity=v;else n.transform[b.property]=v;}
 const plan=compileCompositionGraph(next,resources);return {nodes:plan.nodes,signals:frame.signals};
 }
 return {sample,snapshot:()=>structuredClone(mod)};
}
