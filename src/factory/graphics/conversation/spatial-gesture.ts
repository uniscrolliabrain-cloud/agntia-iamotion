import {z} from 'zod';
const Id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const Policy=z.strictObject({thresholdPx:z.number().min(8).max(12),dominance:z.number().min(1.4).max(3),commitFraction:z.number().min(.2).max(.7),velocityPxMs:z.number().min(.3).max(2),minFlingPx:z.number().min(16).max(100)});
const defaults={thresholdPx:10,dominance:1.4,commitFraction:.35,velocityPxMs:.65,minFlingPx:32};
const Start=z.strictObject({pointerId:z.number().int().nonnegative(),x:z.number().finite(),y:z.number().finite(),timeMs:z.number().finite().nonnegative(),width:z.number().finite().min(120).max(8192),surface:z.enum(['inline','workspace']),region:z.enum(['dedicated','native-edge','carousel','chart','text','control','other']),reducedMotion:z.boolean()});
const Point=z.strictObject({pointerId:z.number().int().nonnegative(),x:z.number().finite(),y:z.number().finite(),timeMs:z.number().finite().nonnegative()});
type Start=z.infer<typeof Start>;type Point=z.infer<typeof Point>;
type Axis='undecided'|'vertical'|'horizontal'|'blocked';
type Intent='open-workspace'|'return-inline';
export type SpatialGestureFrame={axis:Axis|'idle';progress:number;capture:boolean;intent:Intent|null;settleMs:number;reason:'tracking'|'release'|'cancel'|'ignored'};
/** Local recognizer. Never calls a router, captures a pointer, fetches data or grants permission.
 * Host owns pointer capture, touch-action, native exclusions and application of release intent.
 */
export function createSpatialGesture(policyInput:unknown=defaults){
 const policy=Policy.parse(policyInput);
 let active:{start:Start;last:Point;previous:Point;axis:Axis;progress:number}|null=null;
 const idle=(reason:SpatialGestureFrame['reason']='ignored'):SpatialGestureFrame=>({axis:'idle',progress:0,capture:false,intent:null,settleMs:0,reason});
 const frame=():SpatialGestureFrame=>active?{axis:active.axis,progress:active.progress,capture:active.axis==='horizontal',intent:null,settleMs:0,reason:'tracking'}:idle();
 function update(raw:unknown){
  const p=Point.parse(raw),a=active;
  if(!a||p.pointerId!==a.start.pointerId||p.timeMs<a.last.timeMs)return false;
  const dx=p.x-a.start.x,dy=p.y-a.start.y;
  if(!Number.isFinite(dx)||!Number.isFinite(dy))throw Error('INVALID_GESTURE_DELTA');
  if(a.axis==='undecided'){
   if(Math.max(Math.abs(dx),Math.abs(dy))>=policy.thresholdPx){
    if(Math.abs(dx)>=Math.abs(dy)*policy.dominance)a.axis='horizontal';
    else if(Math.abs(dy)>=Math.abs(dx)*policy.dominance)a.axis='vertical';
   }
  }
  if(a.axis==='horizontal'){
   const direction=a.start.surface==='inline'?-1:1;
   a.progress=Math.max(0,Math.min(1,direction*dx/a.start.width));
  }
  if(p.timeMs>a.last.timeMs){a.previous=a.last;a.last=p;}
  else a.last=p;
  return true;
 }
 return {
  begin(raw:unknown):SpatialGestureFrame{
   const s=Start.parse(raw);
   if(active)return idle();
   active={start:s,last:s,previous:s,axis:s.region==='dedicated'?'undecided':'blocked',progress:0};
   return frame();
  },
  move(raw:unknown):SpatialGestureFrame{return update(raw)?frame():idle();},
  release(raw:unknown):SpatialGestureFrame{
   if(!update(raw)||!active)return idle();
   const a=active;active=null;
   const direction=a.start.surface==='inline'?-1:1;
   const dt=a.last.timeMs-a.previous.timeMs;
   const velocity=dt>0&&dt<=120?direction*(a.last.x-a.previous.x)/dt:0;
   const distance=a.progress*a.start.width;
   const committed=a.axis==='horizontal'&&(a.progress>=policy.commitFraction||(distance>=policy.minFlingPx&&velocity>=policy.velocityPxMs));
   return {axis:a.axis,progress:committed?1:0,capture:false,intent:committed?(a.start.surface==='inline'?'open-workspace':'return-inline'):null,settleMs:a.start.reducedMotion||a.axis!=='horizontal'?0:120,reason:'release'};
  },
  cancel(pointerId:number):SpatialGestureFrame{
   if(!active||active.start.pointerId!==pointerId)return idle();
   const a=active;active=null;return {axis:a.axis,progress:0,capture:false,intent:null,settleMs:a.start.reducedMotion||a.axis!=='horizontal'?0:120,reason:'cancel'};
  },
  snapshot:frame
 };
}
const Bookmark=z.strictObject({messageId:Id,blockId:Id,componentId:Id,resourceRef:z.string().min(1).max(200),revision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),anchorOffset:z.number().finite().min(-8192).max(8192),focusRef:Id.nullable(),draftRef:Id.nullable()});
/** Preserve opaque host references, not resource data/draft text. No route or permission decision. */
export function createSurfaceContinuity(input:unknown){
 const bookmark=Bookmark.parse(input);
 return {
  restore(expectedRevision:number,resourceRef:string){
   if(expectedRevision!==bookmark.revision||resourceRef!==bookmark.resourceRef)throw Error('STALE_SURFACE_BOOKMARK');
   return structuredClone(bookmark);
  }
 };
}
