import { z } from 'zod';
import {
 loadParticleRecipes, compileParticleRecipe,
} from '../factory/graphics/recipes.js';
import { ParticleField } from '../factory/graphics/particles/simulate.js';
import { ParticlePointer } from '../factory/graphics/particles/interaction.js';
import {
 OrganicField, constellationTargets, ribbonTargets,
} from '../factory/graphics/particles/organic-field.js';
import {
 createEngineExecutor, EngineRefFields, type MotionEnginePortProvider,
} from './engine-core.js';

const unit = z.number().finite().min(0).max(1);
const OrganicPointer = z.strictObject({
 position: z.tuple([unit, unit, unit]),
 strength: z.number().finite().min(-8).max(8),
 radius: z.number().finite().min(.01).max(2),
});

/** Ola 3 family: particle recipes and fields. Both fields are stateful
 * engines wrapped without child state: ParticleField continues from the
 * host checkpoint and returns the next one; OrganicField has no checkpoint
 * in the engine, so it is wrapped honestly as a pure function of
 * seed+targets+ticks recomputed from the origin on every call (declared in
 * the manifest), never as a resumable session. */
export function createParticleEngineExecutors(
 getPort: MotionEnginePortProvider,
) {
 return {
  'particles.recipe.compile': createEngineExecutor(
   getPort, 'particles.recipe.compile',
   z.strictObject({
    ...EngineRefFields,
    recipeId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,95}$/u),
   }),
   ({ input, specification }) => compileParticleRecipe(
    loadParticleRecipes(specification.recipes),
    input.recipeId as string, new Set(specification.capabilities))),

  'particles.field.simulate': createEngineExecutor(
   getPort, 'particles.field.simulate',
   z.strictObject({
    ...EngineRefFields,
    ticks: z.number().int().min(0).max(4096),
    pointer: ParticlePointer.optional(),
   }),
   ({ input, resource, specification }) => {
    const field = new ParticleField(
     specification.field, specification.checkpoint);
    // Host reduced-motion freezes advancement: sample/checkpoint of the
    // authorized state only, no ticks are consumed.
    const ticks = resource.reducedMotion ? 0 : input.ticks as number;
    field.advance(ticks, input.pointer);
    const checkpoint = field.checkpoint();
    return { tick: checkpoint.tick, particles: field.sample(), checkpoint };
   }),

  'particles.organic.field': createEngineExecutor(
   getPort, 'particles.organic.field',
   z.strictObject({
    ...EngineRefFields,
    ticks: z.number().int().min(0).max(2400),
    assembly: unit,
    pointer: OrganicPointer.optional(),
   }),
   ({ input, resource, specification }) => {
    const field = new OrganicField(specification.field);
    if (specification.targets) field.setTargets(specification.targets);
    else if (specification.form === 'constellation') {
     field.setTargets(constellationTargets(specification.field.count));
    } else if (specification.form === 'ribbon') {
     field.setTargets(ribbonTargets(specification.field.count));
    }
    const ticks = resource.reducedMotion ? 0 : input.ticks as number;
    // Engine caps one advance at 240 ticks; chunking is exact because the
    // field is deterministic and tick-indexed.
    for (let done = 0; done < ticks; done += 240) {
     field.advance(Math.min(240, ticks - done),
      input.assembly as number, input.pointer);
    }
    return {
     count: specification.field.count, ticks,
     positions: Array.from(field.sample()),
    };
   }),
 };
}
