/** One clock per response, never per tenant or global chat. */
export function createContinuityClock(minSpacingMs=35,maxDelayMs=80){
 if(![minSpacingMs,maxDelayMs].every(n=>Number.isFinite(n)&&n>=0&&n<=200))throw Error('INVALID_CONTINUITY_POLICY');
 let previous:{id:string;family:string;start:number;commit:number}|undefined;
 return {admit(id:string,family:string,commit:number,reduced=false){
 if(!id||!family||!Number.isFinite(commit)||commit<0)throw Error('INVALID_CONTINUITY_BLOCK');
 if(previous&&commit<previous.commit)throw Error('NON_MONOTONIC_COMMIT');
 const delayMs=reduced||!previous||previous.id===id?0:Math.min(maxDelayMs,Math.max(0,previous.start+minSpacingMs-commit));
 const result={delayMs,previousId:previous?.id??null,motif:reduced?'static':previous?.family===family?'echo':'bridge'};
 previous={id,family,start:commit+delayMs,commit};return result;
 },reset(){previous=undefined;}};
}
