import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createLocalMotionHost, createLocalMotionJobQueue, createIAMotionCapabilityPackage, createLocalMotionApi,
  compileMotionIntent, compileTemplateScene, sampleTemplateScene, renderTemplateFramePng,
} from '../../dist/index.js';

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const identity = { tenantId: 'tenant-a', actorId: 'actor-a' };
const ctx = (key = 'claim-a') => ({ ...identity, idempotencyKey: key, signal: new AbortController().signal });
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const templateGrants = [
  { ...identity, capabilityId: 'motion.templates.list', templateId: '*', revision: '1' },
  { ...identity, capabilityId: 'motion.templates.preview', templateId: 'logo-vivo', revision: '1' },
  { ...identity, capabilityId: 'motion.templates.render', templateId: 'logo-vivo', revision: '1' },
];
const sceneSpec = { version: 1, id: 'scene', durationMs: 500,
  layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const scenePolicy = { surface: { glass: true, spatial: true, reducedMotion: false, intensity: 1 },
  particles: false, maxParticles: 0, maxVertices: 0, maxSculptureParts: 0 };
const visualGrant = {
  ...identity, resourceId: 'visual-1', revision: 'r1', capabilityId: 'aesthetic.sample',
  specification: sceneSpec, policy: scenePolicy, lockedText: [], features: ['surface'], reducedMotion: true,
};
const exportSpec = { schemaVersion: 1, renderer: 'iamotion-local', sourceRevision: 1, colorSpace: 'srgb',
  byteBudget: 4000000, format: 'png', width: 64, height: 48, alpha: false };

test('template render queue produces the real composed scene, identical to the preview frame', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iamotion-tpl-'));
  const { host, queue } = createLocalMotionHost({ templates: templateGrants }, { storeDir: dir });
  const pkg = createIAMotionCapabilityPackage(host);
  const intent = { templateId: 'logo-vivo', text: 'Mi Marca', format: 'png', speed: 1 };
  const preview = await pkg.executors['motion.templates.preview']({ intent, samples: [{ timeMs: 3000 }], format: 'png', width: 128, height: 72 }, ctx('preview-1'));
  const previewBytes = Buffer.from(preview.output.samples[0].image.base64, 'base64');

  const requested = await pkg.executors['motion.templates.render']({ intent, width: 128, height: 72, atTimeMs: 3000 }, ctx('render-1'));
  assert.equal(requested.outcome, 'accepted');
  assert.match(requested.externalRef, /^job-[a-f0-9]{24}$/);
  assert.deepEqual(requested.output.effects, ['FX-183']);
  const queued = await pkg.executors['motion.jobs.read']({ jobId: requested.externalRef }, ctx('read-1'));
  assert.equal(queued.output.status, 'queued');
  await queue.drain();
  const done = await pkg.executors['motion.jobs.read']({ jobId: requested.externalRef }, ctx('read-2'));
  assert.equal(done.output.status, 'succeeded');
  assert.equal(done.output.progress, 1);
  assert.deepEqual(done.output.artifacts, [{ format: 'png', bytes: previewBytes.length }]);
  const artifact = readFileSync(join(dir, 'artifacts', `${requested.externalRef}.png`));
  assert.deepEqual(artifact.subarray(0, 8), PNG_MAGIC);
  assert.deepEqual(artifact, previewBytes, 'PNG render must equal the preview frame of the same composed scene');
  assert.equal(done.output.artifacts[0].bytes, artifact.length);
  assert.equal(sha(artifact), preview.output.samples[0].image.sha256);
});

