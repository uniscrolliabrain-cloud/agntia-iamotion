import {z} from 'zod';
const Vec=z.tuple([z.number().finite().min(-1e6).max(1e6),z.number().finite().min(-1e6).max(1e6),z.number().finite().min(-1e6).max(1e6)]);
export const SpringDynamicsSchema=z.strictObject({mass:z.number().finite().min(.01).max(100),stiffness:z.number().finite().min(.01).max(10000),damping:z.number().finite().min(0).max(2000),reducedMotion:z.boolean()});
const State=z.strictObject({position:Vec,velocity:Vec,target:Vec});
type State=z.infer<typeof State>;
export function createSpringDynamics(input:unknown,initial:unknown){
 const p=SpringDynamicsSchema.parse(input);let state=State.parse(initial),clock=0;
 const w2=p.stiffness/p.mass,a=p.damping/(2*p.mass),delta=a*a-w2;
 function axis(x:number,v:number,target:number,t:number):[number,number]{
 const y=x-target;
 if(p.reducedMotion)return [target,0];
 if(t===0)return [x,v];
 let q:number,u:number;
 if(Math.abs(delta)<1e-8*Math.max(1,w2,a*a)){
 const b=v+a*y,e=Math.exp(-a*t);q=e*(y+b*t);u=e*(b-a*(y+b*t));
 }else if(delta<0){
 const w=Math.sqrt(-delta),b=(v+a*y)/w,e=Math.exp(-a*t),c=Math.cos(w*t),s=Math.sin(w*t);
 q=e*(y*c+b*s);u=e*(-a*(y*c+b*s)+w*(-y*s+b*c));
 }else{
 const d=Math.sqrt(delta),r1=-w2/(a+d),r2=-a-d,b=(v-r2*y)/(r1-r2),c=y-b;
 const e1=Math.exp(r1*t),e2=Math.exp(r2*t);q=b*e1+c*e2;u=r1*b*e1+r2*c*e2;
 }
 return [target+q,u];
 }
 function sample(atMs:number){if(!Number.isFinite(atMs)||atMs<clock||atMs-clock>600000)throw Error('SPRING_TIME_DENIED');
 const position: number[]=[],velocity:number[]=[];
 for(let i=0;i<3;i++){const [x,v]=axis(state.position[i]!,state.velocity[i]!,state.target[i]!, (atMs-clock)/1000);position.push(x);velocity.push(v);}
 return State.parse({position,velocity,target:state.target});
 }
 function advance(atMs:number){const next=sample(atMs);state=next;clock=atMs;return snapshot();}
 function retarget(atMs:number,target:unknown){const nextTarget=Vec.parse(target),next=sample(atMs);state=p.reducedMotion?{position:nextTarget,velocity:[0,0,0],target:nextTarget}:{...next,target:nextTarget};clock=atMs;return snapshot();}
 function snapshot(){return structuredClone({timeMs:clock,...state});}
 return {sample,advance,retarget,snapshot};
}
