import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalMotionHost, createLocalMotionApi } from '../../dist/index.js';

const identity = { tenantId: 'tenant-a', actorId: 'actor-a' };
const sceneSpec = { version: 1, id: 'scene', durationMs: 500,
  layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const scenePolicy = { surface: { glass: true, spatial: true, reducedMotion: false, intensity: 1 },
  particles: false, maxParticles: 0, maxVertices: 0, maxSculptureParts: 0 };
const grant = {
  tenantId: identity.tenantId, actorId: identity.actorId, resourceId: 'visual-1', revision: 'r1',
  capabilityId: 'aesthetic.sample', specification: sceneSpec, policy: scenePolicy,
  lockedText: [], features: ['surface'], reducedMotion: true,
};
const exportSpec = { schemaVersion: 1, renderer: 'iamotion-local', sourceRevision: 1, colorSpace: 'srgb',
  byteBudget: 4000000, format: 'png', width: 32, height: 24, alpha: false };

function makeApp(options = {}) {
  const { host, queue } = createLocalMotionHost({ visuals: [grant] }, options);
  let allow = true;
  const app = createLocalMotionApi({
    host,
    identify: async () => {
      if (!allow) throw Error('unauthorized');
      return identity;
    },
  });
  return { app, queue, deny: () => { allow = false; } };
}
const post = (app, capability, body, headers = {}) => app.request(`/v1/motion/${capability}`, {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': 'claim-1', ...headers },
  body: JSON.stringify(body),
});

test('local motion API serves manifest and governed operations with status mapping', async () => {
  const { app, queue, deny } = makeApp();
  const manifest = await app.request('/v1/motion/manifest');
  assert.equal(manifest.status, 200);
  const manifestBody = await manifest.json();
  assert.equal(manifestBody.capabilities.length, 18);

  const status = await post(app, 'motion.status', {});
  assert.equal(status.status, 200);
  assert.equal((await status.json()).output.localOnly, true);

  const preview = await post(app, 'motion.preview.request', {
    capabilityId: 'aesthetic.sample', resourceId: 'visual-1', revision: 'r1',
    samples: [{ timeMs: 0 }], format: 'png', width: 32, height: 32 });
  assert.equal(preview.status, 200);
  const previewBody = await preview.json();
  assert.equal(previewBody.output.samples[0].image.mime, 'image/png');

  const render = await post(app, 'motion.render.request', { spec: exportSpec });
  assert.equal(render.status, 202);
  const renderBody = await render.json();
  assert.equal(renderBody.status, 'accepted');
  const jobId = renderBody.externalRef;
  await queue.drain();
  const job = await post(app, 'motion.jobs.read', { jobId });
  assert.equal(job.status, 200);
  assert.equal((await job.json()).output.status, 'succeeded');

  assert.equal((await post(app, 'motion.unknown', {})).status, 404);
  assert.equal((await post(app, 'motion.status', {}, { 'x-idempotency-key': '' })).status, 400);
  assert.equal((await app.request('/v1/motion/motion.status', { method: 'POST', body: '{}' })).status, 400);
  assert.equal((await post(app, 'motion.status', { unexpected: 1 })).status, 400);
  assert.equal((await post(app, 'aesthetic.sample', { resourceId: 'missing', revision: 'r1', timeMs: 0 })).status, 403);
  assert.equal((await post(app, 'motion.render.request', { spec: { ...exportSpec, sourceRevision: 4 } })).status, 422);
  assert.equal((await post(app, 'motion.spec.propose', { query: 'icono', promptVersion: 1 })).status, 503);
  deny();
  assert.equal((await app.request('/v1/motion/manifest')).status, 403);
  assert.equal((await post(app, 'motion.status', {})).status, 403);
});
