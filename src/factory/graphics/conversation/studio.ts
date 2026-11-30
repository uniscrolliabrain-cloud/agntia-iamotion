import {z} from 'zod';
import {EffectPresetSchema,effectPresets,sampleConversationEffect} from './effects.js';
import {samplePerceptualField} from './perceptual-core.js';
import {planCascade} from './temporal-core.js';
const Profile=z.strictObject({durationMs:z.number().int().min(0).max(1200),staggerMs:z.number().int().min(0).max(200),budgetMs:z.number().int().min(0).max(1200)});
export const StudioDocumentSchema=z.strictObject({version:z.literal(1),preset:EffectPresetSchema,arrival:Profile,scroll:z.strictObject({top:z.number().min(.05).max(.35),bottom:z.number().min(.05).max(.35),intensity:z.number().min(0).max(1)}),reducedMotion:z.boolean()});
export type StudioDocument=z.infer<typeof StudioDocumentSchema>;
export function createStudioDocument():StudioDocument{return StudioDocumentSchema.parse({version:1,preset:effectPresets['ceramic-editorial'],arrival:{durationMs:160,staggerMs:45,budgetMs:350},scroll:{top:.15,bottom:.15,intensity:1},reducedMotion:false});}
export function createConversationStudio(initial:unknown=createStudioDocument()){
 let document=StudioDocumentSchema.parse(initial),revision=0;
 const undo:StudioDocument[]=[],redo:StudioDocument[]=[];
 const snapshot=()=>({revision,document:structuredClone(document)});
 const check=(expected:number)=>{if(expected!==revision)throw Error('STALE_STUDIO_REVISION');};
 const push=(stack:StudioDocument[],d:StudioDocument)=>{stack.push(d);if(stack.length>64)stack.shift();};
 return {snapshot,
 replace(expected:number,next:unknown){check(expected);const validated=StudioDocumentSchema.parse(next);push(undo,document);redo.length=0;document=validated;revision++;return snapshot();},
 undo(expected:number){check(expected);const previous=undo.pop();if(previous){push(redo,document);document=previous;revision++;}return snapshot();},
 redo(expected:number){check(expected);const next=redo.pop();if(next){push(undo,document);document=next;revision++;}return snapshot();},
 previewArrival(count:number){const p=document.arrival;return planCascade(count,p.durationMs,p.staggerMs,document.reducedMotion?0:p.budgetMs);},
 previewScroll(position:number){const p=samplePerceptualField(position,0,1,document.scroll,document.reducedMotion).intensity;return sampleConversationEffect(document.preset,1-(1-p)*document.scroll.intensity,document.reducedMotion);}
 };
}
