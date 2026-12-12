// Node-only C8 candidate factory. Not a package manifest, not an authority port.
import { createRequire } from 'node:module';
import { types, isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { compileConversationScore, instantiateConversationPlan, ConversationScoreSchema } from '@agntia/motion/conversation';
import { compileSpatialChoreography, SpatialChoreographySchema, prepareGraphicsText, compileEditorialMotion, EditorialMotionSpec, CompositionProjectSchema, validateCompositionProject, SpatialTileLayoutSchema, layoutSpatialTiles, ShapeSpecSchema, validateShape, negotiateShapeMorph, serializeShapeSvg, OpticalPolicy, OpticalLayersSchema, resolveOpticalLayers } from '@agntia/motion';

const metadata = createRequire(import.meta.url)('../../package.json');
export const packageIdentity = Object.freeze({packageName: metadata.name,version: metadata.version,contractVersion: 1});
export const ids = Object.freeze([
  'iamotion.conversation.score.compile',
  'iamotion.conversation.plan.compile',
  'iamotion.spatial.plan.validate',
]);
// Explicit expanded candidate: legacy factory retains its exact three-ID set.
export const typographyIds = Object.freeze([...ids,
  'iamotion.graphics.text.prepare',
  'iamotion.editorial.motion.compile',
]);
export const graphicsIds = Object.freeze([...typographyIds,
  'iamotion.graphics.composition.validate',
  'iamotion.spatial.tiles.layout',
]);
export const visualIds = Object.freeze([...graphicsIds,
  'iamotion.graphics.shape.validate',
  'iamotion.graphics.shape.morph.negotiate',
  'iamotion.graphics.shape.svg.serialize',
  'iamotion.materials.optical.resolve',
]);
const fail = code => { throw new Error(code); };
const allowed = new Set(['DUPLICATE_SLOT','DUPLICATE_CUE','DUPLICATE_DEPENDENCY','UNKNOWN_SLOT',
  'UNKNOWN_DEPENDENCY','CUE_CYCLE','SCORE_BUDGET','CHANNEL_CONFLICT','INVALID_EDITORIAL_SLOT',
  'INVALID_TREE_SLOT','INVALID_FAMILY_ROLE','MISSING_FAMILY_CONTENT','INVALID_SPATIAL_ID','SPATIAL_CASCADE_BUDGET','INVALID_GRAPHICS_TEXT','INVALID_TEXT_LOCALE','INVALID_TEXT_SPAN','INVALID_EDITORIAL_GROUP','INVALID_EDITORIAL_TIMELINE','INVALID_COMPOSITION_PROJECT','FPS_NOT_REDUCED','INVALID_COMPOSITION_IDS','PROJECT_LAYER_LIMIT','DUPLICATE_COMPOSITION_LAYER','INVALID_LAYER_INTERVAL','UNKNOWN_LAYER_PARENT','INVALID_LAYER_MASK','UNKNOWN_NESTED_COMPOSITION','COMPOSITION_DEPENDENCY_CYCLE','DUPLICATE_TILE','TILE_LAYOUT_TOO_SMALL','INVALID_SHAPE','SHAPE_RADIUS_OUT_OF_RANGE','INVALID_PATH_TOPOLOGY','UNORDERED_GRADIENT','INVALID_SVG_VIEWPORT','DUPLICATE_OPTICAL_LAYER']);
const maxInput = 256 * 1024, maxOutput = 512 * 1024;
const aborted = Object.getOwnPropertyDescriptor(AbortSignal.prototype,'aborted').get;
function signalAborted(signal) { try { return aborted.call(signal); } catch { fail('C8_CONTEXT_INVALID'); } }
function outputParse(schema,raw) { const result=schema.safeParse(raw); if(!result.success)fail('C8_OUTPUT_INVALID'); return result.data; }
function jsonSnapshot(value, maxBytes, code) {
  let nodes = 0, bytes = 0;
  const seen = new WeakSet();
  const charge = n => { bytes += n; if (bytes > maxBytes) fail(code); };
  function visit(v, depth) {
    if (++nodes > 50000 || depth > 16) fail(code);
    if (v === null || typeof v === 'boolean') { charge(5); return v; }
    if (typeof v === 'string') { if(v.length>maxBytes-bytes)fail(code); charge(Buffer.byteLength(JSON.stringify(v))); return v; }
    if (typeof v === 'number' && Number.isFinite(v)) { charge(32); return v === 0 ? 0 : v; }
    if (!v || typeof v !== 'object' || types.isProxy(v) || seen.has(v)) fail(code);
    const array = Array.isArray(v), proto = Object.getPrototypeOf(v);
    if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) fail(code);
    seen.add(v); charge(2);
    if (array && v.length > 50000) fail(code);
    const keys = Reflect.ownKeys(v), out = array ? [] : Object.create(null);
    if (keys.length>50001 || array && keys.length !== v.length + 1) fail(code);
    for (const key of keys) {
      if (array && key === 'length') continue;
      if (typeof key !== 'string' || ['__proto__','constructor','prototype'].includes(key)) fail(code);
      if (array && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= v.length)) fail(code);
      const d = Object.getOwnPropertyDescriptor(v,key);
      if (!d || !d.enumerable || !('value' in d)) fail(code);
      if(key.length>maxBytes-bytes)fail(code);
      charge(Buffer.byteLength(JSON.stringify(key)) + 2);
      const child = visit(d.value, depth + 1);
      if (array) out[Number(key)] = child;
      else out[key] = child;
    }
    seen.delete(v); return out;
  }
  const out = visit(value,0);
  const serialized = JSON.stringify(out);
  if (Buffer.byteLength(serialized) > maxBytes) fail(code);
  return JSON.parse(serialized);
}
const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const ms = z.number().int().min(0).max(60000);
const property = z.enum(['ornamental-opacity','translate-y','connection-progress','light-intensity']);
const cue = z.strictObject({id,slot:id,property,durationMs:ms,offsetMs:ms,after:z.array(id).max(32),priority:z.number().int().min(0).max(3),startMs:ms,endMs:ms});
const compiled = z.strictObject({version:z.literal(1),cues:z.array(cue).max(128),durationMs:ms});
const families = z.enum(['editorial','tree','comparison','table','bars','process']);
const planResult = z.strictObject({family:families,slots:z.array(id).min(1).max(128),arrival:compiled,
  discovery:z.array(z.strictObject({slot:id,group:z.number().int().min(0).max(127),property})).max(128),
  reducedMotion:z.boolean(),groupCount:z.number().int().min(1).max(128)});
