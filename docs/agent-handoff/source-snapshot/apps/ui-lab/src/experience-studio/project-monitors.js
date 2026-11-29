import {createStudioProjectSession} from '../../../../src/sdk/studio-project-session.ts';
import {el} from './components.js';
const desks=['composition','choreography','optics','sculpture','spatial','direction'];
const modes={original:'Original',live:'En vivo',compare:'Comparar',geometry:'Geometría',isolated:'Aislado',context:'Contexto',revision:'Revisión',camera:'Cámara'};
export function mountProjectMonitors(root){
 const scope={tenantId:'demo',workspaceId:'studio'},resources=[],urls=new Map(),views=new Map();let session,serial=0;
 const selector=el('select',{'aria-label':'Recurso activo'}),status=el('output',{'aria-live':'polite'},'Selecciona una imagen local para comenzar');
 const file=el('input',{type:'file',accept:'image/png,image/jpeg,image/webp','aria-label':'Importar referencia visual'});
 const history=el('ol',{class:'project-history'}),toolbar=el('section',{class:'project-toolbar'},el('strong',{},'Proyecto creativo'),file,selector,status,history);
 root.prepend(toolbar);
 function rebuild(active){
 const old=session?.exportProject();
 // Preserve existing history: resource additions are currently supported only before first edit.
 if(old?.history.length)throw Error('Exporta el proyecto antes de añadir otro recurso');
 const next=createStudioProjectSession({schemaVersion:1,id:'local-studio',scope,resources,activeResourceId:active},{scope,refs:new Set(resources.map(r=>r.originalRef)),actors:new Set(['operator']),instruments:new Set(['note'])});
 session?.dispose();session=next;
 selector.replaceChildren(...resources.map(r=>el('option',{value:r.id},r.label)));selector.value=active;refresh();
 }
 function image(ref,label){const url=urls.get(ref);return url?el('img',{src:url,alt:label}):el('p',{},'Referencia no disponible');}
 function refresh(){
 if(!session)return;const s=session.snapshot();status.value=s.resource.label+' · revisión '+s.revision;
 history.replaceChildren(...s.history.slice(-12).reverse().map(h=>el('li',{},'R'+h.revision+' · '+h.desk+' · '+(h.instruction??h.instrument))));
 for(const [desk,v] of views){const m=s.monitors[desk];v.select.value=m.mode;v.stage.replaceChildren();
 if(m.mode==='original')v.stage.append(image(s.resource.originalRef,s.resource.label));
 else if(m.mode==='revision'){v.stage.append(image(s.resource.originalRef,s.resource.label),el('p',{},'Registro R'+m.revision+' · sin reconstrucción visual'));}
 else v.stage.append(el('p',{},'Renderizador contextual aún no conectado'));
 v.title.textContent=s.resource.label+' · '+modes[m.mode];}
 }
 file.addEventListener('change',()=>{const f=file.files?.[0];if(!f)return;try{
 if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20*1024*1024||resources.length>=64)throw Error('Archivo no admitido o límite alcanzado');
 if(session?.snapshot().revision)throw Error('Exporta el proyecto antes de añadir otro recurso');
 const id='resource-'+(++serial),ref='local-'+id,url=URL.createObjectURL(f);urls.set(ref,url);resources.push({id,kind:'image',label:f.name.slice(0,160),originalRef:ref,contextRefs:[]});try{rebuild(id);}catch(e){resources.pop();urls.delete(ref);URL.revokeObjectURL(url);throw e;}
 }catch(e){status.value=String(e.message??e);}finally{file.value='';}});
 selector.addEventListener('change',()=>{session?.selectResource(selector.value);refresh();});
 for(const [i,desk] of desks.entries()){
 const section=root.querySelector('#desk-0'+(i+1));if(!section)continue;
 const title=el('strong',{},'Sin recurso activo'),stage=el('div',{class:'project-monitor-stage'},'Importa una referencia visual'),select=el('select',{'aria-label':'Perspectiva '+desk},...Object.entries(modes).map(([k,v])=>{const o=el('option',{value:k},v);if(k!=='original'&&k!=='live')o.disabled=true;return o;}));
 select.value='live';select.addEventListener('change',()=>{if(session){session.setMonitor(desk,{mode:select.value});refresh();}});
 const note=el('input',{type:'text',maxlength:4000,placeholder:'Instrucción o nota de edición','aria-label':'Nota '+desk});
 const save=el('button',{onclick:()=>{if(!session||!note.value.trim())return;const s=session.snapshot();session.commit(s.revision,s.resource.id,desk,{instrument:'note',parameters:{},instruction:note.value,actorId:'operator',atMs:Date.now()});note.value='';refresh();}},'Registrar nota');
 section.querySelector('.desk-body').prepend(el('section',{class:'panel project-monitor'},title,select,stage,note,save));views.set(desk,{title,stage,select});
 }
 const exportButton=el('button',{onclick:()=>{if(!session)return;const url=URL.createObjectURL(new Blob([JSON.stringify(session.exportProject(),null,2)],{type:'application/json'}));const a=el('a',{href:url,download:'studio-project.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}},'Exportar registro');toolbar.append(exportButton);
 return ()=>{session?.dispose();for(const url of urls.values())URL.revokeObjectURL(url);urls.clear();};
}
