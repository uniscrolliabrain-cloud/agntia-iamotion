// Explicitly enabled, trusted local operator only. Never deploy this as a public API.
import {mkdtemp,writeFile,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const LIMIT=258*1024*1024, OUTPUT_LIMIT=64*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const loopback=a=>a==='127.0.0.1'||a==='::ffff:127.0.0.1';
function json(res,code,body){
 if(res.destroyed||res.headersSent)return;
 res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(JSON.stringify(body));
}
export function localStudioExport(){
 let busy=false;
 return {name:'iamotion-local-export',configureServer(server){
  if(process.env.IAMOTION_LOCAL_EXPORT!=='1')return;
  server.middlewares.use('/__iamotion/export',async(req,res)=>{
   const host=req.headers.host??'';
   // Restrict both TCP peer and Host; reject DNS rebinding and cross-origin requests.
   if(!loopback(req.socket.remoteAddress)||!/^127\.0\.0\.1:[0-9]{1,5}$/.test(host)||req.headers['x-iamotion-local']!=='1'||
      (req.headers.origin!==undefined&&req.headers.origin!=='http://'+host)||
      (req.method==='POST'&&req.headers.origin!=='http://'+host)){
    json(res,403,{error:'LOCAL_EXPORT_ORIGIN'});return;
   }
   if(req.method==='GET'){json(res,200,{enabled:true,scope:'trusted-local',maxBytes:LIMIT});return;}
   if(req.method!=='POST'){json(res,405,{error:'LOCAL_EXPORT_METHOD'});return;}
   if(busy){json(res,409,{error:'LOCAL_EXPORT_BUSY'});return;}
   const length=Number(req.headers['content-length']),type=req.headers['content-type']??'';
   if(!Number.isSafeInteger(length)||length<1||length>LIMIT||!type.startsWith('multipart/form-data;')){
    json(res,413,{error:'LOCAL_EXPORT_BODY'});return;
   }
   busy=true;
   const ctl=new AbortController(),abort=()=>ctl.abort();
   req.once('aborted',abort);res.once('close',abort);
   const timer=setTimeout(abort,180000);
   let dir;
   try{
    const chunks=[];let total=0;
    for await(const chunk of req){ctl.signal.throwIfAborted();total+=chunk.length;if(total>length||total>LIMIT)throw Error('LOCAL_EXPORT_BODY');chunks.push(chunk);}
    if(total!==length)throw Error('LOCAL_EXPORT_BODY');
    const form=await new Request('http://127.0.0.1/',{method:'POST',headers:{'content-type':type},body:Buffer.concat(chunks,total)}).formData();
    ctl.signal.throwIfAborted();
    const projects=form.getAll('project');
    if(projects.length!==1||typeof projects[0]!=='string'||projects[0].length>1024*1024)throw Error('LOCAL_EXPORT_PROJECT');
    const {StudioProjectSchema}=await import('../../dist/index.js');
    const {exportProject}=await import('../../lab/scripts/export-studio-project.mjs');
    const project=StudioProjectSchema.parse(JSON.parse(projects[0]));
    const needed=new Map((project.document.media?.assets??[]).map(a=>[a.binaryId,a]));
    const parts=[...form.entries()].filter(([key])=>key!=='project');
    if(parts.length!==needed.size)throw Error('LOCAL_EXPORT_ASSETS');
    dir=await mkdtemp(join(tmpdir(),'iamotion-ui-'));
    const files=new Map();
    for(const [key,file] of parts){
     ctl.signal.throwIfAborted();
     const a=needed.get(key);
     if(!a||files.has(key)||typeof file==='string'||file.size!==a.bytes)throw Error('LOCAL_EXPORT_ASSETS');
     const bytes=Buffer.from(await file.arrayBuffer());if(sha(bytes)!==key)throw Error('LOCAL_EXPORT_ASSET_HASH');
     const path=join(dir,key);await writeFile(path,bytes);files.set(key,path);
    }
    const output=join(dir,'render.mp4');
    const receipt=await exportProject(project,async key=>files.get(key)??null,output,{signal:ctl.signal});
    ctl.signal.throwIfAborted();
    if((await stat(output)).size>OUTPUT_LIMIT)throw Error('LOCAL_EXPORT_OUTPUT_BUDGET');
    const bytes=await readFile(output);if(sha(bytes)!==receipt.sha256)throw Error('LOCAL_EXPORT_VERIFY');
    ctl.signal.throwIfAborted();
    res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':bytes.length,'Content-Disposition':'attachment; filename="iamotion.mp4"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-IAMotion-SHA256':receipt.sha256,'X-IAMotion-Revision':String(receipt.revision)});
    res.end(bytes);
   }catch(e){
    // No raw stack, absolute path, ffmpeg stderr or user-supplied filename in response.
    const msg=e instanceof Error?e.message:'';
    const safe=/^(?:LOCAL_EXPORT|EXPORT|STUDIO)_[A-Z_]+$/.test(msg)?msg:'LOCAL_EXPORT_FAILED';
    json(res,ctl.signal.aborted?408:422,{error:ctl.signal.aborted?'LOCAL_EXPORT_CANCELLED':safe});
   }finally{
    clearTimeout(timer);req.removeListener('aborted',abort);res.removeListener('close',abort);
    try{if(dir)await rm(dir,{recursive:true,force:true});}finally{busy=false;}
   }
  });
 }};
}