test('template SVG render is sanitized, sized and records jobs durably and idempotently', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iamotion-tpl-'));
  const { host, queue } = createLocalMotionHost({ templates: templateGrants }, { storeDir: dir });
  const pkg = createIAMotionCapabilityPackage(host);
  const svgIntent = { templateId: 'logo-vivo', text: 'Mi Marca', format: 'svg' };
  const requested = await pkg.executors['motion.templates.render']({ intent: svgIntent, width: 320, height: 180 }, ctx('svg-1'));
  assert.equal(requested.outcome, 'accepted');
  assert.deepEqual(requested.output.effects, []);
  assert.equal(requested.output.effectsSkipped, true);
  await queue.drain();
  const done = await pkg.executors['motion.jobs.read']({ jobId: requested.externalRef }, ctx('read-svg'));
  assert.equal(done.output.status, 'succeeded');
  assert.deepEqual(done.output.artifacts, [{ format: 'svg', bytes: done.output.artifacts[0].bytes }]);
  const svgText = readFileSync(join(dir, 'artifacts', `${requested.externalRef}.svg`), 'utf8');
  assert.match(svgText, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="320" height="180"/);
  assert.ok(!/<script|<foreignObject|href="http/i.test(svgText));
  assert.ok(svgText.includes('iamotion-template logo-vivo'));
  assert.ok(svgText.includes('Mi Marca'));

  // Idempotency key replay returns the same job; a different payload conflicts; a new key creates a new job.
  const replay = await pkg.executors['motion.templates.render']({ intent: svgIntent, width: 320, height: 180 }, ctx('svg-1'));
  assert.equal(replay.externalRef, requested.externalRef);
  await assert.rejects(pkg.executors['motion.templates.render']({ intent: { ...svgIntent, text: 'Otra' }, width: 320, height: 180 }, ctx('svg-1')),
    /IAMOTION_RENDER_IDEMPOTENCY_CONFLICT/);
  const other = await pkg.executors['motion.templates.render']({ intent: svgIntent, width: 320, height: 180 }, ctx('svg-2'));
  assert.notEqual(other.externalRef, requested.externalRef);
  // Durability: a fresh queue over the same directory reloads the finished record.
  const reloaded = createLocalMotionJobQueue({ storeDir: dir });
  const record = await reloaded.read(ctx('x'), requested.externalRef);
  assert.equal(record.status, 'succeeded');
  assert.equal(record.artifacts[0].format, 'svg');
  assert.equal(await reloaded.read({ ...ctx('x'), actorId: 'other' }, requested.externalRef), undefined);
  // A queued template job can be cancelled before draining and leaves no artifact.
  const pending = await pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Corta', format: 'png' }, width: 64, height: 36, atTimeMs: 2000 }, ctx('cancel-1'));
  const cancelled = await queue.cancel(ctx('cancel-1'), pending.externalRef);
  assert.equal(cancelled.status, 'cancelled');
  await queue.drain();
  const after = await pkg.executors['motion.jobs.read']({ jobId: pending.externalRef }, ctx('read-cancel'));
  assert.equal(after.output.status, 'cancelled');
  assert.equal(after.output.artifacts, undefined);
  assert.equal(existsSync(join(dir, 'artifacts', `${pending.externalRef}.png`)), false);
});

test('video formats stay prepared with a clear error and no job is created', async () => {
  const { host, queue } = createLocalMotionHost({ templates: templateGrants });
  const pkg = createIAMotionCapabilityPackage(host);
  for (const format of ['mp4', 'webm', 'webp']) {
    await assert.rejects(pkg.executors['motion.templates.render']({ intent: { templateId: 'logo-vivo', text: 'Marca', format } }, ctx(`video-${format}`)),
      (error) => error instanceof Error && /^IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED: format (mp4|webm|webp) todavía no está disponible; formatos activos: png, svg$/u.test(error.message));
  }
  await queue.drain();
  const list = await createLocalMotionJobQueue().read(ctx(), 'job-000000000000000000000000');
  assert.equal(list, undefined);
  // Preview still works for a future video intent so users can see the motion before video exists.
  const preview = await pkg.executors['motion.templates.preview']({
    intent: { templateId: 'logo-vivo', text: 'Marca', format: 'mp4' }, samples: [{ timeMs: 0 }, { timeMs: 1200 }], format: 'json',
  }, ctx('future-preview'));
  assert.equal(preview.outcome, 'confirmed');
  assert.equal(preview.output.samples.length, 2);
  assert.ok(preview.output.samples[1].elements.length > 1);
});

test('legacy preview and render accept optional raster effects without changing default output', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'iamotion-fx-'));
  const { host, queue } = createLocalMotionHost({ visuals: [visualGrant], templates: templateGrants }, { storeDir: dir });
  const pkg = createIAMotionCapabilityPackage(host);
  const base = { capabilityId: 'aesthetic.sample', resourceId: 'visual-1', revision: 'r1', samples: [{ timeMs: 200 }], format: 'png', width: 32, height: 32 };
  const plain = await pkg.executors['motion.preview.request'](base, ctx('fx-plain'));
  const withEffects = await pkg.executors['motion.preview.request']({ ...base, effects: [{ id: 'FX-183', intensity: 0.8, seed: 4, size: 1 }] }, ctx('fx-fx'));
  assert.equal(plain.output.effects, undefined);
  assert.deepEqual(withEffects.output.effects, ['FX-183']);
  assert.notEqual(plain.output.samples[0].image.sha256, withEffects.output.samples[0].image.sha256);
  assert.deepEqual(withEffects, await pkg.executors['motion.preview.request']({ ...base, effects: [{ id: 'FX-183', intensity: 0.8, seed: 4, size: 1 }] }, ctx('fx-fx')));
  await assert.rejects(pkg.executors['motion.preview.request']({ ...base, format: 'json', effects: [{ id: 'FX-183' }] }, ctx('fx-json')),
    /IAMOTION_PREVIEW_EFFECTS_REQUIRE_PNG/);
  await assert.rejects(pkg.executors['motion.preview.request']({ ...base, effects: [{ id: 'FX-999' }] }, ctx('fx-bad')),
    /IAMOTION_PREVIEW_EFFECTS_INVALID/);

  const spec = { ...exportSpec, width: 64, height: 48, alpha: false };
  const plainJob = await pkg.executors['motion.render.request']({ spec }, ctx('render-plain'));
  const fxJob = await pkg.executors['motion.render.request']({ spec, effects: [{ id: 'FX-182', distance: 6, intensity: 0.9 }] }, ctx('render-fx'));
  assert.equal(plainJob.outcome, 'accepted');
  assert.equal(fxJob.outcome, 'accepted');
  assert.notEqual(plainJob.externalRef, fxJob.externalRef);
  await queue.drain();
  const plainDone = await pkg.executors['motion.jobs.read']({ jobId: plainJob.externalRef }, ctx('read-plain'));
  const fxDone = await pkg.executors['motion.jobs.read']({ jobId: fxJob.externalRef }, ctx('read-fx'));
  assert.equal(plainDone.output.status, 'succeeded');
  assert.equal(fxDone.output.status, 'succeeded');
  const plainBytes = readFileSync(join(dir, 'artifacts', `${plainJob.externalRef}.png`));
  const fxBytes = readFileSync(join(dir, 'artifacts', `${fxJob.externalRef}.png`));
  assert.notEqual(sha(plainBytes), sha(fxBytes));
  await assert.rejects(pkg.executors['motion.render.request']({ spec: { ...spec, format: 'svg', fallback: 'png' }, effects: [{ id: 'FX-182' }] }, ctx('render-svg-fx')),
    /IAMOTION_RENDER_REJECTED_EFFECTS_REQUIRE_PNG/);
  // Same key with different effects conflicts on idempotency.
  await assert.rejects(pkg.executors['motion.render.request']({ spec, effects: [{ id: 'FX-195', threshold: 0.4, intensity: 0.5 }] }, ctx('render-fx')),
    /IAMOTION_RENDER_IDEMPOTENCY_CONFLICT/);
});

