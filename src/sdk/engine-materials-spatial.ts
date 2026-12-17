import { z } from 'zod';
import {
 surfaceTarget, sampleSurface, surfaceCss,
} from '../factory/materials/surface.js';
import {
 sampleAmbientField, blendAmbientFrames, ambientCss,
} from '../factory/materials/ambient-field.js';
import { compileSpatialView } from '../factory/spatial/topography.js';
import {
 spatialBookmark, interpolateSpatialCamera, spatialSemanticLevel,
} from '../factory/spatial/navigation.js';
import {
 layoutSpatialTiles, SpatialTransition,
} from '../factory/graphics/spatial-layout.js';
import { SpatialFocusSchema } from './engine-specs.js';
import {
 createEngineExecutor, EngineRefFields, requireEngineAuthority,
 isStringSet, type MotionEnginePortProvider, type MotionEngineResource,
} from './engine-core.js';

function spatialAuthority(resource: MotionEngineResource) {
 requireEngineAuthority(
  (resource.capabilityId === 'spatial.view.compile'
   || resource.capabilityId === 'spatial.camera.navigate')
  && typeof resource.authority?.scope?.tenantId === 'string'
  && typeof resource.authority?.scope?.workspaceId === 'string'
  && isStringSet(resource.authority?.sourceRefs)
  && isStringSet(resource.authority?.visualRefs));
 if (resource.capabilityId !== 'spatial.view.compile'
  && resource.capabilityId !== 'spatial.camera.navigate') {
  throw Error('IAMOTION_ENGINE_POLICY_INVALID');
 }
 return {
  scope: { ...resource.authority.scope },
  sourceRefs: new Set(resource.authority.sourceRefs),
  visualRefs: new Set(resource.authority.visualRefs),
 };
}

/** Ola 3 family: surface/ambient materials and spatial view/camera/tiles.
 * Host reduced-motion is OR-ed into every policy/spec that carries one;
 * SpatialTransition is wrapped as a pure function of from/to poses. */
export function createMaterialsSpatialEngineExecutors(
 getPort: MotionEnginePortProvider,
) {
 return {
  'surface.resolve': createEngineExecutor(
   getPort, 'surface.resolve',
   z.strictObject({
    ...EngineRefFields,
    stage: z.number().int().min(0).max(3),
    elapsedMs: z.number().finite().min(0).max(300000).optional(),
    durationMs: z.number().finite().min(0).max(1000).optional(),
   }),
   ({ input, resource, specification }) => {
    const policy = { ...specification.policy,
     reducedMotion: resource.reducedMotion
      || specification.policy.reducedMotion };
    const target = surfaceTarget(input.stage as number, policy);
    const from = surfaceTarget(specification.fromStage ?? 0, policy);
    const pose = input.elapsedMs === undefined ? target
     : sampleSurface(from, target, input.elapsedMs as number,
       (input.durationMs as number | undefined) ?? 600);
    return { target, pose, css: surfaceCss(pose, specification.supportsGlass) };
   }),

  'ambient.sample': createEngineExecutor(
   getPort, 'ambient.sample',
   z.strictObject({
    ...EngineRefFields,
    timeMs: z.number().finite().min(0).max(300000),
    blendProgress: z.number().finite().min(0).max(1).optional(),
   }),
   ({ input, resource, specification }) => {
    const field = { ...specification.field,
     reducedMotion: resource.reducedMotion
      || specification.field.reducedMotion };
    let frame = sampleAmbientField(field, input.timeMs as number);
    if (specification.blendField && input.blendProgress !== undefined) {
     const next = sampleAmbientField({ ...specification.blendField,
      reducedMotion: resource.reducedMotion
       || specification.blendField.reducedMotion },
      input.timeMs as number);
     frame = blendAmbientFrames(frame, next, input.blendProgress as number);
    }
    return { frame, css: ambientCss(frame) };
   }),

  'spatial.view.compile': createEngineExecutor(
   getPort, 'spatial.view.compile',
   z.strictObject({ ...EngineRefFields }),
   ({ resource, specification }) => compileSpatialView(
    specification.view, spatialAuthority(resource), specification.previous)),

  'spatial.camera.navigate': createEngineExecutor(
   getPort, 'spatial.camera.navigate',
   z.strictObject({
    ...EngineRefFields,
    focus: SpatialFocusSchema,
    progress: z.number().finite().min(0).max(1).optional(),
   }),
   ({ input, resource, specification }) => {
    const world = compileSpatialView(specification.view,
     spatialAuthority(resource), specification.previous);
    const bookmark = spatialBookmark(world,
     input.focus as Parameters<typeof spatialBookmark>[1]);
    const from = spatialBookmark(world, specification.fromFocus
     ?? { kind: 'overview' });
    const pose = interpolateSpatialCamera(from, bookmark,
     (input.progress as number | undefined) ?? 1, resource.reducedMotion);
    return { bookmark, pose, semanticLevel: spatialSemanticLevel(pose.distance) };
   }),

  'spatial.tiles.layout': createEngineExecutor(
   getPort, 'spatial.tiles.layout',
   z.strictObject({
    ...EngineRefFields,
    timeMs: z.number().finite().min(0).max(300000).optional(),
    durationMs: z.number().finite().min(120).max(1200).optional(),
    staggerMs: z.number().finite().min(0).max(100).optional(),
   }),
   ({ input, resource, specification }) => {
    const layout = layoutSpatialTiles(specification.layout);
    if (!specification.from) return { layout, poses: layout };
    // Pure transition: seed the stateful engine with the from-poses as a
    // completed transition, retarget to the new layout at t=0, sample.
    const transition = new SpatialTransition();
    if (specification.from.length) {
     transition.retarget(specification.from, -10000, 120, 0);
    }
    transition.retarget(layout, 0,
     (input.durationMs as number | undefined) ?? 600,
     (input.staggerMs as number | undefined) ?? 45);
    const poses = transition.sample(
     (input.timeMs as number | undefined) ?? 0, resource.reducedMotion);
    return { layout, poses };
   }),
 };
}