function checkCompiled(raw, slots, budget) {
  const result = outputParse(compiled,raw);
  const byId = new Map(), channels = new Map(), order = new Set(slots);
  let duration = 0, previous;
  for (const c of result.cues) {
    if (byId.has(c.id) || !order.has(c.slot) || c.endMs !== c.startMs + c.durationMs || c.endMs > budget) fail('C8_OUTPUT_INVALID');
    if (previous && (previous.startMs > c.startMs || previous.startMs === c.startMs &&
        (previous.priority > c.priority || previous.priority === c.priority && previous.id > c.id))) fail('C8_OUTPUT_INVALID');
    const k = JSON.stringify([c.slot,c.property]), existing = channels.get(k) ?? [];
    if (existing.some(p => p.startMs === c.startMs || p.startMs < c.endMs && c.startMs < p.endMs)) fail('C8_OUTPUT_INVALID');
    existing.push(c); channels.set(k,existing); byId.set(c.id,c); previous = c; duration = Math.max(duration,c.endMs);
  }
  for (const c of result.cues) {
    if (new Set(c.after).size !== c.after.length || c.after.some(d => !byId.has(d)) ||
        c.startMs !== Math.max(0,...c.after.map(d => byId.get(d).endMs)) + c.offsetMs) fail('C8_OUTPUT_INVALID');
  }
  if (duration !== result.durationMs) fail('C8_OUTPUT_INVALID');
  return result;
}
function score(input) {
  const spec = ConversationScoreSchema.parse(input);
  if (spec.slots.length > 512 || spec.cues.length > 128 || spec.cues.some(c=>c.after.length>16)) fail('C8_INPUT_LIMIT');
  const result = checkCompiled(compileConversationScore(spec),spec.slots,spec.budgetMs);
  if (result.cues.length !== spec.cues.length) fail('C8_OUTPUT_INVALID');
  const original = new Map(spec.cues.map(c=>[c.id,c]));
  for (const c of result.cues) {
    const {startMs,endMs,...rest}=c;
    if (JSON.stringify(rest) !== JSON.stringify(original.get(c.id))) fail('C8_OUTPUT_INVALID');
  }
  return result;
}
function plan(input) {
  const result = outputParse(planResult,instantiateConversationPlan(input));
  if (result.family !== input.family || result.reducedMotion !== input.reducedMotion ||
      JSON.stringify(result.slots) !== JSON.stringify(input.slots.map(s=>s.id)) ||
      result.discovery.length !== result.slots.length ||
      new Set(result.discovery.map(d=>d.slot)).size !== result.slots.length ||
      result.discovery.some(d=>!result.slots.includes(d.slot)) ||
      new Set(result.discovery.map(d=>d.group)).size !== result.groupCount ||
      ((input.reducedMotion || input.budgetMs === 0) && result.arrival.cues.length)) fail('C8_OUTPUT_INVALID');
  checkCompiled(result.arrival,result.slots,input.budgetMs);
  return result;
}
function spatial(input) {
  // Preserve the established transport error for invalid focus length before stricter source parsing.
  if (input && typeof input === 'object' && typeof input.focusId === 'string' && (!input.focusId.length || input.focusId.length > 96)) fail('C8_INPUT_INVALID');
  const spec = SpatialChoreographySchema.parse(input);
  const result = outputParse(SpatialChoreographySchema,compileSpatialChoreography(spec));
  if (JSON.stringify(result) !== JSON.stringify(spec)) fail('C8_OUTPUT_INVALID');
  return result;
}

