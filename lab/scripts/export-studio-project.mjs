import {readFile,writeFile,mkdir,mkdtemp,rm,stat,copyFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createMotionDocumentStore,compileCinematicSequence,createProjectedFilmRenderer,compileLocalMediaTimeline,renderCinematicFrames,inspectLocalMedia} from '../../dist/index.js';
const ff=(args)=>execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',...args],{timeout:120000});
const probe=p=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',p],{timeout:10000}));
const sec=n=>(n/1000).toFixed(3);
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function exportProject(raw,resolveAsset,output){
 if(raw?.schemaVersion!==1||typeof resolveAsset!=='function')throw Error('EXPORT_PROJECT_INVALID');
 const d=createMotionDocumentStore(raw.document).snapshot();
 if(d.composition.kind!=='scene'||typeof raw.title!=='string'||raw.title.length<1||raw.title.length>100||!['wide','vertical'].includes(raw.format))throw Error('EXPORT_PROJECT_INVALID');
 const scene=d.composition.spec,duration=scene.durationMs,fps=24;
 if(duration>10000)throw Error('EXPORT_DURATION_BUDGET');
 const {width,height}=raw.format==='wide'?{width:960,height:540}:{width:540,height:960};
 const camera={position:[3,4,10],target:[0,0,0],fov:36};
 const policy={surface:{glass:true,spatial:true,reducedMotion:false,intensity:1},particles:true,maxParticles:512,maxVertices:10000,maxSculptureParts:0};
 const plan=compileCinematicSequence({version:1,id:'studio-film',fps,shots:[{id:'one',overlapMs:0,cameraFrom:camera,cameraTo:{...camera,position:[-3,3,9]},ambient:{base:[.08,.1,.16],lights:[{id:'key',color:[.2,.35,.55],x:.5,y:.3,radius:.8,strength:.8,drift:.12,phase:0}],periodMs:8000,intensity:1,reducedMotion:false,active:true},scene}]},policy,new Map([['title',{schemaVersion:1,sourceText:raw.title,locale:'es',direction:'auto',writingMode:'horizontal-tb',spans:[]}]]),new Set(['ambient','camera','surface','editorial','mesh','particles']));
 const renderer=createProjectedFilmRenderer(plan,{width,height,maxTriangles:12000,maxParticles:512});
 const media=d.media?compileLocalMediaTimeline(d.media,new Set(d.media.assets.filter(a=>a.media.kind==='audio').map(a=>a.binaryId)),true).spec:undefined;
 if(media?.captions.length)throw Error('EXPORT_CAPTIONS_UNSUPPORTED');
 const temp=await mkdtemp(join(tmpdir(),'iamotion-export-'));
 try{
 const staged=join(temp,'verified.mp4');
 const inputs=['-threads','1','-c:v','librsvg','-framerate','24','-i',join(temp,'frame-%03d.svg')],filters=[],files=new Map();
 for(const a of media?.assets??[]){
  const p=await resolveAsset(a.binaryId);if(!p||(await stat(p)).size!==a.bytes)throw Error('EXPORT_ASSET_MISSING');
  const bytes=await readFile(p);if(hash(bytes)!==a.binaryId)throw Error('EXPORT_ASSET_HASH');
  const local=join(temp,a.binaryId);await writeFile(local,bytes);
  const inspected=await inspectLocalMedia(new Blob([bytes]),async()=>{const q=probe(local),s=q.streams.find(s=>s.codec_type===(a.media.kind==='audio'?'audio':'video'));if(!s)throw Error('EXPORT_CODEC');return {...a.media,...(a.media.kind==='audio'?{}:{width:s.width,height:s.height}),...(a.media.kind==='image'?{}:{durationMs:Math.round(Number(q.format.duration)*1000)})};});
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
 const frames=await renderCinematicFrames(plan,{async render(f){await writeFile(join(temp,'frame-'+String(f.frame).padStart(3,'0')+'.svg'),renderer.render(f.frame).svg);},async close(){}},{maxFrames:240});
 const args=[...inputs,'-filter_complex_threads','1',...(filters.length?['-filter_complex',filters.join(';')]:[]),'-map',v==='0:v'?v:'['+v+']',...(audio.length?['-map','[a]','-c:a','aac','-ar','48000']:['-an']),'-t',sec(duration),'-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-map_metadata','-1','-movflags','+faststart',staged];
 ff(args);
 const p=probe(staged),stream=p.streams.find(s=>s.codec_type==='video'),audioStreams=p.streams.filter(s=>s.codec_type==='audio');
 if(!stream||stream.codec_name!=='h264'||stream.width!==width||stream.height!==height||Number(stream.nb_frames)!==frames.rendered||stream.r_frame_rate!=='24/1'||audioStreams.length!==(audio.length?1:0)||Math.abs(Number(p.format.duration)-duration/1000)>.05||audioStreams.some(s=>s.codec_name!=='aac'||s.sample_rate!=='48000'||Math.abs(Number(s.duration)-duration/1000)>.05))throw Error('EXPORT_VERIFY');
 ff(['-xerror','-i',staged,'-f','null','-']);
 const receipt={revision:d.revision,frames:frames.rendered,width,height,sha256:hash(await readFile(staged)),audio:audio.length};
 // Publish only verified output. Exclusive copy preserves an existing destination.
 await copyFile(staged,output,constants.COPYFILE_EXCL);
 return receipt;
 }finally{await rm(temp,{recursive:true,force:true});}
}
