import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {inspectLocalMedia,compileLocalMediaTimeline} from '../../dist/index.js';
const [root,base]=process.argv.slice(2);if(!root||!base)throw Error('INPUT_REQUIRED');await mkdir(root,{recursive:true});
const run=(args)=>execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',...args],{timeout:60000});
const image=join(root,'image.png'),video=join(root,'clip.mp4'),audio=join(root,'voice-placeholder.wav');
run(['-i',base,'-frames:v','1','-vf','scale=120:214','-threads','1',image]);
run(['-i',base,'-t','1','-vf','scale=120:214','-an','-c:v','libx264','-threads','1',video]);
run(['-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=1.5','-c:a','pcm_s16le',audio]);
async function admit(path,kind,mime){
 const bytes=await readFile(path);return inspectLocalMedia(new Blob([bytes]),async snapshot=>{
  // Probe exact immutable snapshot via stdin. MP4 generated above needs seekable
  // metadata: the fixture file is separately verified against the snapshot.
  assert.deepEqual(Buffer.from(await snapshot.arrayBuffer()),bytes);
  const p=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',path],{timeout:10000}));
  const s=p.streams.find(s=>s.codec_type===(kind==='audio'?'audio':'video'));assert.ok(s);
  if(kind==='image')return {kind,mime,width:s.width,height:s.height};
  const durationMs=Math.round(Number(p.format.duration)*1000);
  return kind==='audio'?{kind,mime,durationMs}:{kind,mime,width:s.width,height:s.height,durationMs};
 });
}
const assets=await Promise.all([admit(image,'image','image/png'),admit(video,'video','video/mp4'),admit(audio,'audio','audio/wav')]);
const [a,b,c]=assets;
const plan=compileLocalMediaTimeline({schemaVersion:1,durationTicks:2000,assets,visual:[{id:'still',binaryId:a.binaryId,startTick:0,endTick:1000,sourceStartMs:0,x:30,y:30,width:120,height:214},{id:'clip',binaryId:b.binaryId,startTick:1000,endTick:2000,sourceStartMs:0,x:30,y:30,width:120,height:214}],audio:[{id:'tone',binaryId:c.binaryId,startTick:250,endTick:1750,sourceStartMs:0,gain:.5,fadeIn:100,fadeOut:100}],captions:[]},new Set([c.binaryId]),true);
const [still,clip]=plan.spec.visual,[voice]=plan.spec.audio;
const sec=n=>(n/1000).toFixed(3);
const duration=sec(voice.endTick-voice.startTick);
const graph='[1:v]scale='+still.width+':'+still.height+',setpts=PTS-STARTPTS[still];[2:v]trim=start='+sec(clip.sourceStartMs)+':duration='+sec(clip.endTick-clip.startTick)+',scale='+clip.width+':'+clip.height+',setpts=PTS-STARTPTS+'+sec(clip.startTick)+'/TB[clip];[0:v][still]overlay='+still.x+':'+still.y+":enable='gte(t,"+sec(still.startTick)+")*lt(t,"+sec(still.endTick)+")'[v1];[v1][clip]overlay="+clip.x+':'+clip.y+":eof_action=pass:enable='gte(t,"+sec(clip.startTick)+")*lt(t,"+sec(clip.endTick)+")'[v];[3:a]atrim=start="+sec(voice.sourceStartMs)+':duration='+duration+',asetpts=PTS-STARTPTS,volume='+voice.gain+',afade=t=in:st=0:d='+sec(voice.fadeIn)+',afade=t=out:st='+sec(voice.endTick-voice.startTick-voice.fadeOut)+':d='+sec(voice.fadeOut)+',adelay='+voice.startTick+':all=1,apad,atrim=duration='+sec(plan.spec.durationTicks)+'[a]';
const output=join(root,'av03.mp4');
run(['-i',base,'-loop','1','-framerate','24','-i',image,'-i',video,'-i',audio,'-filter_complex_threads','1','-filter_complex',graph,'-map','[v]','-map','[a]','-t','2','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-c:a','aac','-ar','48000','-map_metadata','-1','-movflags','+faststart',output]);
await writeFile(join(root,'timeline.json'),JSON.stringify(plan.spec,null,2)+'\n');
console.log('AV03_MEDIA_IMPORTED_AND_MUXED',assets.length);
