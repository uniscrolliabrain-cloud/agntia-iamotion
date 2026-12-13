import {z} from 'zod';
import {createMotionDocumentStore,MotionDocumentSchema} from './motion-document.js';
import {LocalMediaRecordSchema,compileLocalMediaTimeline} from './local-media.js';
import {compileCinematicSequence} from '../factory/graphics/cinematic-sequence.js';
import {createProjectedFilmRenderer} from '../factory/renderers/projected-film.js';
import {StudioLookSchema,defaultStudioLook} from './studio-look.js';
export {StudioLookSchema,defaultStudioLook} from './studio-look.js';
const Format=z.enum(['vertical','wide']);
const Title=z.string().min(1).max(100).refine(s=>s.trim().length>0&&!/[\uD800-\uDFFF]/u.test(s));
export const StudioProjectSchema=z.strictObject({schemaVersion:z.literal(1),document:MotionDocumentSchema,title:Title,format:Format,brief:z.string().max(4000),look:StudioLookSchema.optional(),attachments:z.array(LocalMediaRecordSchema.extend({name:z.string().min(1).max(255)})).max(64)});
export type StudioProject=z.infer<typeof StudioProjectSchema>;
/** Shared local scene compiler for browser preview and offline export. No IO,
 * provider, implicit enterprise authorization or interpretation of brief text. */
export function compileStudioScene(document:unknown,title:unknown,format:unknown,reducedMotion=false,rawLook:unknown=defaultStudioLook()){
 const look=StudioLookSchema.parse(rawLook);
 const d=createMotionDocumentStore(document).snapshot(),label=Title.parse(title),layout=Format.parse(format);
 if(d.composition.kind!=='scene')throw Error('STUDIO_SCENE_REQUIRED');
 const scene=d.composition.spec,durationMs=scene.durationMs,fps=24;
 if(durationMs>10000)throw Error('STUDIO_DURATION_BUDGET');
 const {width,height}=layout==='wide'?{width:960,height:540}:{width:540,height:960};
 const camera={position:[3,4,10],target:[0,0,0],fov:look.fov};
 const policy={surface:{glass:true,spatial:true,reducedMotion,intensity:1},particles:true,maxParticles:512,maxVertices:10000,maxSculptureParts:0};
 const plan=compileCinematicSequence({version:1,id:'studio-film',fps,shots:[{id:'one',overlapMs:0,cameraFrom:camera,cameraTo:{...camera,position:[3-6*look.orbit,4-look.orbit,10-look.orbit]},ambient:{base:look.background,lights:[{id:'key',color:[.2,.35,.55],x:.5,y:.3,radius:.8,strength:.8,drift:.12,phase:0}],periodMs:8000,intensity:1,reducedMotion:false,active:true},scene}]},policy,new Map([['title',{schemaVersion:1,sourceText:label,locale:'es',direction:'auto',writingMode:'horizontal-tb',spans:[]}]]),new Set(['ambient','camera','surface','editorial','mesh','particles']));
 const next=createProjectedFilmRenderer(plan,{width,height,maxTriangles:12000,maxParticles:512,quality:'smooth',look});
 const media=d.media?compileLocalMediaTimeline(d.media,new Set(d.media.assets.filter(a=>a.media.kind==='audio').map(a=>a.binaryId)),true):undefined;
 return {document:d,plan,next,media,width,height,fps,durationMs};
}
const Template=z.strictObject({schemaVersion:z.literal(1),id:z.string().regex(/^[a-z][a-z0-9-]{0,63}$/),version:z.number().int().min(1).max(2147483647),project:StudioProjectSchema});
const Parameters=z.strictObject({templateId:Template.shape.id,templateVersion:Template.shape.version,projectId:MotionDocumentSchema.shape.id,title:Title,format:Format});
/** Minimal deterministic recipe: typed title and format only. Caller pins version
 * and owns provenance/approval; no publication, scheduling or branding magic. */
export function instantiateStudioTemplate(raw:unknown,parameters:unknown):StudioProject{
 const template=Template.parse(raw),p=Parameters.parse(parameters);
 if(p.templateId!==template.id||p.templateVersion!==template.version)throw Error('STUDIO_TEMPLATE_VERSION');
 const project=structuredClone(template.project),doc=project.document;
 if(doc.composition.kind!=='scene')throw Error('STUDIO_SCENE_REQUIRED');
 for(const layer of doc.composition.spec.layers)if(layer.kind==='editorial'&&layer.textId==='title')layer.motion.groups=[{start:0,end:p.title.length}];
 project.document={...doc,id:p.projectId,revision:0};project.title=p.title;project.format=p.format;
 compileStudioScene(project.document,project.title,project.format,false,project.look);
 return StudioProjectSchema.parse(project);
}
