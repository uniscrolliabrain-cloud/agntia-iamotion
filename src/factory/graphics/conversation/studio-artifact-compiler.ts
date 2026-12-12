import {StudioDocumentSchema} from './studio.js';
import {publishStudioTemplate} from './studio-publication.js';
import {sealTemplateArtifact} from './published-template.js';
/** Offline compile from existing Studio authoring; no durable side effect. */
export async function compilePublishedStudioTemplate(input:unknown,id:string,version:number,maxSlots=128){
 const doc=StudioDocumentSchema.parse(input);
 const p=publishStudioTemplate(doc,id,version,maxSlots);
 return sealTemplateArtifact({schemaVersion:1,template:p.artifact,preset:p.preset,field:p.field,intensity:p.intensity,reducedMotion:p.reducedMotion});
}