test('local motion API exposes template operations with clear HTTP errors and receipts', async () => {
  const { host, queue } = createLocalMotionHost({ templates: templateGrants });
  const app = createLocalMotionApi({ host, identify: async () => identity });
  const post = (capability, body, key = 'api-1') => app.request(`/v1/motion/${capability}`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': key }, body: JSON.stringify(body),
  });
  const manifest = await (await app.request('/v1/motion/manifest')).json();
  assert.equal(manifest.capabilities.length, 21);
  for (const id of ['motion.templates.list', 'motion.templates.preview', 'motion.templates.render']) {
    assert.ok(manifest.capabilities.some((capability) => capability.id === id), id);
  }
  const list = await post('motion.templates.list', {}, 'api-list');
  assert.equal(list.status, 200);
  const listBody = await list.json();
  assert.ok(listBody.output.templates.length >= 15);
  assert.equal(listBody.output.receipt.capabilityId, 'motion.templates.list');

  const preview = await post('motion.templates.preview', {
    intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png' }, samples: [{ timeMs: 0 }, { timeMs: 3000 }], format: 'png', width: 64, height: 36,
  }, 'api-preview');
  assert.equal(preview.status, 200);
  const previewBody = await preview.json();
  assert.equal(previewBody.output.samples.length, 2);
  assert.equal(previewBody.output.samples[0].image.mime, 'image/png');

  const invalid = await post('motion.templates.preview', {
    intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png', speed: 99 }, samples: [{ timeMs: 0 }],
  }, 'api-invalid');
  assert.equal(invalid.status, 422);
  const invalidBody = await invalid.json();
  assert.equal(invalidBody.code, 'IAMOTION_INTENT_SPEED_OUT_OF_RANGE');
  assert.match(invalidBody.detail, /speed/u);

  const unknownTemplate = await post('motion.templates.preview', {
    intent: { templateId: 'fantasma', format: 'png' }, samples: [{ timeMs: 0 }],
  }, 'api-unknown');
  assert.equal(unknownTemplate.status, 404);
  assert.equal((await unknownTemplate.json()).status, 'unknown_template');

  const denied = await post('motion.templates.preview', {
    intent: { templateId: 'intro-reel', text: 'Hola', format: 'png' }, samples: [{ timeMs: 0 }],
  }, 'api-denied');
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).code, 'IAMOTION_TEMPLATE_DENIED');

  const video = await post('motion.templates.render', {
    intent: { templateId: 'logo-vivo', text: 'Marca', format: 'mp4' },
  }, 'api-video');
  assert.equal(video.status, 422);
  const videoBody = await video.json();
  assert.equal(videoBody.code, 'IAMOTION_RENDER_REJECTED_EXPORT_FORMAT_UNSUPPORTED');
  assert.match(videoBody.detail, /mp4/u);

  const render = await post('motion.templates.render', {
    intent: { templateId: 'logo-vivo', text: 'Marca', format: 'png' }, width: 64, height: 36, atTimeMs: 3000,
  }, 'api-render');
  assert.equal(render.status, 202);
  const renderBody = await render.json();
  assert.equal(renderBody.status, 'accepted');
  const jobId = renderBody.externalRef;
  await queue.drain();
  const job = await post('motion.jobs.read', { jobId }, 'api-job');
  assert.equal(job.status, 200);
  const jobBody = await job.json();
  assert.equal(jobBody.output.status, 'succeeded');
  assert.equal(jobBody.output.artifacts[0].format, 'png');
  assert.deepEqual(jobBody.output.artifacts[0].bytes, previewBody.output.samples[1].image.bytes);
});