const textOutput=z.strictObject({schemaVersion:z.literal(1),sourceText:z.string().min(1).max(4096),locale:z.string().min(2).max(64),direction:z.enum(['auto','ltr','rtl']),writingMode:z.enum(['horizontal-tb','vertical-rl']),spans:z.array(z.strictObject({start:z.number().int().nonnegative(),end:z.number().int().positive(),styleId:z.string().regex(/^[a-z0-9-]{1,96}$/u)})).max(128)});
const preparedOutput=z.strictObject({ok:z.literal(true),text:textOutput,graphemes:z.array(z.strictObject({start:z.number().int().nonnegative(),end:z.number().int().positive(),text:z.string().min(1).max(4096)})).min(1).max(4096),accessibilityText:z.string().max(4096)});
const editorialRequest=z.strictObject({text:z.unknown(),motion:z.unknown()});
const editorialOutput=z.strictObject({spec:EditorialMotionSpec,text:textOutput,groups:z.array(z.string().min(1).max(4096)).min(1).max(5)});
function checkTextLimit(input){
 const text=input?.sourceText;
 // Conservative limit for grapheme-object output, before invoking ICU.
 if(typeof text==='string'&&text.length>4096)fail('C8_INPUT_LIMIT');
 if(typeof text==='string'&&/[\uD800-\uDFFF]/u.test(text))fail('C8_INPUT_INVALID');
}
function typography(input){
 checkTextLimit(input);
 const raw=prepareGraphicsText(input);
 if(!raw.ok)fail(raw.code);
 const result=outputParse(preparedOutput,raw);
 if(!isDeepStrictEqual(result.text,input)||result.accessibilityText!==result.text.sourceText)fail('C8_OUTPUT_INVALID');
 let cursor=0;
 for(const g of result.graphemes){
  if(g.start!==cursor||g.end!==g.start+g.text.length||g.text!==result.text.sourceText.slice(g.start,g.end))fail('C8_OUTPUT_INVALID');
  cursor=g.end;
 }
 if(cursor!==result.text.sourceText.length)fail('C8_OUTPUT_INVALID');
 return result;
}
function editorial(input){
 const req=editorialRequest.parse(input),prepared=typography(req.text),spec=EditorialMotionSpec.parse(req.motion);
 const result=outputParse(editorialOutput,compileEditorialMotion(prepared.text,spec));
 if(!isDeepStrictEqual(result.text,prepared.text)||!isDeepStrictEqual(result.spec,spec)||result.groups.length!==spec.groups.length)fail('C8_OUTPUT_INVALID');
 const boundaries=new Set([0,...prepared.graphemes.map(g=>g.end)]);
 let cursor=0;
 for(const [i,g] of spec.groups.entries()){
  if(g.start!==cursor||!boundaries.has(g.end)||g.end<=g.start||result.groups[i]!==prepared.text.sourceText.slice(g.start,g.end))fail('C8_OUTPUT_INVALID');
  cursor=g.end;
 }
 if(cursor!==prepared.text.sourceText.length||spec.staggerMs*(spec.groups.length-1)>=spec.durationMs)fail('C8_OUTPUT_INVALID');
 return result;
}


