import {z} from 'zod';
import {MotionSpec} from '../../contracts.js';
const ref=z.string().trim().min(1).max(256);
const digest=z.string().regex(/^[a-f0-9]{64}$/);
export const motionBriefSchema=z.object({projectRef:ref,brandRevisionRef:ref,objectiveRef:ref,spec:MotionSpec,context:z.enum(['web','video']),assets:z.array(z.object({id:ref,revisionHash:digest,rightsEvidenceRef:ref}).strict()).max(32),reducedMotion:z.discriminatedUnion('kind',[z.object({kind:z.literal('static'),fallbackRef:ref}).strict(),z.object({kind:z.literal('alternative'),specRef:ref}).strict(),z.object({kind:z.literal('missing')}).strict()])}).strict();
export function prepareMotionBrief(raw:unknown){
 const x=motionBriefSchema.parse(raw);
 if(new Set(x.assets.map(a=>a.id)).size!==x.assets.length)throw Error('DUPLICATE_ASSET');
 const ids=new Set(x.assets.map(a=>a.id));
 const blockers=x.spec.assetIds.filter(id=>!ids.has(id)).map(id=>'asset:'+id);
 if(x.context==='web'&&x.reducedMotion.kind==='missing')blockers.push('reduced_motion');
 return {...x,blockers,state:blockers.length?'needs_input':'review_required',authorizesRender:false as const};
}
export const motionEvidenceSchema=z.object({projectRef:ref,revisionHash:digest,output:MotionSpec.shape.output,state:z.enum(['proposed','preview_ready','rendered','unknown']),receipt:z.object({projectRef:ref,revisionHash:digest,output:MotionSpec.shape.output,kind:z.enum(['preview','final']),artifactRef:ref}).strict().optional()}).strict();
export function describeMotionArtifact(raw:unknown){
 const x=motionEvidenceSchema.parse(raw),r=x.receipt;
 const bound=!!r&&r.projectRef===x.projectRef&&r.revisionHash===x.revisionHash&&r.output===x.output;
 const confirmed=bound&&((x.state==='preview_ready'&&r?.kind==='preview')||(x.state==='rendered'&&r?.kind==='final'));
 return {claim:confirmed?x.state:'unconfirmed',phase:confirmed?'result_explanation':x.state==='proposed'?'explanation':'blocked_explanation',authorizesEffect:false as const};
}
