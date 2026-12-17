import { z } from 'zod';
import { sampleBehaviorTimeline } from '../factory/behaviors/sampler.js';
import { expandBehavior } from '../factory/behaviors/grammar.js';
import { retrieveAestheticTechniques } from '../factory/graphics/aesthetic-runtime.js';
import {
 createMotionDocumentStore, MotionEditSchema,
} from './motion-document.js';
import {
 createEngineExecutor, EngineRefFields, requireEngineAuthority,
 type MotionEnginePortProvider,
} from './engine-core.js';

/** Ola 3 family: behavior sampling/expansion, document editing and
 * aesthetic technique retrieval. */
export function createBehaviorEngineExecutors(
 getPort: MotionEnginePortProvider,
) {
 return {
  'motion.behavior.sample': createEngineExecutor(
   getPort, 'motion.behavior.sample',
   z.strictObject({
    ...EngineRefFields,
    timeMs: z.number().finite().min(0).max(300000),
   }),
   ({ input, resource, specification }) => sampleBehaviorTimeline(
    specification, input.timeMs as number, resource.reducedMotion)),

  'motion.behavior.expand': createEngineExecutor(
   getPort, 'motion.behavior.expand',
   z.strictObject({
    ...EngineRefFields,
    intensity: z.number().min(0).max(1).optional(),
   }),
   ({ input, resource, specification }) => {
    requireEngineAuthority(resource.capabilityId === 'motion.behavior.expand'
     && typeof resource.asset?.visualId === 'string'
     && Array.isArray(resource.asset.partIds)
     && Array.isArray(resource.asset.properties)
     && Number.isInteger(resource.asset.maxDurationMs));
    if (resource.capabilityId !== 'motion.behavior.expand') {
     throw Error('IAMOTION_ENGINE_POLICY_INVALID');
    }
    const request = input.intensity === undefined ? specification
     : { ...specification, intensity: input.intensity as number };
    // Validation verdict is the result (like motion.spec.propose): an
    // invalid expansion is confirmed with ok:false, never applied.
    return expandBehavior(request, {
     visualId: resource.asset.visualId,
     partIds: new Set(resource.asset.partIds),
     properties: new Set(resource.asset.properties),
     maxDurationMs: resource.asset.maxDurationMs,
     allowIdleLoop: false,
    });
   }),

  'motion.document.edit': createEngineExecutor(
   getPort, 'motion.document.edit',
   z.strictObject({
    ...EngineRefFields,
    action: z.enum(['edit', 'replace', 'undo', 'redo', 'snapshot']),
    expectedRevision: z.number().int().nonnegative(),
    edits: MotionEditSchema.shape.edits.optional(),
    composition: z.unknown().optional(),
   }),
   ({ input, specification }) => {
    // Stateless: host supplies document+history, child returns the next
    // document+history; persisting it (or not) is the host/parent decision.
    // No child store survives the call.
    const store = createMotionDocumentStore(
     specification.document, specification.history);
    const expected = input.expectedRevision as number;
    let document;
    switch (input.action) {
     case 'snapshot':
      if (expected !== specification.document.revision) {
       throw Error('STALE_MOTION_REVISION');
      }
      document = store.snapshot(); break;
     case 'edit':
      document = store.edit({ expectedRevision: expected, edits: input.edits });
      break;
     case 'replace':
      document = store.replace({
       expectedRevision: expected, composition: input.composition });
      break;
     case 'undo': document = store.undo(expected); break;
     case 'redo': document = store.redo(expected); break;
     default: throw Error('IAMOTION_ENGINE_POLICY_INVALID');
    }
    return { document, history: store.history() };
   }),

  'aesthetic.techniques.retrieve': createEngineExecutor(
   getPort, 'aesthetic.techniques.retrieve',
   z.strictObject({
    ...EngineRefFields,
    query: z.string().min(1).max(512),
   }),
   ({ input, specification }) => retrieveAestheticTechniques(
    input.query as string, new Set(specification.features))),
 };
}