const compositionOutput=z.strictObject({ok:z.literal(true),project:CompositionProjectSchema,dependencyOrder:z.array(z.string().min(1).max(193)).min(1).max(288)});
function composition(input){
 const spec=CompositionProjectSchema.parse(input);
 const raw=validateCompositionProject(spec);
 if(!raw.ok)fail(raw.code);
 const result=outputParse(compositionOutput,raw);
 if(!isDeepStrictEqual(result.project,spec))fail('C8_OUTPUT_INVALID');
 // Check the emitted topological witness, not a second compiler.
 const order=new Map(result.dependencyOrder.map((id,i)=>[id,i]));
 const expected=new Set(spec.compositions.flatMap(c=>[c.id,...c.layers.map(l=>c.id+'/'+l.id)]));
 if(order.size!==result.dependencyOrder.length||order.size!==expected.size||[...expected].some(id=>!order.has(id)))fail('C8_OUTPUT_INVALID');
 const precedes=(dependency,dependent)=>order.has(dependency)&&order.has(dependent)&&order.get(dependency)<order.get(dependent);
 for(const c of spec.compositions)for(const l of c.layers){
  const key=c.id+'/'+l.id;
  if(!precedes(key,c.id)||l.parentId&&!precedes(c.id+'/'+l.parentId,key)||l.maskId&&!precedes(c.id+'/'+l.maskId,key)||l.kind==='composition'&&!precedes(l.compositionId,key))fail('C8_OUTPUT_INVALID');
 }
 return result;
}
const tileOutput=z.array(z.strictObject({id:z.string().min(1).max(96),group:z.string().min(1).max(96),x:z.number().finite(),y:z.number().finite(),width:z.number().finite().positive(),height:z.number().finite().positive(),opacity:z.literal(1),depth:z.number().int().min(0).max(8)})).min(1).max(32);
function tiles(input){
 const spec=SpatialTileLayoutSchema.parse(input),out=outputParse(tileOutput,layoutSpatialTiles(spec));
 const eps=1e-8; // Float64 roundoff, CSS pixel units.
 if(out.length!==spec.tiles.length)fail('C8_OUTPUT_INVALID');
 for(const [i,p] of out.entries()){
  const source=spec.tiles[i];
  if(p.id!==source.id||p.group!==source.group||p.depth!==source.depth||p.x< -eps||p.y< -eps||p.x+p.width>spec.width+eps||p.y+p.height>spec.height+eps||p.width<1-eps||p.height<1-eps)fail('C8_OUTPUT_INVALID');
  for(const q of out.slice(0,i)){
   const separated=p.x+p.width+spec.gap<=q.x+eps||q.x+q.width+spec.gap<=p.x+eps||p.y+p.height+spec.gap<=q.y+eps||q.y+q.height+spec.gap<=p.y+eps;
   if(!separated)fail('C8_OUTPUT_INVALID');
  }
 }
 return out;
}


