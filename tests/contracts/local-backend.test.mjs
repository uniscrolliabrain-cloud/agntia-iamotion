import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createIAMotionCapabilityPackage, createLocalMotionHost, createLocalMotionJobQueue, createGrantedMotionHost,
  createLocalMotionProposalPort, ScopedLexicalIndex, encodePng, rasterizePreviewValue,
} from '../../dist/index.js';

const ctx = { tenantId: 'tenant-a', actorId: 'actor-a', idempotencyKey: 'claim-a', signal: new AbortController().signal };
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const spatialSpec = { nodes: [{ id: 'card', group: 'g', order: 0, depth: 2,
  from: { x: 0, y: 0, width: 100, height: 100 }, to: { x: 20, y: 10, width: 100, height: 100 },
  relation: 1, visibility: 'retain' }], durationMs: 300, staggerMs: 0, intensity: 1, reducedMotion: false };
const sceneSpec = { version: 1, id: 'scene', durationMs: 500,
  layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const scenePolicy = { surface: { glass: true, spatial: true, reducedMotion: false, intensity: 1 },
  particles: false, maxParticles: 0, maxVertices: 0, maxSculptureParts: 0 };
const grant = {
  tenantId: ctx.tenantId, actorId: ctx.actorId, resourceId: 'visual-1', revision: 'r1',
  capabilityId: 'aesthetic.sample', specification: sceneSpec, policy: scenePolicy,
  lockedText: [], features: ['surface'], reducedMotion: true,
};
const exportSpec = { schemaVersion: 1, renderer: 'iamotion-local', sourceRevision: 1, colorSpace: 'srgb',
  byteBudget: 4000000, format: 'png', width: 64, height: 48, alpha: false };

test('PNG encoder emits valid signatures, is deterministic and rasterizer ignores unknown fields', () => {
  const rgba = new Uint8ClampedArray(16 * 16 * 4).fill(200);
  const first = encodePng(16, 16, rgba);
  const second = encodePng(16, 16, rgba);
  assert.deepEqual(Buffer.from(first.subarray(0, 8)), PNG_MAGIC);
  assert.deepEqual(first, second);
  assert.throws(() => encodePng(0, 16, rgba), /IAMOTION_PNG_DIMENSIONS_INVALID/);
  assert.throws(() => encodePng(16, 16, new Uint8ClampedArray(3)), /IAMOTION_PNG_BUFFER_INVALID/);
  const a = rasterizePreviewValue('aesthetic.sample', [{ id: 'card', kind: 'surface', localMs: 0, pose: { opacity: 1, tiltDeg: 0, elevationPx: 0 } }], 32, 32);
  const b = rasterizePreviewValue('aesthetic.sample', [{ id: 'card', kind: 'surface', localMs: 0, pose: { opacity: 1, tiltDeg: 0, elevationPx: 0 } }], 32, 32);
  const c = rasterizePreviewValue('aesthetic.sample', [{ id: 'card', kind: 'surface', localMs: 0, pose: { opacity: 0.4, tiltDeg: 4, elevationPx: 8 } }], 32, 32);
  assert.deepEqual(a.rgba, b.rgba);
  assert.notDeepEqual(a.rgba, c.rgba);
});

test('local queue dispatches, persists, drains and reads render jobs through the C8 package', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iamotion-jobs-'));
  const { host, queue } = createLocalMotionHost({ visuals: [grant] }, { storeDir: dir });
  const pkg = createIAMotionCapabilityPackage(host);
  const requested = await pkg.executors['motion.render.request']({ spec: exportSpec }, ctx);
  assert.equal(requested.outcome, 'accepted');
  assert.match(requested.externalRef, /^job-[a-f0-9]{24}$/);
  const queued = await pkg.executors['motion.jobs.read']({ jobId: requested.externalRef }, ctx);
  assert.equal(queued.output.status, 'queued');
  await queue.drain();
  const done = await pkg.executors['motion.jobs.read']({ jobId: requested.externalRef }, ctx);
  assert.equal(done.output.status, 'succeeded');
  assert.equal(done.output.progress, 1);
  assert.equal(done.output.artifacts.length, 1);
  assert.equal(done.output.artifacts[0].format, 'png');
  const artifactPath = join(dir, 'artifacts', `${requested.externalRef}.png`);
  assert.ok(existsSync(artifactPath));
  const bytes = readFileSync(artifactPath);
  assert.equal(bytes.length, done.output.artifacts[0].bytes);
  assert.deepEqual(bytes.subarray(0, 8), PNG_MAGIC);
  assert.deepEqual(Object.keys(done.output).sort(), ['artifacts', 'jobId', 'progress', 'status']);
  // Same claim key and spec replay the same job; a different spec conflicts.
  const replay = await pkg.executors['motion.render.request']({ spec: exportSpec }, ctx);
  assert.equal(replay.externalRef, requested.externalRef);
  await assert.rejects(pkg.executors['motion.render.request']({ spec: { ...exportSpec, width: 32 } }, ctx),
    /IAMOTION_RENDER_IDEMPOTENCY_CONFLICT/);
  // Another actor cannot read the job.
  await assert.rejects(pkg.executors['motion.jobs.read']({ jobId: requested.externalRef }, { ...ctx, actorId: 'other' }),
    /IAMOTION_JOB_RESULT_INVALID/);
  // A fresh queue over the same directory reloads durable state.
  const reloaded = createLocalMotionJobQueue({ storeDir: dir });
  const record = await reloaded.read(ctx, requested.externalRef);
  assert.equal(record.status, 'succeeded');
  assert.equal(record.artifacts[0].bytes, bytes.length);
  assert.deepEqual((await reloaded.read({ ...ctx, tenantId: 'other' }, requested.externalRef)), undefined);
});

