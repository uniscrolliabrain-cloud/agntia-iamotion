import {z} from 'zod';
import {TemplateArtifactSchema,createTemplateRegistry} from './template-registry.js';
import {EffectPresetSchema} from './effects.js';
import {bindPrecompiledPlan} from './precompiled-plan.js';
const Body=z.strictObject({schemaVersion:z.literal(1),template:TemplateArtifactSchema,preset:EffectPresetSchema,field:z.strictObject({top:z.number().min(.05).max(.35),bottom:z.number().min(.05).max(.35)}),intensity:z.number().min(0).max(1),reducedMotion:z.boolean()});
const Digest=z.string().regex(/^[a-f0-9]{64}$/);
const Envelope=z.strictObject({body:Body,contentHash:Digest});
export type PublishedTemplateArtifact=z.infer<typeof Envelope>;
function canonical(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value!==null&&typeof value==='object'){
  const o=value as Record<string,unknown>;
  return '{'+Object.keys(o).filter(k=>o[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';
 }
 return JSON.stringify(value);
}
async function hash(body:z.infer<typeof Body>){
 const bytes=new TextEncoder().encode(canonical(body));
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
/** Integrity envelope, not a signature, approval or persistent publication. */
export async function sealTemplateArtifact(input:unknown):Promise<PublishedTemplateArtifact>{
 const body=Body.parse(input);
 // Reuse registry validation for role and track consistency.
 createTemplateRegistry([body.template]);
 return {body,contentHash:await hash(body)};
}
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Binding=z.strictObject({templateId:Id,templateVersion:z.number().int().positive(),slots:z.array(z.strictObject({id:Id,role:Id})).max(128),reducedMotion:z.boolean()});
/** Verify against a host-supplied digest before binding. No storage or fetch. */
export async function loadPublishedTemplate(input:unknown,expectedHash:string){
 const expected=Digest.parse(expectedHash),envelope=Envelope.parse(input);
 if(envelope.contentHash!==expected||await hash(envelope.body)!==expected)throw Error('TEMPLATE_INTEGRITY_MISMATCH');
 const body=envelope.body,registry=createTemplateRegistry([body.template]);
 return {
  bind(raw:unknown){
   const request=Binding.parse(raw);
   const exact=request.templateId===body.template.id&&request.templateVersion===body.template.version;
   const plan=bindPrecompiledPlan(registry,{...request,reducedMotion:request.reducedMotion||body.reducedMotion||!exact});
   return {plan,preset:structuredClone(body.preset),field:{...body.field},intensity:body.intensity,contentHash:expected};
  }
 };
}