const shapeResult=z.strictObject({ok:z.literal(true),shape:ShapeSpecSchema});
function shape(input){
 const raw=validateShape(input);
 if(!raw.ok)fail(raw.code);
 const result=outputParse(shapeResult,raw);
 // Schema may materialize the documented rect radius default.
 if(!isDeepStrictEqual(result.shape,ShapeSpecSchema.parse(input)))fail('C8_OUTPUT_INVALID');
 return result;
}
const morphRequest=z.strictObject({from:z.unknown(),to:z.unknown()});
const morphResult=z.strictObject({mode:z.enum(['morph','crossfade'])});
function morph(input){
 const req=morphRequest.parse(input),from=shape(req.from).shape,to=shape(req.to).shape;
 // Invalid shapes are rejected, not a silently successful mode.
 return outputParse(morphResult,negotiateShapeMorph(from,to));
}
const svgRequest=z.strictObject({shape:z.unknown(),canvas:z.unknown()});
const svgResult=z.strictObject({ok:z.literal(true),svg:z.string().min(1).max(180000)});
function svg(input){
 const req=svgRequest.parse(input),spec=shape(req.shape).shape;
 const raw=serializeShapeSvg(spec,req.canvas);
 if(!raw.ok)fail(raw.code);
 // Output is a bounded, standalone SVG generated from typed geometry,
 // not user markup. Host must use isolated image decoding, not innerHTML.
 return outputParse(svgResult,raw);
}
const opticalRequest=z.strictObject({layers:OpticalLayersSchema,policy:OpticalPolicy});
const unit=z.number().finite().min(0).max(1),rgb=z.tuple([unit,unit,unit]);
const opticalResult=z.array(z.strictObject({id:z.string().min(1).max(96),alpha:z.number().min(.58).max(1),contentOpacity:z.literal(1),blurPx:z.number().min(0).max(18.000001),refractionPx:z.number().min(0).max(5.000001),roughness:unit,edgeLight:unit,depth:z.number().int().min(0).max(8),readable:z.boolean(),base:rgb,ink:rgb})).max(64);
function optical(input){
 const req=opticalRequest.parse(input),out=outputParse(opticalResult,resolveOpticalLayers(req.layers,req.policy));
 if(out.length!==req.layers.length||out.filter(p=>p.alpha<1).length>req.policy.maxGlassLayers)fail('C8_OUTPUT_INVALID');
 for(const [i,p] of out.entries()){
  const l=req.layers[i],eps=1e-8,glass=(1-p.alpha)/.42;
  if(p.id!==l.id||p.depth!==l.depth||!isDeepStrictEqual(p.base,l.base)||!isDeepStrictEqual(p.ink,l.ink)||
   (!req.policy.glass||req.policy.intensity===0)&&p.alpha!==1||
   (!req.policy.refraction||req.policy.reducedMotion)&&p.refractionPx!==0||
   Math.abs(p.blurPx-glass*18)>eps||Math.abs(p.refractionPx-(req.policy.refraction&&!req.policy.reducedMotion?glass*5:0))>eps||
   glass>Math.min(1,l.focus*.5+l.press*.7+l.relation*.2)*req.policy.intensity+eps||
   !p.readable&&p.alpha!==1)fail('C8_OUTPUT_INVALID');
 }
 // The readable flag is a model diagnostic, not WCAG or renderer certification.
 return out;
}

