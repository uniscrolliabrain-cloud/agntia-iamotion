import {z} from 'zod';
const unit=z.number().finite().min(0).max(1);
export const EffectPresetSchema=z.strictObject({id:z.enum(['ceramic-editorial','technical-precision','cinematic-reveal','data-clarity','quiet-operational','ambient-narrative']),liftPx:z.number().finite().min(0).max(24),scaleDelta:z.number().finite().min(0).max(.08),light:unit,ornamentFloor:unit});
export type EffectPreset=z.infer<typeof EffectPresetSchema>;
export const effectPresets:Readonly<Record<EffectPreset['id'],Readonly<EffectPreset>>>=Object.freeze(Object.fromEntries([
 ['ceramic-editorial',8,.025,.45,.25],['technical-precision',3,.01,.15,.55],['cinematic-reveal',16,.05,.7,.1],['data-clarity',4,.01,.2,.6],['quiet-operational',2,0,.1,.8],['ambient-narrative',12,.035,.6,.2]
].map(([id,liftPx,scaleDelta,light,ornamentFloor])=>{const p=Object.freeze(EffectPresetSchema.parse({id,liftPx,scaleDelta,light,ornamentFloor}));return [p.id,p];})) as Record<EffectPreset['id'],Readonly<EffectPreset>>);
export function compileConversationEffect(input:unknown){
 const p=EffectPresetSchema.parse(input);
 return (progress:number,reduced=false)=>{
 if(!Number.isFinite(progress)||progress<0||progress>1)throw Error('INVALID_EFFECT_PROGRESS');
 const t=reduced?1:progress,e=t*t*(3-2*t);
 return {ornamentalOpacity:p.ornamentFloor+(1-p.ornamentFloor)*e,translateYPx:reduced?0:(1-e)*p.liftPx,scale:reduced?1:1-(1-e)*p.scaleDelta,connectionProgress:e,lightIntensity:reduced?0:p.light*e};
 };
}
export function sampleConversationEffect(input:unknown,progress:number,reduced=false){return compileConversationEffect(input)(progress,reduced);}
