import {z} from 'zod';
import {planGraphicsCues} from '../factory/graphics/cues.js';
const Hash=z.string().regex(/^[a-f0-9]{64}$/u);
const Id=z.string().regex(/^[a-zA-Z0-9_.:-]{1,96}$/u);
const Ms=z.number().int().min(0).max(300000);
const Bytes=z.number().int().min(1).max(95*1024*1024);
const Size=z.number().int().min(1).max(8192);
const Duration=Ms.positive();
const Image=z.strictObject({kind:z.literal('image'),mime:z.enum(['image/png','image/jpeg','image/webp']),width:Size,height:Size});
const Video=z.strictObject({kind:z.literal('video'),mime:z.enum(['video/mp4','video/webm']),width:Size,height:Size,durationMs:Duration});
const Audio=z.strictObject({kind:z.literal('audio'),mime:z.enum(['audio/wav','audio/mpeg','audio/mp4','audio/ogg','audio/webm']),durationMs:Duration});
export const LocalMediaProbeSchema=z.discriminatedUnion('kind',[Image,Video,Audio]);
export type LocalMediaProbe=z.infer<typeof LocalMediaProbeSchema>;
export const LocalMediaRecordSchema=z.strictObject({binaryId:Hash,bytes:Bytes,media:LocalMediaProbeSchema});
export type LocalMediaRecord=z.infer<typeof LocalMediaRecordSchema>;
const maxBytes=95*1024*1024;
const prefix=(b:Uint8Array,s:string,offset=0)=>[...s].every((v,i)=>b[offset+i]===v.charCodeAt(0));
function matches(b:Uint8Array,m:LocalMediaProbe){
 switch(m.mime){
 case 'image/png':return b.length>=24&&b[0]===137&&prefix(b,'PNG',1)&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10&&prefix(b,'IHDR',12);
 case 'image/jpeg':return b[0]===255&&b[1]===216&&b[2]===255;
 case 'image/webp':return prefix(b,'RIFF')&&prefix(b,'WEBP',8);
 case 'audio/wav':return prefix(b,'RIFF')&&prefix(b,'WAVE',8);
 case 'video/mp4':case 'audio/mp4':return prefix(b,'ftyp',4);
 case 'video/webm':case 'audio/webm':return b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163;
 case 'audio/ogg':return prefix(b,'OggS');
 case 'audio/mpeg':return prefix(b,'ID3')||b[0]===255&&(b[1]&224)===224;
 }
}
/** Local, explicitly selected media. Probe is a trusted caller-supplied decoder,
 * not authorization or a claim that magic bytes alone make a file safe. */
export async function inspectLocalMedia(input:Blob,probe:(snapshot:Blob)=>Promise<unknown>,signal?:AbortSignal):Promise<LocalMediaRecord>{
 signal?.throwIfAborted();
 if(!(input instanceof Blob)||input.size<1||input.size>maxBytes)throw Error('LOCAL_MEDIA_SIZE');
 const bytes=new Uint8Array(await input.arrayBuffer());
 signal?.throwIfAborted();
 if(bytes.length!==input.size)throw Error('LOCAL_MEDIA_SIZE');
 const snapshot=new Blob([bytes]);
 const media=LocalMediaProbeSchema.parse(await probe(snapshot));
 signal?.throwIfAborted();
 if(!matches(bytes,media))throw Error('LOCAL_MEDIA_SIGNATURE');
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 signal?.throwIfAborted();
 return LocalMediaRecordSchema.parse({binaryId:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join(''),bytes:bytes.length,media});
}
const visual=z.strictObject({id:Id,binaryId:Hash,startTick:Ms,endTick:Ms,sourceStartMs:Ms,x:z.number().int().min(0).max(8192),y:z.number().int().min(0).max(8192),width:Size,height:Size});
const audio=z.strictObject({id:Id,binaryId:Hash,startTick:Ms,endTick:Ms,sourceStartMs:Ms,gain:z.number().min(0).max(1),fadeIn:Ms,fadeOut:Ms});
const caption=z.strictObject({id:Id,channel:Id,locale:z.string().min(2).max(64),startTick:Ms,endTick:Ms,text:z.string().min(1).max(4000)});
export const LocalMediaTimelineSchema=z.strictObject({schemaVersion:z.literal(1),durationTicks:Duration,assets:z.array(LocalMediaRecordSchema).max(64),visual:z.array(visual).max(32),audio:z.array(audio).max(32),captions:z.array(caption).max(500)});
export type LocalMediaTimeline=z.infer<typeof LocalMediaTimelineSchema>;
/** Timebase 1000 ticks/s. No binary payloads, URL, filesystem path or provider.
 * approvedAudio is local explicit selection, never an enterprise PDP grant. */
export function compileLocalMediaTimeline(raw:unknown,approvedAudio:ReadonlySet<string>,supportsAudio:boolean){
 const spec=LocalMediaTimelineSchema.parse(raw),assets=new Map(spec.assets.map(a=>[a.binaryId,a]));
 if(assets.size!==spec.assets.length||spec.assets.reduce((n,a)=>n+a.bytes,0)>256*1024*1024)throw Error('LOCAL_MEDIA_BUDGET');
 const all=[...spec.visual,...spec.audio,...spec.captions];
 if(new Set(all.map(a=>a.id)).size!==all.length||all.some(a=>a.startTick>=a.endTick||a.endTick>spec.durationTicks))throw Error('INVALID_MEDIA_INTERVAL');
 for(const clip of [...spec.visual,...spec.audio]){
  const asset=assets.get(clip.binaryId);if(!asset)throw Error('LOCAL_MEDIA_MISSING');
  if('gain' in clip?asset.media.kind!=='audio':asset.media.kind==='audio')throw Error('LOCAL_MEDIA_KIND');
  if(asset.media.kind==='image'?clip.sourceStartMs!==0:clip.sourceStartMs+clip.endTick-clip.startTick>asset.media.durationMs)throw Error('LOCAL_MEDIA_SOURCE_INTERVAL');
 }
 const cues=planGraphicsCues({durationTicks:spec.durationTicks,captions:spec.captions,audio:spec.audio.map(({sourceStartMs,...cue})=>cue)},approvedAudio,supportsAudio);
 if(!cues.ok)throw Error(cues.code);
 if(spec.audio.length&&!supportsAudio)throw Error('LOCAL_AUDIO_UNAVAILABLE');
 return {spec,cues};
}
export function sampleLocalMediaTimeline(plan:ReturnType<typeof compileLocalMediaTimeline>,timeMs:number){
 if(!Number.isFinite(timeMs)||timeMs<0)throw Error('INVALID_MEDIA_CLOCK');
 const active=<T extends {startTick:number;endTick:number}>(clips:T[])=>clips.filter(c=>c.startTick<=timeMs&&timeMs<c.endTick);
 return {visual:active(plan.spec.visual).map(c=>({...c,sourceMs:c.sourceStartMs+timeMs-c.startTick})),audio:active(plan.spec.audio).map(c=>({...c,sourceMs:c.sourceStartMs+timeMs-c.startTick,level:c.gain*Math.min(1,c.fadeIn?(timeMs-c.startTick)/c.fadeIn:1,c.fadeOut?(c.endTick-timeMs)/c.fadeOut:1)})),captions:active(plan.spec.captions).map(c=>({...c}))};
}
