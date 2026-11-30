/** Bounded cascade; caller supplies stable semantic ordering. */
export interface CascadePlan { durationMs: number; staggerMs: number; totalMs: number; startsMs: readonly number[] }
export function planCascade(count: number, durationMs: number, nominalStaggerMs: number, budgetMs: number): CascadePlan {
  if (!Number.isSafeInteger(count) || count < 0 || count > 4096 || ![durationMs,nominalStaggerMs,budgetMs].every(x=>Number.isFinite(x)&&x>=0&&x<=60000)) throw new RangeError('INVALID_CASCADE');
  if (count === 0) return {durationMs:0,staggerMs:0,totalMs:0,startsMs:[]};
  const duration = Math.min(durationMs,budgetMs);
  const stagger = count===1 || duration===0 ? 0 : Math.min(nominalStaggerMs,Math.floor((budgetMs-duration)/(count-1)));
  const startsMs = Array.from({length:count},(_,i)=>i*stagger);
  return {durationMs:duration,staggerMs:stagger,totalMs:startsMs[count-1]+duration,startsMs};
}
