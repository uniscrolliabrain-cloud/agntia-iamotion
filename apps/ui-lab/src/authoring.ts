import {createMotionDocumentStore} from '../../../src/sdk/motion-document.js';
import {inspectLocalMedia,compileLocalMediaTimeline,sampleLocalMediaTimeline,type LocalMediaRecord} from '../../../src/sdk/local-media.js';
import {compileStudioScene,StudioProjectSchema,StudioLookSchema,defaultStudioLook} from '../../../src/sdk/studio-project.js';
import {createProjectedFilmRenderer} from '../../../src/factory/renderers/projected-film.js';
const root=document.querySelector<HTMLElement>('#motion-authoring');
if(root){
 const get=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#author-'+id)!;
 const input=(id:string)=>get<HTMLInputElement>(id),select=(id:string)=>get<HTMLSelectElement>(id),button=(id:string)=>get<HTMLButtonElement>(id);
 const status=get('status'),stage=get('viewport'),image=get<HTMLImageElement>('image'),overlays=get('overlays');
 const assets=new Map<string,{record:LocalMediaRecord;file:File;url:string}>();
 const nodes=new Map<string,HTMLImageElement|HTMLVideoElement|HTMLAudioElement>();
 const fps=24,durationMs=4000,titleDefault='Materia en movimiento';
 const scene={version:1,id:'studio-scene',durationMs,layers:[
 {id:'ring',kind:'annular',startMs:0,durationMs,geometry:{inner:1.04,outer:1.48,depth:.38,bevel:.07,start:.2,sweep:5.7,segments:24}},
 {id:'ribbon',kind:'organic-mesh',startMs:0,durationMs,geometry:{points:[[-1.4,-.6,.6],[-.7,.7,.5],[.6,-.6,.5],[1.4,.7,.6]],segments:24,sides:10,width:.15,depth:.08,twist:2,wave:.2,phase:0}},
 {id:'particles',kind:'organic',startMs:0,durationMs,form:'constellation',field:{seed:823,count:120,drag:2,speed:1.2,spring:7,flow:.6,vortex:1,frequency:4}},
 {id:'surface',kind:'surface',startMs:0,durationMs,stage:1},
 {id:'title',kind:'editorial',startMs:0,durationMs,textId:'title',motion:{durationMs:600,staggerMs:0,groups:[{start:0,end:titleDefault.length}],displacementEm:.5,blurPx:0,opticalSize:[48,72],weight:[450,400],intensity:1}}
 ]};
 const initial={schemaVersion:1,id:'studio-demo',revision:0,target:{previewId:'studio',componentId:'av04',sourceRevision:'0'.repeat(40)},composition:{kind:'scene',spec:scene}};
 let store=createMotionDocumentStore(initial),title=titleDefault,selected='ring',time=0,playing=false,raf=0,baseTime=0,origin=0,previewUrl='',importAbort:AbortController|undefined;
 let look=defaultStudioLook();
 const titlePast:string[]=[],titleFuture:string[]=[];
 let renderer:ReturnType<typeof createProjectedFilmRenderer>,mediaPlan:ReturnType<typeof compileLocalMediaTimeline>|undefined;
 let width=540,height=960,clipSerial=0;
 let exportReady=false,exportAbort:AbortController|undefined;
 const error=(e:unknown)=>status.textContent=e instanceof Error?e.message:'Operación rechazada';
 const announce=(message:string)=>status.textContent=message;
 function compile(candidate:ReturnType<typeof store.snapshot>,label:string,format:string){return compileStudioScene(candidate,label,format,matchMedia('(prefers-reduced-motion: reduce)').matches,look);}
 function rebuild(){const c=compile(store.snapshot(),title,select('format').value);renderer=c.next;mediaPlan=c.media;width=c.width;height=c.height;stage.style.aspectRatio=width+'/'+height;}
 function stop(){playing=false;cancelAnimationFrame(raf);button('play').textContent='Reproducir';for(const n of nodes.values())if(n instanceof HTMLMediaElement)n.pause();}
 function frameIndex(){const d=store.snapshot();return Math.min(Math.ceil(d.composition.spec.durationMs*fps/1000)-1,Math.floor(time*fps/1000));}
 function draw(){
  const f=renderer.render(frameIndex()),url=URL.createObjectURL(new Blob([f.svg],{type:'image/svg+xml'}));const previous=previewUrl;previewUrl=url;image.src=url;if(previous)URL.revokeObjectURL(previous);
  get('clock').textContent=(time/1000).toFixed(2)+' s · F'+f.frame;input('seek').value=String(time);root.dataset.frame=String(f.frame);
  const active=mediaPlan?sampleLocalMediaTimeline(mediaPlan,time):{visual:[],audio:[],captions:[]};
  root.dataset.missingMedia='false';
  const present=new Set([...active.visual,...active.audio].map(c=>c.id));
  for(const [id,n] of nodes)if(!present.has(id)){if(n instanceof HTMLMediaElement)n.pause();n.remove();nodes.delete(id);}
  for(const clip of [...active.visual,...active.audio]){
   const asset=assets.get(clip.binaryId);if(!asset){root.dataset.missingMedia='true';continue;}
   let node=nodes.get(clip.id);
   if(!node||node.dataset.binary!==clip.binaryId){if(node instanceof HTMLMediaElement)node.pause();node?.remove();node=document.createElement(asset.record.media.kind==='image'?'img':asset.record.media.kind==='video'?'video':'audio');node.dataset.binary=clip.binaryId;node.src=asset.url;if(node instanceof HTMLVideoElement){node.muted=true;node.playsInline=true;}if(node instanceof HTMLImageElement)node.alt=asset.file.name;nodes.set(clip.id,node);overlays.append(node);}
   if('x' in clip){node.style.left=100*clip.x/540+'%';node.style.top=100*clip.y/960+'%';node.style.width=100*clip.width/540+'%';node.style.height=100*clip.height/960+'%';}
   if(node instanceof HTMLMediaElement){if('level' in clip)node.volume=clip.level;const target=clip.sourceMs/1000;if(node.readyState>=1&&Math.abs(node.currentTime-target)>(playing?.18:.02))node.currentTime=target;if(playing&&node.paused)void node.play().catch(()=>{});if(!playing)node.pause();}
  }
 }
 function rows(){const d=store.snapshot();if(d.composition.kind!=='scene')return [];return [...d.composition.spec.layers.map(l=>({id:l.id,kind:l.kind,start:l.startMs,duration:l.durationMs})),...(d.media?.visual??[]).map(l=>({id:l.id,kind:'visual',start:l.startTick,duration:l.endTick-l.startTick})),...(d.media?.audio??[]).map(l=>({id:l.id,kind:'audio',start:l.startTick,duration:l.endTick-l.startTick}))];}
 function refresh(){
  const d=store.snapshot(),list=rows(),total=d.composition.spec.durationMs;
  if(!list.some(l=>l.id===selected))selected=list[0]?.id??'';
  select('layer').replaceChildren(...list.map(l=>{const o=document.createElement('option');o.value=l.id;o.textContent=l.id+' · '+l.kind;return o;}));select('layer').value=selected;
  const l=list.find(l=>l.id===selected);input('start').value=String(l?.start??0);input('duration').value=String(l?.duration??0);input('seek').max=String(total-1);time=Math.min(time,total-1);
  get('tracks').replaceChildren(...list.map(l=>{const row=document.createElement('div');row.className='author-track';const label=document.createElement('span');label.textContent=l.id;const rail=document.createElement('div');rail.className='author-rail';const bar=document.createElement('button');bar.textContent=l.kind;bar.style.left=100*l.start/total+'%';bar.style.width=100*l.duration/total+'%';bar.setAttribute('aria-pressed',String(l.id===selected));bar.onclick=()=>{selected=l.id;refresh();};rail.append(bar);row.append(label,rail);return row;}));
  get('revision').textContent='R'+d.revision;root.dataset.revision=String(d.revision);draw();
 }
 function transaction(fn:()=>unknown,record=true){stop();const before=store.snapshot().revision,oldTitle=title;try{fn();if(record&&store.snapshot().revision!==before){titlePast.push(oldTitle);if(titlePast.length>64)titlePast.shift();titleFuture.length=0;}rebuild();refresh();announce('Revisión '+store.snapshot().revision+' · edición local');}catch(e){error(e);}}
 function candidateEdit(edits:unknown[]){const d=store.snapshot(),trial=createMotionDocumentStore(d);const command={expectedRevision:d.revision,edits};compile(trial.edit(command),title,select('format').value);store.edit(command);}
 function candidateMedia(media:unknown){const d=store.snapshot(),trial=createMotionDocumentStore(d),command={expectedRevision:d.revision,media};compile(trial.setMedia(command),title,select('format').value);store.setMedia(command);}
 function timeline(){const d=store.snapshot();return d.media??{schemaVersion:1 as const,durationTicks:d.composition.spec.durationMs,assets:[],visual:[],audio:[],captions:[]};}
 function addClip(binaryId:string){transaction(()=>{const a=assets.get(binaryId)!;const t=timeline(),record=a.record;if(!t.assets.some(x=>x.binaryId===binaryId))t.assets.push(record);const end=Math.min(t.durationTicks,time+(record.media.kind==='image'?1500:record.media.durationMs)),id='clip-'+(++clipSerial)+'-'+crypto.randomUUID().slice(0,8);if(end<=time)throw Error('Sin espacio temporal');if(record.media.kind==='audio')t.audio.push({id,binaryId,startTick:time,endTick:end,sourceStartMs:0,gain:.7,fadeIn:0,fadeOut:0});else t.visual.push({id,binaryId,startTick:time,endTick:end,sourceStartMs:0,x:24,y:24,width:160,height:Math.max(1,Math.round(160*record.media.height/record.media.width))});candidateMedia(t);selected=id;});}
 function library(){get('assets').replaceChildren(...[...assets].map(([id,a])=>{const item=document.createElement('div');item.className='author-asset';const name=document.createElement('span');name.textContent=a.file.name;const b=document.createElement('button');b.textContent='+ Timeline';b.onclick=()=>addClip(id);item.append(name,b);return item;}));root.dataset.assets=String(assets.size);}
 async function probe(snapshot:Blob,mime:string,signal:AbortSignal){
  if(!['image/png','image/jpeg','image/webp','video/mp4','video/webm','audio/wav','audio/mpeg','audio/mp4','audio/ogg','audio/webm'].includes(mime))throw Error('Formato multimedia no admitido');
  const url=URL.createObjectURL(new Blob([snapshot],{type:mime}));const n=mime.startsWith('image/')?new Image():document.createElement(mime.startsWith('video/')?'video':'audio');
  try{
   await new Promise<void>((resolve,reject)=>{let timer:number;const clean=()=>{clearTimeout(timer);n.removeEventListener('load',ok);n.removeEventListener('loadedmetadata',ok);n.removeEventListener('error',bad);signal.removeEventListener('abort',bad);};const ok=()=>{clean();resolve();},bad=()=>{clean();reject(Error('No se pudo decodificar el archivo'));};timer=window.setTimeout(bad,10000);n.addEventListener(n instanceof HTMLImageElement?'load':'loadedmetadata',ok,{once:true});n.addEventListener('error',bad,{once:true});signal.addEventListener('abort',bad,{once:true});if(signal.aborted){bad();return;}if(n instanceof HTMLMediaElement)n.preload='metadata';n.src=url;});
   if(n instanceof HTMLImageElement)return {kind:'image',mime,width:n.naturalWidth,height:n.naturalHeight};
   const durationMs=Math.floor(n.duration*1000);return n instanceof HTMLVideoElement?{kind:'video',mime,width:n.videoWidth,height:n.videoHeight,durationMs}:{kind:'audio',mime,durationMs};
  }finally{n.removeAttribute('src');if(n instanceof HTMLMediaElement)n.load();URL.revokeObjectURL(url);}
 }
 input('files').onchange=async()=>{if(importAbort)return;const controller=new AbortController();importAbort=controller;button('cancel-import').disabled=false;input('files').disabled=true;try{for(const file of Array.from(input('files').files??[])){controller.signal.throwIfAborted();if(assets.size>=64||[...assets.values()].reduce((s,a)=>s+a.record.bytes,0)+file.size>256*1024*1024)throw Error('Presupuesto multimedia superado');const mime=file.type==='audio/x-wav'?'audio/wav':file.type;const record=await inspectLocalMedia(file,b=>probe(b,mime,controller.signal),controller.signal);if(!assets.has(record.binaryId))assets.set(record.binaryId,{record,file,url:URL.createObjectURL(file)});library();}announce('Archivos importados · '+assets.size);}catch(e){error(e);}finally{importAbort=undefined;button('cancel-import').disabled=true;input('files').disabled=false;input('files').value='';}};
 button('cancel-import').onclick=()=>importAbort?.abort();
 select('layer').onchange=()=>{selected=select('layer').value;refresh();};
 input('seek').oninput=()=>{stop();time=Number(input('seek').value);draw();};
 button('step').onclick=()=>{stop();time=Math.min(Number(input('seek').max),Math.ceil((frameIndex()+1)*1000/fps));draw();};
 button('play').onclick=()=>{if(playing){stop();return;}if(time>=Number(input('seek').max))time=0;playing=true;button('play').textContent='Pausa';origin=performance.now();baseTime=time;const tick=(now:number)=>{if(!playing)return;time=Math.min(Number(input('seek').max),Math.floor(baseTime+now-origin));draw();if(time>=Number(input('seek').max))stop();else raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);};
 button('apply').onclick=()=>transaction(()=>{const startMs=Number(input('start').value),durationMs=Number(input('duration').value),t=timeline();const clip=[...t.visual,...t.audio].find(c=>c.id===selected);if(clip){clip.startTick=startMs;clip.endTick=startMs+durationMs;candidateMedia(t);}else candidateEdit([{op:'move',id:selected,startMs},{op:'resize',id:selected,durationMs}]);});
 button('remove').onclick=()=>transaction(()=>{const t=timeline();if([...t.visual,...t.audio].some(c=>c.id===selected)){t.visual=t.visual.filter(c=>c.id!==selected);t.audio=t.audio.filter(c=>c.id!==selected);candidateMedia(t);}else candidateEdit([{op:'remove',id:selected}]);});
 // Text stays in the project envelope; edit the group boundary atomically.
 button('title-apply').onclick=()=>transaction(()=>{const next=input('title-text').value.trim();if(!next)throw Error('Titular vacío');const d=store.snapshot();if(d.composition.kind!=='scene')return;const l=d.composition.spec.layers.find(l=>l.id==='title'&&l.kind==='editorial');if(!l||l.kind!=='editorial')throw Error('Capa titular ausente');const edits=[{op:'replace-layer',id:l.id,layer:{...l,motion:{...l.motion,groups:[{start:0,end:next.length}]}}}];const command={expectedRevision:d.revision,edits};const trial=createMotionDocumentStore(d);compile(trial.edit(command),next,select('format').value);store.edit(command);title=next;});
 function history(redo:boolean){transaction(()=>{const current=store.snapshot(),stack=redo?titleFuture:titlePast,other=redo?titlePast:titleFuture;if(!stack.length)throw Error(redo?'Nada que rehacer':'Nada que deshacer');const nextTitle=stack.at(-1)!;if(redo)store.redo(current.revision);else store.undo(current.revision);stack.pop();other.push(title);title=nextTitle;input('title-text').value=title;},false);}
 button('undo').onclick=()=>history(false);button('redo').onclick=()=>history(true);
 select('format').onchange=()=>transaction(()=>{});
 function download(name:string,data:string,type:string){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 const envelope=()=>({schemaVersion:1,look,document:store.snapshot(),title,format:select('format').value,brief:get<HTMLTextAreaElement>('prompt').value,attachments:[...assets.values()].map(a=>({name:a.file.name,...a.record}))});
 function exportState(){button('mp4').disabled=!exportReady||!!exportAbort;button('cancel-mp4').disabled=!exportAbort;}
 const endpoint='/__iamotion/export',headers={'X-IAMotion-Local':'1'};
 async function checkExport(){try{const r=await fetch(endpoint,{headers,cache:'no-store'});exportReady=r.ok&&(await r.json()).enabled===true;}catch{exportReady=false;}exportState();}
 button('mp4').onclick=async()=>{
  if(!exportReady||exportAbort)return;
  stop();const ctl=new AbortController();exportAbort=ctl;exportState();
  try{
   const project=StudioProjectSchema.parse(envelope()),revision=project.document.revision;
   const form=new FormData();form.append('project',JSON.stringify(project));
   for(const a of project.document.media?.assets??[]){const local=assets.get(a.binaryId);if(!local)throw Error('Adjunto ausente: reimporta los archivos del proyecto');form.append(a.binaryId,local.file,a.binaryId);}
   announce('Exportando revisión '+revision+' · motor local');
   const response=await fetch(endpoint,{method:'POST',headers,body:form,signal:ctl.signal});
   if(!response.ok){const err=await response.json().catch(()=>({error:'LOCAL_EXPORT_FAILED'}));throw Error(err.error??'LOCAL_EXPORT_FAILED');}
   if(response.headers.get('content-type')!=='video/mp4'||response.headers.get('x-iamotion-revision')!==String(revision))throw Error('Respuesta de render no válida');
   const blob=await response.blob();if(!blob.size||blob.size>64*1024*1024)throw Error('Tamaño de vídeo no válido');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
   if(digest!==response.headers.get('x-iamotion-sha256'))throw Error('Hash de vídeo incorrecto');
   ctl.signal.throwIfAborted();
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='iamotion-r'+revision+'.mp4';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   announce('MP4 verificado · revisión '+revision);
  }catch(e){if(ctl.signal.aborted)announce('Exportación cancelada');else error(e);}
  finally{exportAbort=undefined;exportState();}
 };
 button('cancel-mp4').onclick=()=>exportAbort?.abort();
 void checkExport();
 button('export').onclick=()=>download('iamotion-project.json',JSON.stringify(envelope(),null,2),'application/json');
 button('brief').onclick=()=>download('iamotion-brief.json',JSON.stringify(envelope(),null,2),'application/json');
 button('frame-export').onclick=()=>download('iamotion-frame.svg',renderer.render(frameIndex()).svg,'image/svg+xml');
 button('open').onclick=()=>input('project-file').click();
 input('project-file').onchange=async()=>{stop();try{const file=input('project-file').files?.[0];if(!file||file.size>1024*1024)throw Error('Proyecto no válido');const p=StudioProjectSchema.parse(JSON.parse(await file.text()));const candidate=createMotionDocumentStore(p.document);compileStudioScene(candidate.snapshot(),p.title,p.format,false,p.look);look=p.look??defaultStudioLook();syncLook();store=candidate;title=p.title;input('title-text').value=title;select('format').value=p.format;get<HTMLTextAreaElement>('prompt').value=p.brief;titlePast.length=0;titleFuture.length=0;time=0;rebuild();refresh();const missing=(store.snapshot().media?.assets??[]).filter(a=>!assets.has(a.binaryId)).length;announce('Proyecto abierto'+(missing?' · '+missing+' adjuntos ausentes; reimporta por hash':' · adjuntos disponibles'));}catch(e){error(e);}finally{input('project-file').value='';}};
 window.addEventListener('pagehide',()=>{stop();importAbort?.abort();exportAbort?.abort();if(previewUrl)URL.revokeObjectURL(previewUrl);for(const a of assets.values())URL.revokeObjectURL(a.url);},{once:true});
 const hex=(v:number[])=>'#'+v.map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('');
 const rgb=(v:string)=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)/255);
 function syncLook(){for(const k of ['gold','accent','background'] as const)input(k).value=hex(look[k]);for(const k of ['light','roughness','fov','orbit'] as const)input(k).value=String(look[k]);}
 button('look-apply').onclick=()=>{stop();try{const next=StudioLookSchema.parse({schemaVersion:1,gold:rgb(input('gold').value),accent:rgb(input('accent').value),background:rgb(input('background').value),light:Number(input('light').value),roughness:Number(input('roughness').value),fov:Number(input('fov').value),orbit:Number(input('orbit').value)});compileStudioScene(store.snapshot(),title,select('format').value,false,next).next.render(frameIndex());look=next;rebuild();draw();announce('Dirección artística aplicada · guardada con proyecto');}catch(e){error(e);}};
 syncLook();
 rebuild();refresh();library();announce('Studio local listo · sin proveedor LLM');
}
