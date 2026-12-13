import {readFile,writeFile,mkdir,mkdtemp,rm,stat,copyFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {StudioProjectSchema,compileStudioScene,renderCinematicFrames,inspectLocalMedia} from '../../dist/index.js';
const execute=promisify(execFile);
const sec=n=>(n/1000).toFixed(3);
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function exportProject(raw,resolveAsset,output,options={}){
 const signal=options.signal;signal?.throwIfAborted();
 if(typeof resolveAsset!=='function')throw Error('EXPORT_PROJECT_INVALID');
 const project=StudioProjectSchema.parse(raw);
 const {document:d,plan,next:renderer,media:compiled,width,height,durationMs:duration}=compileStudioScene(project.document,project.title,project.format,false,project.look);
 const media=compiled?.spec;
 const ff=async args=>execute('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',...args],{timeout:120000,signal,maxBuffer:2*1024*1024});
 const probe=async p=>JSON.parse((await execute('ffprobe',['-v','error','-show_streams','-show_format','-of','json',p],{timeout:10000,signal,maxBuffer:2*1024*1024})).stdout);
 if(media?.captions.length)throw Error('EXPORT_CAPTIONS_UNSUPPORTED');
 const temp=await mkdtemp(join(tmpdir(),'iamotion-export-'));
 try{
 const staged=join(temp,'verified.mp4');
 const inputs=['-threads','1','-c:v','librsvg','-framerate','24','-i',join(temp,'frame-%03d.svg')],filters=[],files=new Map();
 for(const a of media?.assets??[]){
  signal?.throwIfAborted();
  const p=await resolveAsset(a.binaryId);if(!p||(await stat(p)).size!==a.bytes)throw Error('EXPORT_ASSET_MISSING');
  const bytes=await readFile(p);if(hash(bytes)!==a.binaryId)throw Error('EXPORT_ASSET_HASH');
  const local=join(temp,a.binaryId);await writeFile(local,bytes);
  const inspected=await inspectLocalMedia(new Blob([bytes]),async()=>{const q=await probe(local),s=q.streams.find(s=>s.codec_type===(a.media.kind==='audio'?'audio':'video'));if(!s)throw Error('EXPORT_CODEC');return {...a.media,...(a.media.kind==='audio'?{}:{width:s.width,height:s.height}),...(a.media.kind==='image'?{}:{durationMs:Math.round(Number(q.format.duration)*1000)})};},signal);
  const m=inspected.media,expected=a.media;
  if(m.kind!==expected.kind||m.mime!==expected.mime||
   (m.kind!=='audio'&&(m.width!==expected.width||m.height!==expected.height))||
   (m.kind!=='image'&&Math.abs(m.durationMs-expected.durationMs)>1))throw Error('EXPORT_METADATA_MISMATCH');
  files.set(a.binaryId,local);
 }
 let v='0:v',i=1;
 for(const clip of media?.visual??[]){
  const a=media.assets.find(x=>x.binaryId===clip.binaryId);
  if(a.media.kind==='image')inputs.push('-loop','1','-framerate','24');
  inputs.push('-i',files.get(clip.binaryId));
  const label='clip'+i,next='v'+i;
  filters.push('['+i+':v]trim=start='+sec(clip.sourceStartMs)+':duration='+sec(clip.endTick-clip.startTick)+',scale='+Math.max(1,Math.round(clip.width*width/540))+':'+Math.max(1,Math.round(clip.height*height/960))+',setpts=PTS-STARTPTS+'+sec(clip.startTick)+'/TB['+label+']');
  filters.push('['+v+']['+label+']overlay='+Math.round(clip.x*width/540)+':'+Math.round(clip.y*height/960)+":eof_action=pass:enable='gte(t,"+sec(clip.startTick)+")*lt(t,"+sec(clip.endTick)+")'["+next+']');v=next;i++;
 }
 const audio=[];
 for(const clip of media?.audio??[]){
  inputs.push('-i',files.get(clip.binaryId));const label='a'+i,len=clip.endTick-clip.startTick;
  filters.push('['+i+':a]atrim=start='+sec(clip.sourceStartMs)+':duration='+sec(len)+',asetpts=PTS-STARTPTS,aresample=48000,volume='+clip.gain+(clip.fadeIn?',afade=t=in:st=0:d='+sec(clip.fadeIn):'')+(clip.fadeOut?',afade=t=out:st='+sec(len-clip.fadeOut)+':d='+sec(clip.fadeOut):'')+',adelay='+clip.startTick+':all=1,apad,atrim=duration='+sec(duration)+'['+label+']');audio.push('['+label+']');i++;
 }
 if(audio.length)filters.push(audio.join('')+'amix=inputs='+audio.length+':normalize=0,alimiter=limit=0.95:latency=1[a]');
 const frames=await renderCinematicFrames(plan,{async render(f){await writeFile(join(temp,'frame-'+String(f.frame).padStart(3,'0')+'.svg'),renderer.render(f.frame).svg);},async close(){}},{maxFrames:240,signal});
 const args=[...inputs,'-filter_complex_threads','1',...(filters.length?['-filter_complex',filters.join(';')]:[]),'-map',v==='0:v'?v:'['+v+']',...(audio.length?['-map','[a]','-c:a','aac','-ar','48000']:['-an']),'-t',sec(duration),'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-map_metadata','-1','-movflags','+faststart',staged];
 await ff(args);
 const p=await probe(staged),stream=p.streams.find(s=>s.codec_type==='video'),audioStreams=p.streams.filter(s=>s.codec_type==='audio');
 if(!stream||stream.codec_name!=='h264'||stream.width!==width||stream.height!==height||Number(stream.nb_frames)!==frames.rendered||stream.r_frame_rate!=='24/1'||audioStreams.length!==(audio.length?1:0)||Math.abs(Number(p.format.duration)-duration/1000)>.05||audioStreams.some(s=>s.codec_name!=='aac'||s.sample_rate!=='48000'||Math.abs(Number(s.duration)-duration/1000)>.05))throw Error('EXPORT_VERIFY');
 await ff(['-xerror','-i',staged,'-f','null','-']);
 const receipt={revision:d.revision,frames:frames.rendered,width,height,sha256:hash(await readFile(staged)),audio:audio.length};
 // Publish only verified output. Exclusive copy preserves an existing destination.
 signal?.throwIfAborted();
 await copyFile(staged,output,constants.COPYFILE_EXCL);
 return receipt;
 }finally{await rm(temp,{recursive:true,force:true});}
}
