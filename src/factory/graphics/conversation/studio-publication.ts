import {StudioDocumentSchema} from './studio.js';
import {createTemplateRegistry} from './template-registry.js';
const roles=['heading','paragraph','root','node','edge','column','metric','note','header','row','axis','bar','label','step'];
export function publishStudioTemplate(input:unknown,id:string,version:number,maxSlots=128){
 const d=StudioDocumentSchema.parse(input);
 const artifact={schemaVersion:1,id,version,roles:[...roles],durationMs:d.arrival.durationMs,staggerMs:d.arrival.staggerMs,budgetMs:d.arrival.budgetMs,maxSlots};
 const registry=createTemplateRegistry([artifact]);
 return {artifact,registry,preset:structuredClone(d.preset),field:{top:d.scroll.top,bottom:d.scroll.bottom},intensity:d.scroll.intensity,reducedMotion:d.reducedMotion};
}
