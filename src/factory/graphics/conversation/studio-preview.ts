import {publishStudioTemplate} from './studio-publication.js';
import {createConversationBrowserAdapter} from './browser-adapter.js';
import {createConversationSpecimen} from './laboratory.js';
/** Host owns semantic DOM; preview owns only ornamental bindings. */
export function mountStudioPreview(root:HTMLElement,document:unknown,slotsByBlock:ReadonlyMap<string,ReadonlyMap<string,HTMLElement>>,count:number){
 const published=publishStudioTemplate(document,'studio-preview',1);
 const specimen=createConversationSpecimen(count,published.reducedMotion);
 const adapter=createConversationBrowserAdapter(root,published.field,published.registry,published.intensity);
 try{
 for(const b of specimen.blocks){
 const slots=slotsByBlock.get(b.id);if(!slots)throw Error('MISSING_PREVIEW_BLOCK');
 const input={templateId:'studio-preview',templateVersion:1,slots:b.input.slots.map(s=>({id:s.id,role:s.role})),reducedMotion:published.reducedMotion};
 if(!adapter.admit(b.id,1,input,slots,published.preset))throw Error('PREVIEW_ADMISSION_FAILED');
 }
 return {dispose:()=>adapter.dispose(),specimen};
 }catch(error){adapter.dispose();throw error;}
}