test('local queue renders sanitized SVG, cancels queued work and fails closed on budgets and formats', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iamotion-jobs-'));
  const queue = createLocalMotionJobQueue({ storeDir: dir });
  const svgSpec = { ...exportSpec, format: 'svg', fallback: 'png', alpha: false };
  const svgJob = await queue.dispatch({ ...ctx, idempotencyKey: 'svg-1' }, svgSpec);
  await queue.drain();
  const svg = await queue.read(ctx, svgJob.jobId);
  assert.equal(svg.status, 'succeeded');
  const text = readFileSync(join(dir, 'artifacts', `${svgJob.jobId}.svg`), 'utf8');
  assert.match(text, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.ok(!/<script|<foreignObject|href="http/i.test(text));
  assert.equal(readFileSync(join(dir, 'artifacts', `${svgJob.jobId}.svg`)).length, svg.artifacts[0].bytes);

  const cancelledJob = await queue.dispatch({ ...ctx, idempotencyKey: 'cancel-1' }, exportSpec);
  const cancelled = await queue.cancel(ctx, cancelledJob.jobId);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(await queue.cancel({ ...ctx, actorId: 'other' }, cancelledJob.jobId), undefined);
  await queue.drain();
  assert.equal((await queue.read(ctx, cancelledJob.jobId)).status, 'cancelled');
  assert.equal((await queue.read(ctx, cancelledJob.jobId)).artifacts, undefined);

  const budgetJob = await queue.dispatch({ ...ctx, idempotencyKey: 'budget-1' }, { ...exportSpec, byteBudget: 1 });
  await queue.drain();
  const failed = await queue.read(ctx, budgetJob.jobId);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.error, 'EXPORT_BYTE_BUDGET_EXCEEDED');
  assert.equal(failed.artifacts, undefined);

  const pkg = createIAMotionCapabilityPackage({ resolveAsset: async () => undefined, current: async () => true,
    resolveVisual: async () => undefined, currentVisual: async () => true, render: queue, jobs: queue });
  const webmSpec = { ...exportSpec, format: 'webm', fallback: 'png', fps: 25, durationMs: 1000, alpha: false };
  await assert.rejects(pkg.executors['motion.render.request']({ spec: webmSpec }, { ...ctx, idempotencyKey: 'webm-1' }),
    /IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED/);
  await assert.rejects(pkg.executors['motion.render.request']({ spec: { ...exportSpec, sourceRevision: 9 } }, { ...ctx, idempotencyKey: 'stale-1' }),
    /IAMOTION_RENDER_REJECTED_STALE_EXPORT_REVISION/);
  const limited = createLocalMotionJobQueue({ maxJobs: 1 });
  await limited.dispatch(ctx, exportSpec);
  await assert.rejects(limited.dispatch({ ...ctx, idempotencyKey: 'claim-b' }, exportSpec), /IAMOTION_JOB_QUEUE_FULL/);
});

