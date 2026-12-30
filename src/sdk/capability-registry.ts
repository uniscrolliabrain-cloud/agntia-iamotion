import {compileLivingSkill,type Capability} from './living-skill.js';
const common={revision:1,maturity:'implemented',environments:['browser','node'],requires:[],evidence:[],uxConstraints:['Preserve approved layout, text and data; respect reduced motion.']} as const;
export const capabilityRegistry:Capability[]=[
 ['motion.behavior.compile','Behavior compilation','Compile declarative behavior timelines against a host-authorized visual asset','src/factory/behaviors/grammar.ts','composeBehaviors'],
 ['aesthetic.scene','Aesthetic scene','Compile bounded visual layers','src/factory/graphics/aesthetic-runtime.ts','compileAestheticScene'],
 ['aesthetic.sample','Scene sampling','Sample a compiled scene at a given time','src/factory/graphics/aesthetic-runtime.ts','sampleAestheticScene'],
 ['cinematic.sequence','Cinematic sequence','Compile cinematic plans','src/factory/graphics/cinematic-sequence.ts','compileCinematicSequence'],
 ['cinematic.frame','Cinematic frame','Sample a cinematic frame','src/factory/graphics/cinematic-sequence.ts','sampleCinematicFrame'],
 ['spatial.compile','Spatial choreography','Compile bounded spatial transitions','src/factory/graphics/spatial-choreography.ts','compileSpatialChoreography'],
 ['spatial.sample','Spatial sampling','Sample spatial transitions','src/factory/graphics/spatial-choreography.ts','sampleSpatialChoreography'],
 ['spatial.gradient','Living gradient','Sample bounded gradient','src/factory/graphics/spatial-choreography.ts','sampleLivingGradient'],
 ['composition.bind','Behavior binding','Bind composition behavior tracks','src/factory/graphics/behavior-tracks.ts','bindCompositionBehaviors'],
 ['composition.sample','Composition frame','Sample composition frame','src/factory/graphics/behavior-tracks.ts','sampleCompositionFrame'],
 ['optical.resolve','Optical layers','Resolve optical layer policies','src/factory/materials/optical-layer.ts','resolveOpticalLayers'],
 ['optical.css','Optical CSS','Translate optical pose to CSS','src/factory/materials/optical-layer.ts','opticalCss'],
 ['aesthetic.session','Aesthetic session','Load, seek and dispose through a host adapter; SDK lifecycle, not a C8 operation','src/sdk/aesthetic-session.ts','createAestheticSession'],
 ['motion.assets.read','Visual asset metadata','Resolve approved metadata from a versioned manifest with host authority; no binary delivery','src/sdk/visual-library.ts','readVisualAsset'],
 ['motion.status','Motion status','Report package version, static integration flags and bound host ports; no network or activation','src/sdk/workflow-executors.ts','createMotionStatusExecutor'],
 ['motion.spec.propose','Motion spec proposal','Draft a MotionSpec v1 from a host-authorised scoped brief; proposal only, never persisted','src/sdk/workflow-executors.ts','createMotionProposalExecutor'],
 ['motion.preview.request','Visual preview request','Compile an authorised visual resource and sample bounded preview frames; optional deterministic PNG image per sample','src/sdk/capability-package.ts','createIAMotionCapabilityPackage'],
 ['motion.render.request','Render job request','Validate a versioned export spec against host renderer policy and dispatch to the host render port; no local render','src/sdk/workflow-executors.ts','createMotionRenderExecutor'],
 ['motion.jobs.read','Render job reader','Read a render job record from the host job port; read only','src/sdk/workflow-executors.ts','createMotionJobsExecutor'],
 ['motion.templates.list','Motion template catalog','List the versioned machine-readable template catalog with natural-language descriptions, activation examples, bounded params, defaults, effects and operations','src/factory/templates/catalog.ts','listMotionTemplates'],
 ['motion.templates.preview','Template preview','Validate an interpreted intent against a granted template and sample bounded rendered frames with optional deterministic PNG images and effects','src/sdk/template-executors.ts','createMotionTemplatePreviewExecutor'],
 ['motion.templates.render','Template render','Validate an interpreted intent, compile the real composed scene and dispatch a PNG or SVG render job with effects; video formats are prepared and rejected','src/sdk/template-executors.ts','createMotionTemplateRenderExecutor']
].map(([id,title,description,source,symbol])=>({...common,id,title,description,source,symbol,environments:[...common.environments],requires:[],evidence:[],uxConstraints:[...common.uxConstraints]}));
export function buildMotionKnowledge(packageVersion:string,host?:unknown){return compileLivingSkill(capabilityRegistry,packageVersion,host);}
