import {z} from 'zod';
import {EffectPresetSchema,effectPresets,compileConversationEffect} from './conversation/effects.js';
import {OpticalPolicy,resolveOpticalLayers,opticalCss,type OpticalPose} from '../materials/optical-layer.js';
import {AmbientFieldSchema,sampleAmbientField,ambientCss} from '../materials/ambient-field.js';
import {retrieveAestheticTechniques} from './aesthetic-runtime.js';

const Unit=z.number().finite().min(0).max(1);
const RGB=z.tuple([Unit,Unit,Unit]);
const PresetId=EffectPresetSchema.shape.id;
const Request=z.strictObject({presetId:PresetId,intensity:Unit,reducedMotion:z.boolean(),opticalLayers:z.array(z.unknown()).max(64),ambient:AmbientFieldSchema.optional()});
const Policy=z.strictObject({allowedPresets:z.array(PresetId).max(6),maxIntensity:Unit,reducedMotion:z.boolean(),optical:OpticalPolicy,allowAmbient:z.boolean(),fallbackPalette:z.strictObject({base:RGB,ink:RGB}),features:z.array(z.enum(['surface','mesh','particles','editorial','blender'])).max(5)});
type OpticalEntry={id:string;pose:OpticalPose;fallback:boolean;css:Record<string,string>};

/** Compile local artistic policy, not semantic content or authorization.
 * Host supplies feature/preset availability and fallback palette. No provider,
 * renderer, storage or business effects; callers apply styles to decorations.
 */
export function compileArtDirection(raw:unknown,hostPolicy:unknown){
 const input=Request.parse(raw),policy=Policy.parse(hostPolicy);
 if(new Set(policy.allowedPresets).size!==policy.allowedPresets.length||new Set(policy.features).size!==policy.features.length)throw Error('DUPLICATE_ART_POLICY');
 if(!policy.allowedPresets.includes(input.presetId))throw Error('ART_PRESET_UNAVAILABLE');
 const features=new Set(policy.features);
 const reduced=input.reducedMotion||policy.reducedMotion||policy.optical.reducedMotion||(input.ambient?.reducedMotion??false);
 const intensity=Math.min(input.intensity,policy.maxIntensity);
 const p=effectPresets[input.presetId];
 const preset=EffectPresetSchema.parse({...p,liftPx:p.liftPx*intensity,scaleDelta:p.scaleDelta*intensity,light:p.light*intensity,ornamentFloor:1-(1-p.ornamentFloor)*intensity});
 const opticalPolicy={...policy.optical,glass:policy.optical.glass&&features.has('surface'),refraction:policy.optical.refraction&&features.has('surface'),reducedMotion:reduced,intensity:Math.min(policy.optical.intensity,intensity)};
 const opaque={...opticalPolicy,glass:false,refraction:false,intensity:0,maxGlassLayers:0};
 // Validate the host fallback once; never emit an unreadable palette as CSS.
 const fallbackLayer={id:'fallback',depth:0,focus:0,relation:0,press:0,...policy.fallbackPalette,backdrop:policy.fallbackPalette.base};
 if(!resolveOpticalLayers([fallbackLayer],opaque)[0].readable)throw Error('ART_FALLBACK_UNREADABLE');
 const optical:OpticalEntry[]=resolveOpticalLayers(input.opticalLayers,opticalPolicy).map(pose=>{
  const fallback=!pose.readable;
  const safe=fallback?resolveOpticalLayers([{...fallbackLayer,id:pose.id,depth:pose.depth}],opaque)[0]:pose;
  return {id:pose.id,pose:safe,fallback,css:opticalCss(safe,opticalPolicy.glass)};
 });
 const ambient=input.ambient&&policy.allowAmbient?{...input.ambient,intensity:Math.min(input.ambient.intensity,intensity),reducedMotion:reduced}:undefined;
 // Parse and validate ambient identity even when disabled; do not silently admit malformed input.
 if(input.ambient)sampleAmbientField(input.ambient,0);
 const sample=compileConversationEffect(preset);
 return {
  snapshot:()=>structuredClone({preset,reducedMotion:reduced,intensity,optical,ambientEnabled:!!ambient}),
  sample(progress:number,timeMs:number){
   if(!Number.isFinite(timeMs))throw Error('INVALID_ART_TIME');
   const frame=ambient?sampleAmbientField(ambient,timeMs):null;
   return {ornament:sample(progress,reduced),ambient:frame?{frame,css:ambientCss(frame)}:null};
  },
  suggestTechniques(query:string){return retrieveAestheticTechniques(query,features);}
 };
}
