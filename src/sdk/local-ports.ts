// Local deterministic proposal provider and port. It never calls a model or network.
import { z } from 'zod';
import { MotionSpec } from '../contracts.js';
import type { ScopedLexicalIndex } from '../factory/assets/retrieval.js';
import type { ScopedBriefAccess } from '../factory/assets/proposal-context.js';
import { LocalProposalConfig, type DraftProvider } from '../llm/proposal-runner.js';
import type { MotionExecutionContext } from './behavior-executor.js';
import type { MotionProposalContext, MotionProposalPort } from './workflow-executors.js';

const BriefData = z.object({
  query: z.string(),
  references: z.array(z.object({ referenceId: z.string() })).max(64),
  approvedAssetIds: z.array(z.string()).max(64),
});

const behaviorWords: ReadonlyArray<readonly [MotionSpec['behavior'], readonly string[]]> = [
  ['breathe', ['respir', 'breathe', 'aliento', 'respiración']],
  ['float', ['flot', 'float', 'levit', 'suspend']],
  ['settle', ['asent', 'settle', 'calma', 'aterriz']],
  ['reveal', ['revel', 'reveal', 'descubr', 'mostrar']],
  ['cascade', ['cascad', 'cascade', 'secuencia', 'escalon']],
  ['orbit', ['orbit', 'girar', 'rotar', 'alrededor']],
  ['pulse', ['puls', 'pulse', 'latid', 'latir']],
  ['dissolve', ['disolv', 'dissolve', 'fundid', 'desvanec']],
];

function pickBehavior(query: string): MotionSpec['behavior'] {
  const normalized = query.toLowerCase();
  for (const [behavior, words] of behaviorWords) {
    if (words.some((word) => normalized.includes(word))) return behavior;
  }
  return 'reveal';
}
function pickOutput(query: string): MotionSpec['output'] {
  const normalized = query.toLowerCase();
  if (/\bmp4\b/.test(normalized)) return 'mp4';
  if (/\bwebm\b/.test(normalized)) return 'webm';
  if (/\bglb\b|\b3d\b|blender/.test(normalized)) return 'glb';
  if (/\bwebp\b/.test(normalized)) return 'webp';
  return 'svg';
}
function pickDuration(query: string): number {
  const match = /(\d+(?:\.\d+)?)\s*(ms|milisegundos?|s|seg|segundos?)\b/i.exec(query);
  if (!match) return 2400;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return 2400;
  const milliseconds = /^(ms|milisegundos?)$/i.test(match[2]) ? value : value * 1000;
  return Math.max(100, Math.min(60000, Math.round(milliseconds)));
}

/** Deterministic local draft provider: builds one validated MotionSpec from the scoped brief. */
export function createDeterministicMotionProvider(): DraftProvider {
  return {
    mode: 'mock',
    modelId: 'iamotion-local-deterministic',
    async generate(input) {
      let data: z.infer<typeof BriefData>;
      try {
        data = BriefData.parse(JSON.parse(input.data));
      } catch {
        return 'invalid';
      }
      const title = data.query.replace(/\s+/gu, ' ').trim().slice(0, 160) || 'Propuesta';
      const assetIds = [...new Set(data.approvedAssetIds.filter((id) => /^[a-f0-9]{64}$/u.test(id)))].slice(0, 32);
      const referenceIds = data.references.map((reference) => reference.referenceId).slice(0, 5);
      const spec = {
        schemaVersion: 1, title, assetIds, durationMs: pickDuration(data.query),
        behavior: pickBehavior(data.query), output: pickOutput(data.query),
      };
      return JSON.stringify({ spec, referenceIds });
    },
  };
}

export interface LocalMotionProposalOptions {
  index: ScopedLexicalIndex;
  access: ScopedBriefAccess;
  /** Optional host provider; defaults to the deterministic local provider. */
  provider?: DraftProvider;
  config?: unknown;
}

/** Build a proposal port from host-owned scoped inputs. Returns undefined when no host data is provided. */
export function createLocalMotionProposalPort(options: LocalMotionProposalOptions): MotionProposalPort {
  const provider = options.provider ?? createDeterministicMotionProvider();
  if (!/^[a-zA-Z0-9_.:/-]{1,96}$/u.test(provider.modelId)) throw Error('IAMOTION_PROPOSAL_PROVIDER_INVALID');
  const config = options.config ?? {
    mode: provider.mode, modelId: provider.modelId, timeoutMs: 2000,
    maxInputCharacters: 16384, maxOutputCharacters: 8192, repairOnce: false,
  };
  LocalProposalConfig.parse(config);
  return {
    async resolve(_ctx: MotionExecutionContext, _request): Promise<MotionProposalContext> {
      return { index: options.index, access: options.access, config, provider };
    },
  };
}
