import {z} from 'zod';
import {createMixerPresetLibrary,MixerPresetSchema} from './mixer-presets.js';
import {compileInstrumentComposition,InstrumentCompositionSchema} from './instrument-composition.js';
import {compileVisualModulation,bindVisualModulation,VisualModulationSchema} from './visual-modulation.js';
import {createVisualReactivity,VisualReactivitySchema} from './visual-reactivity.js';
import {AestheticPolicySchema} from '../graphics/aesthetic-runtime.js';
import {AmbientFieldSchema} from '../materials/ambient-field.js';
const Id=z.string().regex(/^[a-z][a-z0-9.-]{0,95}$/);
export const ExperienceRuntimeSchema=z.strictObject({schemaVersion:z.literal(1),reactivity:VisualReactivitySchema,presets:z.array(MixerPresetSchema).max(256),compositions:z.array(z.strictObject({composition:InstrumentCompositionSchema,modulation:VisualModulationSchema.optional()})).max(64)});
type Authority=Parameters<typeof createVisualReactivity>[1]&{inputs:ReadonlySet<string>};
type Frame=ReturnType<ReturnType<typeof compileInstrumentComposition>['sample']>;
export function createExperienceRuntime(input:unknown,authority:Authority,policyInput:unknown,ambientInput:unknown){
 const spec=ExperienceRuntimeSchema.parse(input),policy=AestheticPolicySchema.parse(policyInput),ambient=AmbientFieldSchema.parse(ambientInput);
 const library=createMixerPresetLibrary(spec.presets,policy,ambient),allowedInputs=new Set(authority.inputs);
 const plans=new Map<string,{durationMs:number;sample:(ms:number,inputs:ReadonlyMap<string,number>)=>Frame}>();
 for(const item of spec.compositions){
 const id=item.composition.id;if(plans.has(id)||!authority.compositions.has(id))throw Error('RUNTIME_COMPOSITION_DENIED');
 const plan=compileInstrumentComposition(item.composition,library,policy,ambient);
 const bound=item.modulation?bindVisualModulation(plan,compileVisualModulation(item.modulation,allowedInputs),policy,ambient):undefined;
 plans.set(id,{durationMs:item.composition.durationMs,sample:bound?bound.sample:(ms)=>plan.sample(ms)});
 }
 for(const rule of spec.reactivity.rules){const p=plans.get(rule.compositionRef);if(!p||p.durationMs!==rule.durationMs)throw Error('RUNTIME_CUE_DURATION_MISMATCH');}
 const router=createVisualReactivity(spec.reactivity,authority);
 let disposed=false;
 const guard=()=>{if(disposed)throw Error('RUNTIME_DISPOSED');};
 function sample(inputs:ReadonlyMap<string,number>=new Map()){
 guard();const state=router.snapshot();
 const cues=[...state.cues].sort((a,b)=>a.priority-b.priority||(a.ruleId<b.ruleId?-1:a.ruleId>b.ruleId?1:0)||(a.eventId<b.eventId?-1:a.eventId>b.eventId?1:0));
 // Independent cue frames preserve target identity. Renderer owns target-specific arbitration.
 return {scope:{...spec.reactivity.scope},revision:spec.reactivity.revision,timeMs:state.timeMs,cues:cues.map(c=>({...c,frame:plans.get(c.compositionRef)!.sample(c.localMs,inputs)}))};
 }
 return {dispatch(event:unknown){guard();return router.dispatch(event);},advance(ms:number){guard();return router.advance(ms);},sample,dispose(){disposed=true;plans.clear();},snapshot(){guard();return router.snapshot();}};
}
