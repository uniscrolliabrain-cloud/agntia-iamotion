import {z} from 'zod';
import {CompositionGraphSchema,compileCompositionGraph} from '../factory/graphics/composition-graph.js';
import {CompositionModulationSchema,compileCompositionModulation} from '../factory/graphics/composition-modulation.js';
import {OpticalCompositionSchema,compileOpticalComposition} from '../factory/graphics/optical-compositor.js';
import {createNonDestructiveRuntime,type EditInstrument} from './non-destructive-runtime.js';
const Schema=z.strictObject({schemaVersion:z.literal(1),composition:CompositionGraphSchema,modulation:CompositionModulationSchema.optional(),optical:OpticalCompositionSchema.optional()});
type State=z.infer<typeof CompositionGraphSchema>;
type Authority={resources:ReadonlySet<string>;inputs:ReadonlySet<string>;sources:ReadonlySet<string>;masks:ReadonlySet<string>};
const Transform=CompositionGraphSchema.shape.nodes.element.shape.transform.partial().strict();
const Appearance=z.strictObject({opacity:z.number().finite().min(0).max(1).optional(),visible:z.boolean().optional(),order:z.number().int().min(0).max(4096).optional()});
function instrument<P>(schema:z.ZodType<P>,apply:(n:State['nodes'][number],p:P)=>void):EditInstrument<State>{
 return {validate(p){schema.parse(p);},apply(state,op){const n=state.nodes.find(n=>n.id===op.target);if(!n)throw Error('SESSION_TARGET_MISSING');apply(n,schema.parse(op.parameters));return state;}};
}
export function createCompositionSession(input:unknown,authority:Authority){
 const spec=Schema.parse(input),auth={resources:new Set(authority.resources),inputs:new Set(authority.inputs),sources:new Set(authority.sources),masks:new Set(authority.masks)};
 const optical=spec.optical?compileOpticalComposition(spec.optical,auth):undefined;
 const ids=new Set(spec.composition.nodes.map(n=>n.id));
 compileCompositionGraph(spec.composition,auth.resources);
 if(spec.optical){
 const parents=new Map<string,string>(),layerIds=new Set(spec.optical.layers.map(l=>l.id));
 for(const l of spec.optical.layers){
  if(!ids.has(l.id))throw Error('SESSION_OPTICAL_NODE_MISSING');
  if(l.kind==='group')for(const child of l.children)parents.set(child,l.id);
 }
 const nodes=new Map(spec.composition.nodes.map(n=>[n.id,n]));
 for(const l of spec.optical.layers){
  let parent=nodes.get(l.id)?.parentId;
  while(parent&&!layerIds.has(parent))parent=nodes.get(parent)?.parentId;
  if(parent!==parents.get(l.id))throw Error('SESSION_OPTICAL_HIERARCHY_MISMATCH');
 }
}
 const registry=new Map<string,EditInstrument<State>>([
 ['transform',instrument(Transform,(n,p)=>{n.transform={...n.transform,...p};})],
 ['appearance',instrument(Appearance,(n,p)=>{if(p.opacity!==undefined)n.opacity=p.opacity;if(p.visible!==undefined)n.visible=p.visible;if(p.order!==undefined)n.order=p.order;})]
 ]);
 function validate(state:State){compileCompositionGraph(state,auth.resources);if(spec.modulation)compileCompositionModulation(state,spec.modulation,auth);}
 validate(spec.composition);
 const edits=createNonDestructiveRuntime(spec.composition,ids,registry,validate);
 const plans=new Map<number,{graph:ReturnType<typeof compileCompositionGraph>;modulation?:ReturnType<typeof compileCompositionModulation>}>();
 function planFor(rev:number){
  // Check lifecycle even on a cache hit.
  edits.snapshot();
  const cached=plans.get(rev);if(cached)return cached;
  const state=edits.sample(rev),plan={graph:compileCompositionGraph(state,auth.resources),modulation:spec.modulation?compileCompositionModulation(state,spec.modulation,auth):undefined};
  if(plans.size>=8)plans.delete(plans.keys().next().value!);
  plans.set(rev,plan);return plan;
 }
 function sample(timeMs:number,inputs:ReadonlyMap<string,number>=new Map(),revision?:number,opticalInput?:Parameters<NonNullable<typeof optical>['sample']>[0]){
 if(!Number.isFinite(timeMs)||timeMs<0)throw Error('SESSION_INVALID_TIME');
 const rev=revision??edits.snapshot().revision,plan=planFor(rev);
 const frame=plan.modulation?plan.modulation.sample(timeMs,inputs):{nodes:structuredClone(plan.graph.nodes),signals:{}};
 let color:ReturnType<NonNullable<typeof optical>['sample']>|undefined;
 if(optical&&opticalInput&&spec.optical){const layout=structuredClone(spec.optical),byId=new Map(frame.nodes.map(n=>[n.id,n]));
 // Local opacity is applied once per optical layer; inherited visibility suppresses hidden descendants.
 const layerIds=new Set(layout.layers.map(l=>l.id));
 for(const l of layout.layers){const n=byId.get(l.id)!;let opacity=n.opacity,parent=n.parentId;while(parent&&!layerIds.has(parent)){const p=byId.get(parent)!;opacity*=p.opacity;parent=p.parentId;}l.opacity*=n.world.visible?opacity:0;}
 color=compileOpticalComposition(layout,auth).sample(opticalInput);}
 return {revision:rev,timeMs,...frame,color};
 }
 return {commit:edits.commit,snapshot:edits.snapshot,sample,dispose(){edits.dispose();plans.clear();}};
}
