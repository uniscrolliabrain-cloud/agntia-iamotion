import test from 'node:test';
import assert from 'node:assert/strict';
import { createIAMotionCapabilityPackage, buildMotionPackageManifest } from '../dist/index.js';

// Ola 2: the six operations completing the 19. Synthetic hosts only: the
// session store and jobs queue below are the parent side of the ports, in
// the test, exactly where persistence/lifecycle belong.
const ctx = { tenantId: 'tenant-a', actorId: 'actor-a', idempotencyKey: 'claim-a', signal: new AbortController().signal };
const assetId = 'v_00000000-0000-4000-8000-000000000001';
const asset = { tenantId: ctx.tenantId, actorId: ctx.actorId, visualId: assetId, revision: 'r1', partIds: [], properties: ['opacity'], maxDurationMs: 1000 };
const ref = { resourceId: 'visual-1', revision: 'r1' };
const scenePolicy = { surface: { glass: true, spatial: true, reducedMotion: false, intensity: 1 }, particles: false, maxParticles: 0, maxVertices: 0, maxSculptureParts: 0 };
const scene = { version: 1, id: 'scene', durationMs: 500, layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const camera = { position: [0, 0, 5], target: [0, 0, 0], fov: 40 };
const ambient = { base: [1, 1, 1], lights: [], periodMs: 10000, intensity: 1, reducedMotion: false, active: true };
const longFilm = { version: 1, id: 'film', fps: 60, shots: Array.from({ length: 16 }, (_, i) => ({ id: 's' + i, overlapMs: 0, ambient, cameraFrom: camera, cameraTo: camera, scene: { ...scene, id: 's' + i, durationMs: 60000, layers: [{ id: 'card', kind: 'surface', stage: 1, startMs: 0, durationMs: 60000 }] } })) };

function baseHost(overrides = {}) {
 return {
  resolveAsset: async () => asset, current: async () => true,
  resolveVisual: async (c, id, r) => ({ tenantId: c.tenantId, actorId: c.actorId, ...r, capabilityId: id, specification: id.startsWith('cinematic') ? longFilm : scene, policy: scenePolicy, lockedText: new Map(), features: new Set(['surface', 'ambient', 'camera']), reducedMotion: true }),
  currentVisual: async () => true,
  ...overrides,
 };
}
function sessionStore() {
 const map = new Map(); const calls = { put: 0, get: 0, current: 0 };
 return { map, calls,
  put: async (c, state, expected) => { calls.put++;
   const prev = map.get(state.sessionId);
   if (expected === null) { if (!prev) map.set(state.sessionId, structuredClone(state)); return structuredClone(map.get(state.sessionId)); }
   if (!prev || prev.stateRevision !== expected) return undefined;
   map.set(state.sessionId, structuredClone(state)); return structuredClone(state); },
  get: async (c, id) => { calls.get++; const s = map.get(id); return s && structuredClone(s); },
  current: async () => { calls.current++; return true; } };
}
function jobsPort(overrides = {}) {
 const submitted = []; const records = new Map();
 return { submitted, records,
  submit: async (c, request) => { submitted.push(request);
   const receipt = { schemaVersion: 1, jobId: 'job-' + submitted.length, tenantId: request.tenantId, actorId: request.actorId, kind: request.kind, status: 'queued', capabilityId: request.capabilityId, resourceId: request.resourceId, revision: request.revision, specDigest: request.specDigest, candidateId: request.candidateId, idempotencyKey: request.idempotencyKey };
   records.set(receipt.jobId, { ...receipt, status: 'succeeded', artifactRefs: [{ artifactId: 'art-1', kind: request.parameters.format }] });
   return receipt; },
  read: async (c, jobId) => records.get(jobId),
  current: async () => true, ...overrides };
}
function assertEvidence(evidence, seed = null) {
 assert.equal(evidence.schemaVersion, 1);
 assert.equal(evidence.seed, seed);
 assert.match(evidence.candidateId, /^cand_[0-9a-f]{16}$/);
 assert.ok(evidence.metrics.outputBytes > 0);
}

test('manifest completes the 45 with honest effects and approval', () => {
 const m = buildMotionPackageManifest();
 assert.equal(m.capabilities.length, 45);
 const byId = Object.fromEntries(m.capabilities.map(c => [c.id, c]));
 for (const id of ['aesthetic.session', 'motion.status', 'motion.spec.propose', 'motion.preview.request', 'motion.render.request', 'motion.jobs.read']) assert.ok(byId[id], id);
 assert.equal(byId['motion.render.request'].requiresApproval, true);
 assert.deepEqual(byId['motion.render.request'].sideEffects, [{ kind: 'write', target: 'host-job-queue', reversible: false }]);
 assert.deepEqual(byId['aesthetic.session'].sideEffects, [{ kind: 'write', target: 'host-session-store', reversible: true }]);
 assert.deepEqual(byId['motion.status'].sideEffects, []);
 assert.deepEqual(byId['motion.spec.propose'].sideEffects, []);
 assert.equal(byId['motion.status'].inputs.seed, undefined);
 assert.equal(byId['motion.jobs.read'].inputs.seed, undefined);
 assert.equal(byId['aesthetic.session'].inputs.seed.required, false);
 const p = createIAMotionCapabilityPackage(baseHost());
 assert.deepEqual(Object.keys(p.executors).sort(), m.capabilities.map(c => c.id).sort());
});

test('aesthetic.session: create/read/close lifecycle, idempotent replay', async () => {
 const sessions = sessionStore();
 const p = createIAMotionCapabilityPackage(baseHost({ sessions }));
 const created = await p.executors['aesthetic.session']({ action: 'create', kind: 'scene', ...ref, seed: 's1' }, ctx);
 assert.equal(created.outcome, 'confirmed');
 const state = created.output.result;
 assert.match(state.sessionId, /^ses_[0-9a-f]{16}$/);
 assert.equal(state.status, 'open'); assert.equal(state.stateRevision, 1);
 assert.equal(state.capabilityId, 'aesthetic.scene');
 assert.match(state.specDigest, /^fnv1a64:/);
 assert.equal(state.specification, undefined); // pure referenced state
 assertEvidence(created.output.evidence, 's1');
 const replay = await p.executors['aesthetic.session']({ action: 'create', kind: 'scene', ...ref, seed: 's1' }, ctx);
 assert.equal(replay.output.result.sessionId, state.sessionId);
 assert.equal(sessions.map.size, 1);
 const read = await p.executors['aesthetic.session']({ action: 'read', sessionId: state.sessionId }, ctx);
 assert.equal(read.output.result.status, 'open');
 await assert.rejects(p.executors['aesthetic.session']({ action: 'close', sessionId: state.sessionId, expectedStateRevision: 9 }, ctx), /IAMOTION_SESSION_STALE/);
 const closed = await p.executors['aesthetic.session']({ action: 'close', sessionId: state.sessionId, expectedStateRevision: 1 }, ctx);
 assert.equal(closed.output.result.status, 'closed');
 assert.equal(closed.output.result.stateRevision, 2);
 const closedAgain = await p.executors['aesthetic.session']({ action: 'close', sessionId: state.sessionId }, ctx);
 assert.equal(closedAgain.output.result.stateRevision, 2);
 const readClosed = await p.executors['aesthetic.session']({ action: 'read', sessionId: state.sessionId }, ctx);
 assert.equal(readClosed.output.result.status, 'closed');
 const film = await p.executors['aesthetic.session']({ action: 'create', kind: 'film', ...ref }, { ...ctx, idempotencyKey: 'claim-film' });
 assert.equal(film.output.result.kind, 'film');
 assert.equal(film.output.result.capabilityId, 'cinematic.sequence');
});

test('aesthetic.session: no store port denies, wrong identity denies', async () => {
 const p = createIAMotionCapabilityPackage(baseHost());
 await assert.rejects(p.executors['aesthetic.session']({ action: 'create', kind: 'scene', ...ref }, ctx), /IAMOTION_SESSION_PORT_UNAVAILABLE/);
 await assert.rejects(p.executors['aesthetic.session']({ action: 'read', sessionId: 'ses_' + '0'.repeat(16) }, ctx), /IAMOTION_SESSION_PORT_UNAVAILABLE/);
 const sessions = sessionStore();
 const badResource = createIAMotionCapabilityPackage(baseHost({ sessions,
  resolveVisual: async (c, id, r) => ({ ...(await baseHost().resolveVisual(c, id, r)), tenantId: 'other' }) }));
 await assert.rejects(badResource.executors['aesthetic.session']({ action: 'create', kind: 'scene', ...ref }, ctx), /IAMOTION_RESOURCE_DENIED/);
 assert.equal(sessions.map.size, 0);
 const q = createIAMotionCapabilityPackage(baseHost({ sessions }));
 const created = await q.executors['aesthetic.session']({ action: 'create', kind: 'scene', ...ref }, ctx);
 const id = created.output.result.sessionId;
 await assert.rejects(q.executors['aesthetic.session']({ action: 'read', sessionId: id }, { ...ctx, actorId: 'actor-b' }), /IAMOTION_SESSION_DENIED/);
 await assert.rejects(q.executors['aesthetic.session']({ action: 'read', sessionId: 'ses_' + 'f'.repeat(16) }, ctx), /IAMOTION_SESSION_DENIED/);
 // Revoked resource: open session unreadable, but close still works.
 let current = true;
 const r = createIAMotionCapabilityPackage(baseHost({ sessions, currentVisual: async () => current }));
 current = false;
 await assert.rejects(r.executors['aesthetic.session']({ action: 'read', sessionId: id }, ctx), /IAMOTION_RESOURCE_DENIED/);
 const closed = await r.executors['aesthetic.session']({ action: 'close', sessionId: id }, ctx);
 assert.equal(closed.output.result.status, 'closed');
});

test('motion.status: reports 45 operations and ports, grants nothing', async () => {
 const p = createIAMotionCapabilityPackage(baseHost());
 const r = await p.executors['motion.status']({}, ctx);
 const withPorts = await createIAMotionCapabilityPackage(baseHost({ sessions: sessionStore(), jobs: jobsPort() })).executors['motion.status']({}, ctx);
 assert.equal(withPorts.output.result.hostPorts.sessions, true);
 assert.equal(withPorts.output.result.hostPorts.jobs, true);
 assert.equal(r.outcome, 'confirmed');
 assert.equal(r.output.result.version, '0.0.1-alpha.4');
 assert.equal(r.output.result.counts.operations, 45);
 assert.equal(r.output.result.counts.implemented, 45);
 assert.equal(r.output.result.hostPorts.visual, true);
 assert.equal(r.output.result.hostPorts.sessions, false);
 assert.equal(r.output.result.hostPorts.jobs, false);
 const render = r.output.result.operations.find(o => o.id === 'motion.render.request');
 assert.equal(render.hostPort, 'jobs+visual'); assert.equal(render.requiresApproval, true);
 assert.equal(r.output.evidence.specDigest, null);
 assertEvidence(r.output.evidence);
 await assert.rejects(p.executors['motion.status']({ tenantId: 'x' }, ctx));
 await assert.rejects(p.executors['motion.status']({}, { ...ctx, tenantId: '' }), /IAMOTION_PRINCIPAL_REQUIRED/);
});

test('motion.spec.propose: valid and invalid proposals, digest, no effect', async () => {
 const sessions = sessionStore(); const jobs = jobsPort();
 const p = createIAMotionCapabilityPackage(baseHost({ sessions, jobs }));
 const ok = await p.executors['motion.spec.propose']({ capabilityId: 'aesthetic.scene', ...ref, specification: scene, seed: 'p1' }, ctx);
 assert.equal(ok.output.result.valid, true);
 assert.equal(ok.output.result.effect, 'none');
 assert.deepEqual(ok.output.result.violations, []);
 assert.match(ok.output.result.specDigest, /^fnv1a64:/);
 assert.equal(ok.output.result.specification.id, 'scene');
 assertEvidence(ok.output.evidence, 'p1');
 const bad = await p.executors['motion.spec.propose']({ capabilityId: 'aesthetic.scene', ...ref, specification: { version: 1, id: 'x' } }, ctx);
 assert.equal(bad.outcome, 'confirmed'); // evaluated, not applied
 assert.equal(bad.output.result.valid, false);
 assert.equal(bad.output.result.specification, null);
 assert.ok(bad.output.result.violations.length > 0);
 assert.ok(bad.output.result.violations[0].path.startsWith('specification'));
 assert.equal(bad.output.evidence.violations.length, bad.output.result.violations.length);
 assert.notEqual(bad.output.result.specDigest, ok.output.result.specDigest);
 const again = await p.executors['motion.spec.propose']({ capabilityId: 'aesthetic.scene', ...ref, specification: scene, seed: 'p1' }, ctx);
 assert.equal(again.output.evidence.candidateId, ok.output.evidence.candidateId);
 assert.equal(sessions.calls.put, 0); assert.equal(jobs.submitted.length, 0);
 await assert.rejects(p.executors['motion.spec.propose']({ capabilityId: 'aesthetic.scene', ...ref, specification: scene, policy: {} }, ctx));
});

test('motion.spec.propose: no visual port and wrong identity deny', async () => {
 const noPort = createIAMotionCapabilityPackage({ resolveAsset: async () => asset, current: async () => true });
 await assert.rejects(noPort.executors['motion.spec.propose']({ capabilityId: 'aesthetic.scene', ...ref, specification: scene }, ctx), /IAMOTION_VISUAL_PORT_UNAVAILABLE/);
 const bad = createIAMotionCapabilityPackage(baseHost({
  resolveVisual: async (c, id, r) => ({ ...(await baseHost().resolveVisual(c, id, r)), revision: 'r2' }) }));
 await assert.rejects(bad.executors['motion.spec.propose']({ capabilityId: 'aesthetic.scene', ...ref, specification: scene }, ctx), /IAMOTION_RESOURCE_DENIED/);
});

test('motion.preview.request: delegates prepared request to host jobs port', async () => {
 const jobs = jobsPort();
 const p = createIAMotionCapabilityPackage(baseHost({ jobs }));
 const r = await p.executors['motion.preview.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'png', width: 640, height: 360, frame: 3, seed: 'pv' }, ctx);
 assert.equal(r.outcome, 'confirmed');
 assert.equal(r.output.result.status, 'queued');
 assert.equal(r.output.result.effect, 'host-delegated');
 assert.equal(r.output.result.technical.estimatedFrames, 1);
 assert.equal(r.output.result.parameters.reducedMotion, true); // host flag, caller cannot loosen
 assert.equal(jobs.submitted.length, 1);
 assert.equal(jobs.submitted[0].kind, 'preview');
 assert.equal(jobs.submitted[0].candidateId, r.output.evidence.candidateId);
 assertEvidence(r.output.evidence, 'pv');
 await assert.rejects(p.executors['motion.preview.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'png', width: 640, height: 360, frame: 3, timeMs: 10 }, ctx));
 await assert.rejects(p.executors['motion.preview.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'png', width: 4096, height: 4096, frame: 0 }, ctx), /IAMOTION_JOB_PIXEL_BUDGET/);
 assert.equal(jobs.submitted.length, 1);
 const byTime = await p.executors['motion.preview.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'webp', width: 320, height: 180, timeMs: 250 }, { ...ctx, idempotencyKey: 'claim-pv2' });
 assert.equal(byTime.output.result.parameters.timeMs, 250);
 assert.equal(byTime.output.result.parameters.frame, null);
});

test('motion.render.request: budgets, estimated frames, delegation', async () => {
 const jobs = jobsPort();
 const p = createIAMotionCapabilityPackage(baseHost({ jobs }));
 const r = await p.executors['motion.render.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'mp4', width: 1280, height: 720, fps: 30 }, ctx);
 assert.equal(r.output.result.kind, 'render');
 assert.equal(r.output.result.technical.estimatedFrames, 15); // 500ms @30fps
 assert.equal(jobs.submitted[0].parameters.fps, 30);
 assertEvidence(r.output.evidence);
 await assert.rejects(p.executors['motion.render.request']({ capabilityId: 'cinematic.sequence', ...ref, format: 'mp4', width: 640, height: 360, fps: 60 }, ctx), /IAMOTION_JOB_FRAME_BUDGET/);
 assert.equal(jobs.submitted.length, 1);
});

test('preview/render: no jobs port denies, wrong receipt identity denies', async () => {
 const p = createIAMotionCapabilityPackage(baseHost());
 await assert.rejects(p.executors['motion.preview.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'png', width: 640, height: 360, frame: 0 }, ctx), /IAMOTION_JOB_PORT_UNAVAILABLE/);
 await assert.rejects(p.executors['motion.render.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'mp4', width: 640, height: 360, fps: 30 }, ctx), /IAMOTION_JOB_PORT_UNAVAILABLE/);
 const jobs = jobsPort({ submit: async (c, request) => ({ schemaVersion: 1, jobId: 'job-x', tenantId: 'other', actorId: request.actorId, kind: request.kind, status: 'queued', capabilityId: request.capabilityId, resourceId: request.resourceId, revision: request.revision, specDigest: request.specDigest, candidateId: request.candidateId, idempotencyKey: request.idempotencyKey }) });
 const q = createIAMotionCapabilityPackage(baseHost({ jobs }));
 await assert.rejects(q.executors['motion.preview.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'png', width: 640, height: 360, frame: 0 }, ctx), /IAMOTION_JOB_DENIED/);
 const badResource = createIAMotionCapabilityPackage(baseHost({ jobs: jobsPort(),
  resolveVisual: async (c, id, r) => ({ ...(await baseHost().resolveVisual(c, id, r)), actorId: 'other' }) }));
 await assert.rejects(badResource.executors['motion.render.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'mp4', width: 640, height: 360, fps: 30 }, ctx), /IAMOTION_RESOURCE_DENIED/);
});

test('motion.jobs.read: reads parent record, denies without port/identity', async () => {
 const jobs = jobsPort();
 const p = createIAMotionCapabilityPackage(baseHost({ jobs }));
 const submitted = await p.executors['motion.render.request']({ capabilityId: 'aesthetic.scene', ...ref, format: 'webm', width: 640, height: 360, fps: 24 }, ctx);
 const jobId = submitted.output.result.jobId;
 const read = await p.executors['motion.jobs.read']({ jobId }, ctx);
 assert.equal(read.output.result.status, 'succeeded');
 assert.equal(read.output.result.artifactRefs[0].artifactId, 'art-1');
 assert.equal(read.output.evidence.metrics.artifactCount, 1);
 assertEvidence(read.output.evidence);
 await assert.rejects(p.executors['motion.jobs.read']({ jobId: 'job-404' }, ctx), /IAMOTION_JOB_DENIED/);
 await assert.rejects(p.executors['motion.jobs.read']({ jobId }, { ...ctx, tenantId: 'tenant-b' }), /IAMOTION_JOB_DENIED/);
 const noPort = createIAMotionCapabilityPackage(baseHost());
 await assert.rejects(noPort.executors['motion.jobs.read']({ jobId }, ctx), /IAMOTION_JOB_PORT_UNAVAILABLE/);
 let current = true;
 const revoked = createIAMotionCapabilityPackage(baseHost({ jobs: { ...jobs, current: async () => current } }));
 current = false;
 await assert.rejects(revoked.executors['motion.jobs.read']({ jobId }, ctx), /IAMOTION_JOB_REVOKED/);
});
