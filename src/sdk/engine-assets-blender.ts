import { z } from 'zod';
import { ScopedLexicalIndex } from '../factory/assets/retrieval.js';
import { ScopedHybridIndex } from '../factory/assets/hybrid-retrieval.js';
import { buildScopedVisualBrief } from '../factory/assets/proposal-context.js';
import { compileRag, type RagCard } from '../factory/assets/rag-compiler.js';
import { validateReconstructionRecipe } from '../factory/renderers/blender/recipe.js';
import { compileSculpture } from '../factory/renderers/blender/sculpture.js';
import {
 createEngineExecutor, EngineRefFields, requireEngineAuthority,
 isStringSet, type MotionEnginePortProvider, type MotionEngineResource,
} from './engine-core.js';

function authorizedScopes(resource: MotionEngineResource): Set<string> {
 requireEngineAuthority(
  (resource.capabilityId === 'assets.retrieve.scoped'
   || resource.capabilityId === 'assets.brief.build'
   || resource.capabilityId === 'assets.rag.compile')
  && isStringSet(resource.authorizedScopes));
 if (resource.capabilityId !== 'assets.retrieve.scoped'
  && resource.capabilityId !== 'assets.brief.build'
  && resource.capabilityId !== 'assets.rag.compile') {
  throw Error('IAMOTION_ENGINE_POLICY_INVALID');
 }
 return new Set(resource.authorizedScopes);
}
function requireScope(scopes: ReadonlySet<string>, scope: string): void {
 // Scope denial throws: an unauthorized scope must never look like an
 // empty result set.
 if (!scopes.has(scope)) throw Error('IAMOTION_ENGINE_DENIED');
}

/** Ola 3 family: scoped asset retrieval/brief/RAG compilation and Blender
 * recipe validation/sculpture compilation. Cards/sources are host index
 * content; indexes are built per call and discarded, embeddings and asset
 * authorization stay host-side, and no Blender process is ever spawned —
 * these validate/compile recipes only. */
export function createAssetsBlenderEngineExecutors(
 getPort: MotionEnginePortProvider,
) {
 const queryInput = z.strictObject({
  ...EngineRefFields,
  query: z.string().min(1).max(512),
 });
 return {
  'assets.retrieve.scoped': createEngineExecutor(
   getPort, 'assets.retrieve.scoped',
   queryInput.extend({
    limit: z.number().int().min(1).max(50).optional(),
   }),
   ({ input, resource, specification }) => {
    const scopes = authorizedScopes(resource);
    requireScope(scopes, specification.scope);
    const cards = specification.cards as RagCard[];
    const access = {
     authorizedScopes: scopes, scope: specification.scope,
     locale: specification.locale,
     bases: specification.bases ? new Set(specification.bases) : undefined,
     limit: (input.limit as number | undefined) ?? 10,
    };
    if (!specification.hybrid) {
     return { mode: 'lexical' as const,
      hits: new ScopedLexicalIndex(cards).search(input.query as string, access) };
    }
    return new ScopedHybridIndex(cards, specification.hybrid.vectors,
     specification.hybrid.model).search(input.query as string, access,
     specification.hybrid.queryVector, specification.hybrid.weights);
   }),

  'assets.brief.build': createEngineExecutor(
   getPort, 'assets.brief.build', queryInput,
   ({ input, resource, specification }) => {
    const scopes = authorizedScopes(resource);
    requireScope(scopes, specification.scope);
    return buildScopedVisualBrief(
     new ScopedLexicalIndex(specification.cards as RagCard[]),
     input.query as string, {
      scope: specification.scope, authorizedScopes: scopes,
      locale: specification.locale,
      approvedAssetsByVisualId: new Map(
       Object.entries(specification.approvedAssetsByVisualId)),
      characterBudget: specification.characterBudget,
     });
   }),

  'assets.rag.compile': createEngineExecutor(
   getPort, 'assets.rag.compile',
   z.strictObject({ ...EngineRefFields }),
   async ({ resource, specification }) => {
    requireScope(authorizedScopes(resource), specification.input.scope);
    return compileRag(specification.input, specification.previous ?? []);
   }),

  'blender.recipe.validate': createEngineExecutor(
   getPort, 'blender.recipe.validate',
   z.strictObject({ ...EngineRefFields }),
   ({ specification }) => validateReconstructionRecipe(
    specification.recipe, new Set(specification.authorizedAssets))),

  'blender.sculpture.compile': createEngineExecutor(
   getPort, 'blender.sculpture.compile',
   z.strictObject({ ...EngineRefFields }),
   ({ specification }) => compileSculpture(specification)),
 };
}