function context(ctx) {
  if (!ctx || typeof ctx !== 'object' || types.isProxy(ctx)) fail('C8_CONTEXT_INVALID');
  const read = key => { const d = Object.getOwnPropertyDescriptor(ctx,key); if (!d || !('value' in d)) fail('C8_CONTEXT_INVALID'); return d.value; };
  for (const k of ['tenantId','actorId','idempotencyKey']) {
    const v=read(k); if (typeof v!=='string' || !v.trim() || v.length>200) fail('C8_CONTEXT_INVALID');
  }
  const signal=read('signal');
  if (!(signal instanceof AbortSignal) || types.isProxy(signal)) fail('C8_CONTEXT_INVALID');
  signalAborted(signal); // intrinsic brand check; never invoke caller's own aborted getter
  return signal;
}
function wrap(fn) {
  return async (input,ctx) => {
    const signal=context(ctx);
    if (signalAborted(signal)) fail('C8_ABORTED');
    const snapshot=jsonSnapshot(input,maxInput,'C8_INPUT_INVALID');
    let value;
    try { value=fn(snapshot); }
    catch (e) {
      if (e instanceof z.ZodError) fail('C8_SCHEMA_INVALID');
      if (e instanceof Error && (allowed.has(e.message) || ['C8_INPUT_LIMIT','C8_INPUT_INVALID','C8_OUTPUT_INVALID'].includes(e.message))) fail(e.message);
      fail('C8_INTERNAL');
    }
    if (signalAborted(signal)) fail('C8_ABORTED');
    const output=jsonSnapshot(value,maxOutput,'C8_OUTPUT_INVALID');
    if (signalAborted(signal)) fail('C8_ABORTED');
    return {output};
  };
}
function deepFreeze(v) { if(v && typeof v==='object' && !Object.isFrozen(v)){for(const child of Object.values(v))deepFreeze(child);Object.freeze(v);}return v; }
// The host supplies the exact manifest and upstream validator. This function does not authorize execution.
function createPackage(manifest, validateCapabilityPackage, selectedIds, handlers) {
  if (typeof validateCapabilityPackage !== 'function') fail('C8_VALIDATOR_REQUIRED');
  const m=jsonSnapshot(manifest,maxInput,'C8_MANIFEST_INVALID');
  if (m?.packageName!==packageIdentity.packageName || m.version!==packageIdentity.version || m.contractVersion!==packageIdentity.contractVersion || !Array.isArray(m.capabilities) || m.capabilities.length!==selectedIds.length ||
      new Set(m.capabilities.map(c=>c?.id)).size!==selectedIds.length ||
      m.capabilities.some(c=>!c || !selectedIds.includes(c.id) || c.kind!=='tool' || !Array.isArray(c.sideEffects) || c.sideEffects.length ||
      c.idempotency!=='idempotent' || c.retryable!==false || c.compensatable!==false ||
      !Array.isArray(c.permissions) || c.permissions.length===0 || c.permissions.some(p=>typeof p!=='string'||!p.trim()) || new Set(c.permissions).size!==c.permissions.length || typeof c.requiresApproval!=='boolean' ||
      !['low','medium','high','critical'].includes(c.risk))) fail('C8_MANIFEST_INVALID');
  const executors=Object.freeze(Object.assign(Object.create(null),Object.fromEntries(selectedIds.map((id,i)=>[id,wrap(handlers[i])]))));
  const original=jsonSnapshot(m,maxInput,'C8_MANIFEST_INVALID');
  const checked=validateCapabilityPackage({manifest:m,executors});
  // The host supplies the trusted upstream validator. Refuse silent defaults,
  // unknown-field stripping, altered metadata or duplicated/missing contracts.
  const normalized=jsonSnapshot(checked?.manifest,maxInput,'C8_VALIDATOR_RESULT_INVALID');
  const contracts=jsonSnapshot(checked?.capabilities,maxInput,'C8_VALIDATOR_RESULT_INVALID');
  if (!isDeepStrictEqual(original,normalized)||!isDeepStrictEqual(normalized.capabilities,contracts)) fail('C8_VALIDATOR_RESULT_INVALID');
  return Object.freeze({manifest:deepFreeze(normalized),executors});
}

export function createCandidatePackage(manifest,validateCapabilityPackage){return createPackage(manifest,validateCapabilityPackage,ids,[score,plan,spatial]);}
export function createTypographyCandidatePackage(manifest,validateCapabilityPackage){return createPackage(manifest,validateCapabilityPackage,typographyIds,[score,plan,spatial,typography,editorial]);}

export function createGraphicsCandidatePackage(manifest,validateCapabilityPackage){return createPackage(manifest,validateCapabilityPackage,graphicsIds,[score,plan,spatial,typography,editorial,composition,tiles]);}

export function createVisualCandidatePackage(manifest,validateCapabilityPackage){return createPackage(manifest,validateCapabilityPackage,visualIds,[score,plan,spatial,typography,editorial,composition,tiles,shape,morph,svg,optical]);}
