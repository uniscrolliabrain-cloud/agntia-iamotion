import {performance} from 'node:perf_hooks';
import {instantiateConversationPlan,createConversationCinematicSession} from '@agntia/motion/conversation';
for(const count of [3,12,40,128]){
 const slots=Array.from({length:count},(_,i)=>({id:'s'+i,role:'paragraph',depth:0}));
 const input={version:1,family:'editorial',slots,budgetMs:350,reducedMotion:false};
 const anchors=new Map(slots.map((s,i)=>[s.id,i*20]));
 for(let i=0;i<5;i++)instantiateConversationPlan(input);
 const timings=[];
 for(let i=0;i<30;i++){const start=performance.now();instantiateConversationPlan(input);timings.push(performance.now()-start);}
 timings.sort((a,b)=>a-b);
 const session=createConversationCinematicSession();session.admit('bench',0,input,anchors,0);
 const frames=[];for(let t=0;t<=400;t+=16){const start=performance.now();session.tick(t,false,true);frames.push(performance.now()-start);}
 frames.sort((a,b)=>a-b);session.dispose();
 console.log(JSON.stringify({gate:'synthetic-node-profile',slots:count,compileP50Ms:timings[15],compileP95Ms:timings[Math.ceil(.95*timings.length)-1],tickP95Ms:frames[Math.ceil(.95*frames.length)-1],iterations:30,fixtureOnly:true}));
}