test('preview returns deterministic PNG images for sampled motion and enforces image budgets', async () => {
  const host = createGrantedMotionHost({ visuals: [grant] });
  const pkg = createIAMotionCapabilityPackage(host);
  const input = { capabilityId: 'aesthetic.sample', resourceId: 'visual-1', revision: 'r1',
    samples: [{ timeMs: 0 }, { timeMs: 200 }], format: 'png', width: 32, height: 32 };
  const first = await pkg.executors['motion.preview.request'](input, ctx);
  const second = await pkg.executors['motion.preview.request'](input, ctx);
  assert.equal(first.output.format, 'png');
  assert.deepEqual(first, second);
  assert.equal(first.output.samples.length, 2);
  for (const sample of first.output.samples) {
    assert.equal(sample.image.mime, 'image/png');
    assert.equal(sample.image.width, 32);
    assert.equal(sample.image.height, 32);
    const bytes = Buffer.from(sample.image.base64, 'base64');
    assert.equal(bytes.length, sample.image.bytes);
    assert.deepEqual(bytes.subarray(0, 8), PNG_MAGIC);
    assert.match(sample.image.sha256, /^[a-f0-9]{64}$/);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sample.image.sha256);
  }
  assert.notEqual(first.output.samples[0].image.sha256, first.output.samples[1].image.sha256);
  const asJson = await pkg.executors['motion.preview.request']({ ...input, format: 'json' }, ctx);
  assert.equal(asJson.output.format, 'json');
  assert.equal(asJson.output.samples[0].image, undefined);
  await assert.rejects(pkg.executors['motion.preview.request']({ ...input,
    samples: [{ timeMs: 0 }, { timeMs: 10 }, { timeMs: 20 }, { timeMs: 30 }, { timeMs: 40 }] }, ctx),
    /IAMOTION_PREVIEW_IMAGE_BUDGET/);
  await assert.rejects(pkg.executors['motion.preview.request']({ ...input, width: 512, height: 512 }, ctx),
    /IAMOTION_PREVIEW_IMAGE_BUDGET/);
  await assert.rejects(pkg.executors['motion.preview.request']({ ...input, width: 8 }, ctx));
  const spatialHost = createGrantedMotionHost({ visuals: [{ ...grant, capabilityId: 'spatial.sample', specification: spatialSpec, policy: {}, features: [] }] });
  const spatial = await createIAMotionCapabilityPackage(spatialHost).executors['motion.preview.request'](
    { capabilityId: 'spatial.sample', resourceId: 'visual-1', revision: 'r1', samples: [{ timeMs: 100 }], format: 'png', width: 32, height: 32 }, ctx);
  assert.match(spatial.output.samples[0].image.sha256, /^[a-f0-9]{64}$/);
});


test('deterministic local proposal port drafts a MotionSpec from scoped references', async () => {
  const card = { id: 'rag:fixture', scope: 'fixture', visualId: 'fixture', locale: 'es', basis: 'source-spec',
    title: 'Fixture', text: 'fixture motion', conflicting: false, evidenceIds: ['fixture:spec'] };
  const approved = 'a'.repeat(64);
  const access = { scope: 'fixture', authorizedScopes: new Set(['fixture']), locale: 'es',
    approvedAssetsByVisualId: new Map([['fixture', [approved]]]), characterBudget: 300 };
  const visual = { ...grant, capabilityId: 'aesthetic.sample' };
  const { host } = createLocalMotionHost({ visuals: [visual] }, {
    proposal: { index: new ScopedLexicalIndex([card]), access },
  });
  const pkg = createIAMotionCapabilityPackage(host);
  const result = await pkg.executors['motion.spec.propose']({ query: 'fixture icono flotante suave en 3 segundos', promptVersion: 1 }, ctx);
  assert.equal(result.output.status, 'proposal_only');
  assert.equal(result.output.draft.spec.behavior, 'float');
  assert.equal(result.output.draft.spec.output, 'svg');
  assert.equal(result.output.draft.spec.durationMs, 3000);
  assert.deepEqual(result.output.draft.spec.assetIds, [approved]);
  assert.deepEqual(result.output.draft.referenceIds, [card.id]);
  const again = await pkg.executors['motion.spec.propose']({ query: 'fixture icono flotante suave en 3 segundos', promptVersion: 1 }, ctx);
  assert.deepEqual(result.output, again.output);
  const webm = await pkg.executors['motion.spec.propose']({ query: 'fixture cascada de tarjetas en webm 1200ms', promptVersion: 1 }, ctx);
  assert.equal(webm.output.draft.spec.behavior, 'cascade');
  assert.equal(webm.output.draft.spec.output, 'webm');
  assert.equal(webm.output.draft.spec.durationMs, 1200);
  const deniedHost = createLocalMotionHost({ visuals: [visual] }, {
    proposal: { index: new ScopedLexicalIndex([card]), access: { ...access, authorizedScopes: new Set() } },
  });
  await assert.rejects(createIAMotionCapabilityPackage(deniedHost.host).executors['motion.spec.propose'](
    { query: 'fixture flotante', promptVersion: 1 }, ctx), /IAMOTION_PROPOSAL_SCOPE_DENIED/);
  assert.equal(typeof createLocalMotionProposalPort({ index: new ScopedLexicalIndex([card]), access }).resolve, 'function');
});
