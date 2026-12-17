import { z } from 'zod';
import { resolveGraphicsLayout } from '../factory/graphics/layout.js';
import { prepareGraphicsText } from '../factory/graphics/text.js';
import { prepareBarChart } from '../factory/graphics/data.js';
import {
 compileEditorialMotion, sampleEditorial,
} from '../factory/graphics/editorial-motion.js';
import { prepareRevenueSculpture } from '../factory/graphics/analytics-sculpture.js';
import {
 createEngineExecutor, EngineRefFields, requireEngineAuthority,
 isStringSet, type MotionEnginePortProvider, type MotionEngineResource,
} from './engine-core.js';

function datasetAuthority(resource: MotionEngineResource) {
 requireEngineAuthority(
  (resource.capabilityId === 'graphics.data.bars'
   || resource.capabilityId === 'analytics.sculpture.prepare')
  && isStringSet(resource.authorizedScopes)
  && typeof resource.datasetReader?.read === 'function');
 if (resource.capabilityId !== 'graphics.data.bars'
  && resource.capabilityId !== 'analytics.sculpture.prepare') {
  throw Error('IAMOTION_ENGINE_POLICY_INVALID');
 }
 return resource;
}

/** Ola 3 family: layout/text/data/editorial/analytics. Measurement and
 * dataset reads are host callbacks in the resource (DOM/font metrics and
 * data authority stay host-side); scope denial throws instead of returning
 * empty data so authorization failure is never mistaken for no rows. */
export function createGraphicsEngineExecutors(
 getPort: MotionEnginePortProvider,
) {
 const refOnly = z.strictObject({ ...EngineRefFields });
 return {
  'graphics.layout.resolve': createEngineExecutor(
   getPort, 'graphics.layout.resolve', refOnly,
   ({ resource, specification }) => {
    requireEngineAuthority(resource.capabilityId === 'graphics.layout.resolve'
     && typeof resource.measure === 'function');
    if (resource.capabilityId !== 'graphics.layout.resolve') {
     throw Error('IAMOTION_ENGINE_POLICY_INVALID');
    }
    return resolveGraphicsLayout(specification, resource.measure);
   }),

  'graphics.text.prepare': createEngineExecutor(
   getPort, 'graphics.text.prepare', refOnly,
   ({ specification }) => prepareGraphicsText(specification)),

  'graphics.data.bars': createEngineExecutor(
   getPort, 'graphics.data.bars', refOnly,
   async ({ resource, specification }) => {
    const host = datasetAuthority(resource);
    if (!host.authorizedScopes.has(specification.request.scope)) {
     throw Error('IAMOTION_ENGINE_DENIED');
    }
    return prepareBarChart(specification.request,
     new Set(host.authorizedScopes), host.datasetReader,
     specification.domain);
   }),

  'editorial.compile': createEngineExecutor(
   getPort, 'editorial.compile', refOnly,
   ({ specification }) => compileEditorialMotion(
    specification.text, specification.motion)),

  'editorial.sample': createEngineExecutor(
   getPort, 'editorial.sample',
   z.strictObject({
    ...EngineRefFields,
    timeMs: z.number().finite().min(0).max(300000),
   }),
   ({ input, resource, specification }) => sampleEditorial(
    compileEditorialMotion(specification.text, specification.motion),
    input.timeMs as number, resource.reducedMotion)),

  'analytics.sculpture.prepare': createEngineExecutor(
   getPort, 'analytics.sculpture.prepare', refOnly,
   async ({ resource, specification }) => {
    const host = datasetAuthority(resource);
    if (!host.authorizedScopes.has(specification.request.scope)) {
     throw Error('IAMOTION_ENGINE_DENIED');
    }
    return prepareRevenueSculpture(specification.request,
     new Set(host.authorizedScopes), host.datasetReader,
     specification.domain, specification.layout);
   }),
 };
}
