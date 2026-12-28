import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as sdk from '../../dist/index.js';
import {
  createIAMotionCapabilityPackage, buildMotionPackageManifest, capabilityRegistry, buildMotionKnowledge,
  createGrantedMotionHost, ScopedLexicalIndex,
} from '../../dist/index.js';

const ctx = { tenantId: 'tenant-a', actorId: 'actor-a', idempotencyKey: 'claim-a', signal: new AbortController().signal };
const ref = { resourceId: 'visual-1', revision: 'r1' };
const spatialSpec = { nodes: [{ id: 'card', group: 'g', order: 0, depth: 2,
  from: { x: 0, y: 0, width: 100, height: 100 }, to: { x: 20, y: 10, width: 100, height: 100 },
  relation: 1, visibility: 'retain' }], durationMs: 300, staggerMs: 0, intensity: 1, reducedMotion: false };
const sceneSpec = { version: 1, id: 'scene', durationMs: 500,
  layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const scenePolicy = { surface: { glass: true, spatial: true, reducedMotion: false, intensity: 1 },
  particles: false, maxParticles: 0, maxVertices: 0, maxSculptureParts: 0 };
const baseHost = {
  resolveAsset: async () => undefined,
  current: async () => true,
  resolveVisual: async (c, id, r) => ({ ...r, tenantId: c.tenantId, actorId: c.actorId, capabilityId: id,
    specification: spatialSpec, policy: {}, lockedText: new Map(), features: new Set(), reducedMotion: true }),
  currentVisual: async () => true,
};
const card = { id: 'rag:fixture', scope: 'fixture', visualId: 'fixture', locale: 'es', basis: 'source-spec',
  title: 'Fixtures', text: 'fixture motion', conflicting: false, evidenceIds: ['fixture:spec'] };
const access = { scope: 'fixture', authorizedScopes: new Set(['fixture']), locale: 'es',
  approvedAssetsByVisualId: new Map(), characterBudget: 300 };
const draftSpec = { schemaVersion: 1, title: 'Fixture', behavior: 'float', assetIds: [], output: 'svg', durationMs: 500 };
const provider = { mode: 'mock', modelId: 'fixture',
  async generate() { return JSON.stringify({ spec: draftSpec, referenceIds: [card.id] }); } };
const proposalContext = {
  index: new ScopedLexicalIndex([card]), access, provider,
  config: { mode: 'mock', modelId: 'fixture', timeoutMs: 1000,
    maxInputCharacters: 4000, maxOutputCharacters: 2000, repairOnce: false },
};
const exportSpec = { schemaVersion: 1, renderer: 'fixture-renderer', sourceRevision: 1, colorSpace: 'srgb',
  byteBudget: 100000, format: 'svg', width: 100, height: 100, alpha: false, fallback: 'png' };
const renderCapabilities = { renderer: 'fixture-renderer', formats: new Set(['svg', 'png']), alphaFormats: new Set([]),
  sanitizedSvg: true, maxPixels: 1000000, maxBytes: 1000000, maxFrames: 100 };

test('workflow operations are exported, contracts are honest and status reports bound ports', async () => {
  const pkg = createIAMotionCapabilityPackage(baseHost);
  assert.equal(pkg.manifest.capabilities.length, 18);
  assert.deepEqual(Object.keys(pkg.executors).sort(), pkg.manifest.capabilities.map((c) => c.id).sort());
  assert.deepEqual(pkg.manifest.capabilities.find((c) => c.id === 'motion.render.request').sideEffects,
    [{ kind: 'write', target: 'render-job-queue', reversible: false }]);
  assert.deepEqual(pkg.manifest.capabilities.find((c) => c.id === 'motion.jobs.read').sideEffects,
    [{ kind: 'read', target: 'render-job', reversible: true }]);
  const status = await pkg.executors['motion.status']({}, ctx);
  assert.equal(status.outcome, 'confirmed');
  assert.equal(status.output.localOnly, true);
  assert.equal(status.output.integration.productionEnabled, false);
  assert.equal(status.output.integration.renderEnabled, false);
  assert.deepEqual(status.output.ports, { assets: false, proposal: false, render: false, jobs: false });
  assert.ok(status.output.capabilities.includes('motion.preview.request'));
  await assert.rejects(pkg.executors['motion.status']({ extra: 1 }, ctx));
  await assert.rejects(pkg.executors['motion.status']({}, { ...ctx, actorId: ' ' }), /IAMOTION_PRINCIPAL_REQUIRED/);
});

test('workflow ports fail closed when the host does not bind them', async () => {
  const pkg = createIAMotionCapabilityPackage(baseHost);
  await assert.rejects(pkg.executors['motion.spec.propose']({ query: 'fixture', promptVersion: 1 }, ctx),
    /IAMOTION_PROPOSAL_PORT_UNAVAILABLE/);
  await assert.rejects(pkg.executors['motion.render.request']({ spec: exportSpec }, ctx),
    /IAMOTION_RENDER_PORT_UNAVAILABLE/);
  await assert.rejects(pkg.executors['motion.jobs.read']({ jobId: 'job-fixture-1' }, ctx),
    /IAMOTION_JOB_PORT_UNAVAILABLE/);
});

test('proposal returns a validated draft only through a host-bound scoped context', async () => {
  const pkg = createIAMotionCapabilityPackage({ ...baseHost, proposal: { resolve: async () => proposalContext } });
  const result = await pkg.executors['motion.spec.propose']({ query: 'fixture', promptVersion: 1 }, ctx);
  assert.equal(result.outcome, 'confirmed');
  assert.equal(result.output.status, 'proposal_only');
  assert.equal(result.output.draft.spec.behavior, 'float');
  assert.equal(result.output.draft.referenceIds[0], card.id);
  assert.match(result.output.receipts[0].promptHash, /^[a-f0-9]{64}$/);
  const denied = createIAMotionCapabilityPackage({ ...baseHost,
    proposal: { resolve: async () => ({ ...proposalContext, access: { ...access, authorizedScopes: new Set() } }) } });
  await assert.rejects(denied.executors['motion.spec.propose']({ query: 'fixture', promptVersion: 1 }, ctx),
    /IAMOTION_PROPOSAL_SCOPE_DENIED/);
  const wrong = createIAMotionCapabilityPackage({ ...baseHost,
    proposal: { resolve: async () => ({ ...proposalContext,
      provider: { mode: 'mock', modelId: 'fixture',
        async generate() { return JSON.stringify({ spec: { ...draftSpec, assetIds: ['f'.repeat(64)] }, referenceIds: [card.id] }); } } }) } });
  await assert.rejects(wrong.executors['motion.spec.propose']({ query: 'fixture', promptVersion: 1 }, ctx),
    /IAMOTION_PROPOSAL_UNAUTHORIZED_REFERENCE/);
  const missing = createIAMotionCapabilityPackage({ ...baseHost, proposal: { resolve: async () => undefined } });
  await assert.rejects(missing.executors['motion.spec.propose']({ query: 'fixture', promptVersion: 1 }, ctx),
    /IAMOTION_PROPOSAL_CONTEXT_INVALID/);
});

test('preview samples an authorised resource and fails closed on revoked resource or bad samples', async () => {
  const host = { ...baseHost,
    resolveVisual: async (c, id, r) => ({ ...r, tenantId: c.tenantId, actorId: c.actorId, capabilityId: id,
      specification: id === 'spatial.sample' ? spatialSpec : sceneSpec, policy: scenePolicy,
      lockedText: new Map(), features: new Set(['surface']), reducedMotion: true }) };
  const pkg = createIAMotionCapabilityPackage(host);
  const scene = await pkg.executors['motion.preview.request']({ capabilityId: 'aesthetic.sample', ...ref,
    samples: [{ timeMs: 0 }, { timeMs: 250 }] }, ctx);
  assert.equal(scene.output.samples.length, 2);
  assert.equal(scene.output.samples[0].value[0].id, 'card');
  assert.equal(scene.output.samples[0].value[0].pose.tiltDeg, 0);
  assert.equal(scene.output.reducedMotion, true);
  const spatial = await pkg.executors['motion.preview.request']({ capabilityId: 'spatial.sample', ...ref,
    samples: [{ timeMs: 0 }, { timeMs: 150 }] }, ctx);
  assert.equal(spatial.output.samples[1].value[0].transform, 'none');
  await assert.rejects(pkg.executors['motion.preview.request']({ capabilityId: 'aesthetic.sample', ...ref,
    samples: [{ frame: 1 }] }, ctx), /IAMOTION_PREVIEW_SAMPLE_INVALID/);
  await assert.rejects(pkg.executors['motion.preview.request']({ capabilityId: 'spatial.compile', ...ref,
    samples: [{ timeMs: 0 }] }, ctx));
  let calls = 0;
  const revoked = createIAMotionCapabilityPackage({ ...host, currentVisual: async () => ++calls === 1 });
  await assert.rejects(revoked.executors['motion.preview.request']({ capabilityId: 'aesthetic.sample', ...ref,
    samples: [{ timeMs: 0 }] }, ctx), /IAMOTION_RESOURCE_REVOKED/);
});

test('render request validates the export spec and dispatches with the claim idempotency key', async () => {
  const dispatched = [];
  const pkg = createIAMotionCapabilityPackage({ ...baseHost, render: {
    inspect: async () => ({ capabilities: renderCapabilities, currentRevision: 1 }),
    async dispatch(context, spec) {
      dispatched.push({ idempotencyKey: context.idempotencyKey, format: spec.format });
      return { jobId: 'job-fixture-1' };
    },
  } });
  const result = await pkg.executors['motion.render.request']({ spec: exportSpec }, ctx);
  assert.equal(result.outcome, 'accepted');
  assert.equal(result.externalRef, 'job-fixture-1');
  assert.equal(result.output.status, 'requested');
  assert.deepEqual(dispatched, [{ idempotencyKey: 'claim-a', format: 'svg' }]);
  await assert.rejects(pkg.executors['motion.render.request']({ spec: { ...exportSpec, sourceRevision: 2 } }, ctx),
    /IAMOTION_RENDER_REJECTED_STALE_EXPORT_REVISION/);
  await assert.rejects(pkg.executors['motion.render.request']({ spec: { ...exportSpec, byteBudget: 2000000 } }, ctx),
    /IAMOTION_RENDER_REJECTED_EXPORT_BUDGET_EXCEEDED/);
  const narrow = createIAMotionCapabilityPackage({ ...baseHost, render: {
    inspect: async () => ({ capabilities: { ...renderCapabilities, formats: new Set(['png']) }, currentRevision: 1 }),
    async dispatch() { return { jobId: 'job-fixture-1' }; },
  } });
  await assert.rejects(narrow.executors['motion.render.request']({ spec: exportSpec }, ctx),
    /IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED/);
  assert.equal(dispatched.length, 1);
});

test('jobs read projects a strict host record and rejects mismatched or unknown status', async () => {
  const pkg = createIAMotionCapabilityPackage({ ...baseHost, jobs: { read: async (_c, id) => ({ jobId: id, status: 'queued' }) } });
  const result = await pkg.executors['motion.jobs.read']({ jobId: 'job-fixture-1' }, ctx);
  assert.deepEqual(result.output, { jobId: 'job-fixture-1', status: 'queued' });
  const mismatch = createIAMotionCapabilityPackage({ ...baseHost, jobs: { read: async () => ({ jobId: 'other', status: 'queued' }) } });
  await assert.rejects(mismatch.executors['motion.jobs.read']({ jobId: 'job-fixture-1' }, ctx), /IAMOTION_JOB_RESULT_INVALID/);
  const unknown = createIAMotionCapabilityPackage({ ...baseHost, jobs: { read: async (c, id) => ({ jobId: id, status: 'done' }) } });
  await assert.rejects(unknown.executors['motion.jobs.read']({ jobId: 'job-fixture-1' }, ctx), /IAMOTION_JOB_RESULT_INVALID/);
});

test('granted host resolves only explicit tenant and actor grants and rejects duplicates', async () => {
  const visualId = 'v_00000000-0000-4000-8000-000000000001';
  const config = {
    assets: [{ tenantId: ctx.tenantId, actorId: ctx.actorId, visualId, revision: 'r1', partIds: [], properties: ['opacity'], maxDurationMs: 1000 }],
    visuals: [{ tenantId: ctx.tenantId, actorId: ctx.actorId, resourceId: 'visual-1', revision: 'r1',
      capabilityId: 'spatial.sample', specification: spatialSpec, policy: {}, features: [], reducedMotion: true }],
  };
  const host = createGrantedMotionHost(config);
  const pkg = createIAMotionCapabilityPackage(host);
  const result = await pkg.executors['spatial.sample']({ ...ref, timeMs: 10 }, ctx);
  assert.equal(result.output[0].transform, 'none');
  await assert.rejects(pkg.executors['spatial.sample']({ ...ref, timeMs: 10 }, { ...ctx, actorId: 'other' }), /IAMOTION_RESOURCE_DENIED/);
  assert.equal((await host.resolveAsset(ctx, visualId)).revision, 'r1');
  assert.throws(() => createGrantedMotionHost({ visuals: [config.visuals[0], config.visuals[0]] }), /IAMOTION_GRANT_DUPLICATE/);
  assert.throws(() => createGrantedMotionHost('{"visuals":['), /IAMOTION_GRANT_CONFIG_INVALID/);
});

test('living skill registry matches the C8 manifest and every source symbol exists', () => {
  const manifest = buildMotionPackageManifest();
  const manifestIds = manifest.capabilities.map((c) => c.id).sort();
  const registryIds = capabilityRegistry.map((c) => c.id).sort();
  assert.deepEqual(registryIds, [...manifestIds, 'aesthetic.session'].sort());
  for (const entry of capabilityRegistry) {
    assert.ok(existsSync(entry.source), entry.source);
    assert.equal(typeof sdk[entry.symbol], 'function', entry.symbol);
  }
  const knowledge = buildMotionKnowledge(manifest.version);
  assert.equal(knowledge.capabilities.length, 19);
  for (const id of manifestIds) assert.ok(knowledge.manual.includes(id));
});
