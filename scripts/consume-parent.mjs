import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  createIAMotionCapabilityPackage, buildMotionPackageManifest,
  sampleBehaviorTimeline, buildMotionKnowledge, visualManifestId,
  ceramicCalendar, motionFilterCatalog,
} from '@agntia/motion';

// Consumer probe (Ola 5): runs against the PACKED tarball installed in a
// throwaway consumer, with a complete synthetic host (asset, visual,
// assets, sessions, jobs, engines, filters ports). It executes EVERY
// operation in the manifest and reports per-operation coverage; an
// operation that cannot confirm must be recorded as an expected denial
// with its reason, and any operation left uncovered fails the probe.
// The synthetic host is the parent side of the ports: persistence, job
// lifecycle, dataset reading, measurement and scopes live here, exactly
// where the parent runtime will own them. Nothing here grants authority
// beyond these fixtures.

// Same canonical JSON as parent storage.ts; parent must still parse/validate before pinning.
const canonical = v => Array.isArray(v) ? v.map(canonical)
  : v && typeof v === 'object'
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canonical(x)]))
    : v;
const digest = v => createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');

const ctx = { tenantId: 'fixture-tenant', actorId: 'fixture-actor', idempotencyKey: 'fixture-claim', signal: new AbortController().signal };
const assetId = 'v_00000000-0000-4000-8000-000000000001';
const ref = { resourceId: 'fixture-scene', revision: 'r1' };
const scenePolicy = { surface: { glass: true, spatial: true, reducedMotion: false, intensity: 1 }, particles: false, maxParticles: 0, maxVertices: 0, maxSculptureParts: 0 };
const scene = { version: 1, id: 'fixture-scene', durationMs: 500, layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const camera = { position: [0, 0, 5], target: [0, 0, 0], fov: 40 };
const ambient = { base: [1, 1, 1], lights: [], periodMs: 10000, intensity: 1, reducedMotion: false, active: true };
const film = { version: 1, id: 'film', fps: 24, shots: [{ id: 'one', overlapMs: 0, ambient, cameraFrom: camera, cameraTo: camera, scene: { ...scene, id: 'one', durationMs: 1000 } }] };
const spatial = { nodes: [{ id: 'card', group: 'g', order: 0, depth: 2, from: { x: 0, y: 0, width: 100, height: 100 }, to: { x: 20, y: 10, width: 100, height: 100 }, relation: 1, visibility: 'retain' }], durationMs: 300, staggerMs: 0, intensity: 1, reducedMotion: false };
const gradient = { colors: [[1, 0, 0], [0, 0, 1]], periodMs: 8000, amplitude: .5, reducedMotion: false, active: true };
const optical = [{ id: 'card', depth: 1, focus: 1, relation: 1, press: 0, base: [1, 1, 1], ink: [0, 0, 0], backdrop: [1, 1, 1] }];
const opticalPolicy = { glass: true, refraction: true, reducedMotion: false, intensity: 1, maxGlassLayers: 1 };
const project = { schemaVersion: 1, rootId: 'main', timebase: 1000, fps: { numerator: 30, denominator: 1 }, compositions: [{ id: 'main', viewport: { width: 100, height: 100 }, durationTicks: 1000, layers: [{ id: 'layer-1', kind: 'shape', shapeId: 'box', inTick: 0, outTick: 1000 }] }] };
const behaviorSpec = { mode: 'serial', clips: [{ spec: { schemaVersion: 1, behaviorId: 'fade', visualId: assetId, target: { kind: 'visual' }, primitive: 'reveal', trigger: 'manual', state: 'manual', tracks: [{ property: 'opacity', unit: 'ratio', keyframes: [{ t: 0, value: 0.1, easing: 'linear' }, { t: 1, value: 0.3, easing: 'linear' }] }], durationMs: 500, loop: false, reducedMotion: { kind: 'static', at: 1 }, bounds: { maxDurationMs: 500 }, evidenceIds: [], status: 'proposed' } }] };
const visualResources = {
  'aesthetic.scene': { specification: scene, policy: scenePolicy, features: new Set(['surface']) },
  'aesthetic.sample': { specification: scene, policy: scenePolicy, features: new Set(['surface']) },
  'cinematic.sequence': { specification: film, policy: scenePolicy, features: new Set(['surface', 'ambient', 'camera']) },
  'cinematic.frame': { specification: film, policy: scenePolicy, features: new Set(['surface', 'ambient', 'camera']) },
  'spatial.compile': { specification: spatial, policy: {} },
  'spatial.sample': { specification: spatial, policy: {} },
  'spatial.gradient': { specification: gradient, policy: {} },
  'optical.resolve': { specification: optical, policy: opticalPolicy },
  'optical.css': { specification: optical, policy: opticalPolicy, opticalLayerId: 'card', opticalSupported: false },
  'composition.bind': { specification: project, policy: {}, composition: { compositionId: 'main', assetId, behaviorSpecification: behaviorSpec, targets: new Map([['visual', 'layer-1']]) } },
  'composition.sample': { specification: project, policy: {}, composition: { compositionId: 'main', assetId, behaviorSpecification: behaviorSpec, targets: new Map([['visual', 'layer-1']]) } },
};

// --- engines port fixtures (Ola 3 families) ---
const visualId = assetId;
const document = { schemaVersion: 1, id: 'doc', revision: 3, target: { previewId: 'p1', componentId: 'c1', sourceRevision: 'a'.repeat(40) }, composition: { kind: 'scene', spec: { ...scene, durationMs: 1000 } } };
const text = { schemaVersion: 1, sourceText: 'Hola mundo', locale: 'es', direction: 'auto', writingMode: 'horizontal-tb', spans: [] };
const editorial = { text, motion: { durationMs: 900, staggerMs: 60, groups: [{ start: 0, end: 4 }, { start: 4, end: 10 }], displacementEm: .4, blurPx: 4, opticalSize: [14, 72], weight: [400, 500], intensity: 1 } };
const datasetReader = { read: async ({ scope, id, revision }) => ({ schemaVersion: 1, id, revision, scope, source: 'fixture', synthetic: true, unit: 'EUR', rows: [{ id: 'm0', label: 'Mes 0', value: 50 }, { id: 'm1', label: 'Mes 1', value: 100 }] }) };
const dataSpec = { request: { scope: 'demo', id: 'revenue', revision: 1 }, domain: { min: 0, max: 100 } };
const spatialScope = { tenantId: 'demo', workspaceId: 'museum' };
const spatialView = { schemaVersion: 1, scope: spatialScope, revision: 1, rooms: [{ id: 'operations', label: 'Operations', slot: 0 }], entities: [{ id: 'a', roomId: 'operations', kind: 'task', label: 'A', sourceRef: 'source' }, { id: 'b', roomId: 'operations', kind: 'task', label: 'B', sourceRef: 'source' }], relations: [] };
const spatialAuthority = { scope: spatialScope, sourceRefs: new Set(['source']), visualRefs: new Set() };
const card = { id: 'rag:aaa', scope: 'demo', visualId: 'mail', facet: 'material', locale: 'es', basis: 'source-spec', revision: 1, title: 'Correo', text: 'Cerámica marfil correo', conflicting: false, claimIds: [], evidenceIds: ['fixture:prompt'], contentHash: 'a'.repeat(64) };
const ragEvidence = { schemaVersion: 1, evidenceId: 'fixture:inspection', kind: 'inspection', sourceHash: '1'.repeat(64), method: 'synthetic' };
const ragSource = { locale: 'es', title: 'Ejemplo', claim: { schemaVersion: 1, claimId: 'c_' + 'a'.repeat(64), visualId: 'v_9d7cbaa0-c4c9-4f0e-a193-a97ad9f812c3', facet: 'material', predicate: 'surface', value: 'cerámica', basis: 'observed', evidenceIds: [ragEvidence.evidenceId], confidence: 'low', reviewStatus: 'approved', revision: 1 } };
const ambientField = { base: [.9, .9, .9], lights: [{ id: 'l1', color: [1, .5, .2], x: .3, y: .4, radius: .5, strength: .8, drift: .1, phase: 0 }], periodMs: 10000, intensity: 1, reducedMotion: false, active: true };
const engineResources = {
  'motion.behavior.sample': { specification: { schemaVersion: 1, visualId, durationMs: 500, status: 'proposed', tracks: [{ behaviorId: 'fade', target: { kind: 'visual' }, property: 'opacity', unit: 'ratio', keyframes: [{ t: 0, value: .1, easing: 'linear' }, { t: 1, value: .3, easing: 'linear' }], startMs: 0, endMs: 500, fallbackAt: 1 }] } },
  'motion.behavior.expand': { specification: { schemaVersion: 1, behaviorId: 'reveal-1', visualId, target: { kind: 'visual' }, primitive: 'reveal', trigger: 'manual', state: 'manual', durationMs: 500, loop: false, reducedMotion: { kind: 'static', at: 1 }, bounds: { maxDurationMs: 1000 }, evidenceIds: [], status: 'proposed', intensity: .5 }, asset: { visualId, partIds: [], properties: ['opacity'], maxDurationMs: 1000 } },
  'motion.document.edit': { specification: { document, history: { past: [], future: [] } } },
  'aesthetic.techniques.retrieve': { specification: { features: ['surface', 'particles'] } },
  'particles.recipe.compile': { specification: { recipes: [{ schemaVersion: 1, id: 'ambient-1', seed: 7, label: 'Ambient', capacity: 60, kind: 'ambient' }], capabilities: ['canvas2d'] } },
  'particles.field.simulate': { specification: { field: { schemaVersion: 1, seed: 7, capacity: 12, spawnPerTick: 2, lifetimeTicks: 100, tickRate: 60, maxSpeed: 9000, maxAcceleration: 400, gravity: [7, -11], attraction: 110, boundary: 'wrap' } } },
  'particles.organic.field': { specification: { field: { seed: 7, count: 12, drag: 1, speed: .5, spring: 2, flow: 1, vortex: .5, frequency: 4 }, form: 'constellation' } },
  'graphics.layout.resolve': { specification: { viewport: { width: 800, height: 600 }, safeArea: { top: 0, right: 0, bottom: 0, left: 0 }, layers: [{ id: 'card', parentId: null, rule: { minWidth: 100, maxWidth: 400, minHeight: 50, maxHeight: 300, horizontal: 'center', vertical: 'center', overflow: 'wrap', padding: { top: 10, right: 10, bottom: 10, left: 10 } } }] }, measure: () => ({ width: 200, height: 100 }) },
  'graphics.text.prepare': { specification: { ...text, sourceText: 'Hola', spans: [{ start: 0, end: 4, styleId: 'title' }] } },
  'graphics.data.bars': { specification: dataSpec, authorizedScopes: new Set(['demo']), datasetReader },
  'editorial.compile': { specification: editorial },
  'editorial.sample': { specification: editorial },
  'analytics.sculpture.prepare': { specification: { ...dataSpec, layout: { width: 4, height: 3, gap: .2 } }, authorizedScopes: new Set(['demo']), datasetReader },
  'surface.resolve': { specification: { policy: { glass: true, spatial: true, reducedMotion: false, intensity: 1 }, fromStage: 0, supportsGlass: true } },
  'ambient.sample': { specification: { field: ambientField, blendField: { ...ambientField, base: [.8, .8, .95] } } },
  'spatial.view.compile': { specification: { view: spatialView }, authority: spatialAuthority },
  'spatial.camera.navigate': { specification: { view: spatialView }, authority: spatialAuthority },
  'spatial.tiles.layout': { specification: { layout: { width: 800, height: 600, gap: 8, tiles: [{ id: 'a', group: 'g', weight: 1, depth: 0, relation: 1 }, { id: 'b', group: 'g', weight: 1, depth: 0, relation: 1 }] }, from: [{ id: 'a', group: 'g', x: 0, y: 0, width: 100, height: 100, opacity: 1, depth: 0 }, { id: 'b', group: 'g', x: 100, y: 0, width: 100, height: 100, opacity: 1, depth: 0 }] } },
  'assets.retrieve.scoped': { specification: { cards: [card], scope: 'demo', locale: 'es' }, authorizedScopes: new Set(['demo']) },
  'assets.brief.build': { specification: { cards: [card], scope: 'demo', locale: 'es', approvedAssetsByVisualId: { mail: ['b'.repeat(64)] }, characterBudget: 1000 }, authorizedScopes: new Set(['demo']) },
  'assets.rag.compile': { specification: { input: { schemaVersion: 1, scope: 'fixtures', sources: [ragSource], evidence: [ragEvidence] }, previous: [] }, authorizedScopes: new Set(['fixtures']) },
  'blender.recipe.validate': { specification: { recipe: { schemaVersion: 1, visualId, mode: '3d', units: 'm', upAxis: 'Z', parts: [{ id: 'body', parentId: null, geometry: { kind: 'box', dimensions: [1, 1, 1] }, materialId: 'mat', position: [0, 0, 0], pivot: [0, 0, 0] }], materials: [{ id: 'mat', color: [1, 0, 0], roughness: .5, metallic: 0 }], camera: { kind: 'perspective', position: [0, -5, 2], target: [0, 0, 0] }, lights: [], sourceAssets: ['c'.repeat(64)], uncertainty: { hiddenGeometry: 'unknown', notes: [] }, status: 'proposed' }, authorizedAssets: ['c'.repeat(64)] } },
  'blender.sculpture.compile': { specification: ceramicCalendar() },
};

// --- filters port fixture: deterministic 32x24 RGBA frame ---
const frameData = [];
for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
  frameData.push(Math.round(x / 32 * 255), Math.round(y / 24 * 255), Math.round((x + y) / 56 * 255), 255);
}
const filterFrame = { width: 32, height: 24, data: frameData };

// --- assets port fixture ---
const binaryId = 'b'.repeat(64);
const assetManifest = { schemaVersion: 1, tenantId: ctx.tenantId, revision: 1, assets: [{ binaryId, mime: 'image/png', bytes: 100, rights: 'approved' }] };
const snapshotId = await visualManifestId(assetManifest);

// --- sessions + jobs ports (parent-owned state, in the probe) ---
const sessionMap = new Map();
const sessions = {
  put: async (c, state, expected) => {
    const prev = sessionMap.get(state.sessionId);
    if (expected === null) {
      if (!prev) sessionMap.set(state.sessionId, structuredClone(state));
      return structuredClone(sessionMap.get(state.sessionId));
    }
    if (!prev || prev.stateRevision !== expected) return undefined;
    sessionMap.set(state.sessionId, structuredClone(state));
    return structuredClone(state);
  },
  get: async (c, id) => { const s = sessionMap.get(id); return s && structuredClone(s); },
  current: async () => true,
};
const jobRecords = new Map();
let jobSeq = 0;
const jobs = {
  submit: async (c, request) => {
    const receipt = { schemaVersion: 1, jobId: 'job-' + (++jobSeq), tenantId: request.tenantId, actorId: request.actorId, kind: request.kind, status: 'queued', capabilityId: request.capabilityId, resourceId: request.resourceId, revision: request.revision, specDigest: request.specDigest, candidateId: request.candidateId, idempotencyKey: request.idempotencyKey };
    jobRecords.set(receipt.jobId, { ...receipt, status: 'succeeded', artifactRefs: [{ artifactId: 'art-1', kind: request.parameters.format }] });
    return receipt;
  },
  read: async (c, jobId) => jobRecords.get(jobId),
  current: async () => true,
};

const host = {
  resolveAsset: async () => ({ tenantId: ctx.tenantId, actorId: ctx.actorId, visualId: assetId, revision: 'r1', partIds: [], properties: ['opacity'], maxDurationMs: 500 }),
  current: async () => true,
  resolveVisual: async (c, id, r) => ({ tenantId: c.tenantId, actorId: c.actorId, ...r, capabilityId: id, lockedText: new Map(), features: new Set(), reducedMotion: true, ...visualResources[id] }),
  currentVisual: async () => true,
  assets: {
    authority: { authorize: async () => true },
    reader: () => ({ readManifest: async () => assetManifest, isAssetReadable: async () => true }),
  },
  sessions,
  jobs,
  engines: {
    resolveEngine: async (c, id, r) => ({ tenantId: c.tenantId, actorId: c.actorId, ...r, capabilityId: id, reducedMotion: false, ...engineResources[id] }),
    currentEngine: async () => true,
  },
  filters: {
    resolveFilter: async (c, id, r) => ({
      tenantId: c.tenantId, actorId: c.actorId, ...r, capabilityId: id, reducedMotion: false,
      specification: {
        schemaVersion: 1,
        nodes: id === 'filter.apply'
          ? [{ nodeId: 'n1', filterId: 'FX-182' }]
          : [{ nodeId: 'n1', filterId: 'FX-182' }, { nodeId: 'n2', filterId: 'FX-183' }],
        frame: filterFrame,
      },
      policy: {},
    }),
    currentFilter: async () => true,
  },
};

const pkg = createIAMotionCapabilityPackage(host);
const manifest = buildMotionPackageManifest();
assert.deepEqual(pkg.manifest, manifest);
assert.deepEqual(Object.keys(pkg.executors).sort(), manifest.capabilities.map(c => c.id).sort());

const state = {};
const inputs = {
  'motion.behavior.compile': { assetId, specification: behaviorSpec },
  'aesthetic.scene': ref,
  'aesthetic.sample': { ...ref, timeMs: 100 },
  'cinematic.sequence': ref,
  'cinematic.frame': { ...ref, frame: 0 },
  'spatial.compile': ref,
  'spatial.sample': { ...ref, timeMs: 0 },
  'spatial.gradient': { ...ref, timeMs: 0 },
  'optical.resolve': ref,
  'optical.css': ref,
  'composition.bind': ref,
  'composition.sample': { ...ref, frame: 0 },
  'motion.assets.read': { snapshotId, binaryId },
  'aesthetic.session': { action: 'create', kind: 'scene', ...ref },
  'motion.status': {},
  'motion.spec.propose': { capabilityId: 'aesthetic.scene', ...ref, specification: scene },
  'motion.preview.request': { capabilityId: 'aesthetic.scene', ...ref, format: 'png', width: 640, height: 360, frame: 3 },
  'motion.render.request': { capabilityId: 'aesthetic.scene', ...ref, format: 'mp4', width: 1280, height: 720, fps: 30 },
  'motion.jobs.read': () => ({ jobId: state.jobId }),
  'motion.behavior.sample': { ...ref, timeMs: 250 },
  'motion.behavior.expand': { ...ref, intensity: .5 },
  'motion.document.edit': { ...ref, action: 'edit', expectedRevision: 3, edits: [{ op: 'move', id: 'card', startMs: 100 }] },
  'aesthetic.techniques.retrieve': { ...ref, query: 'cristal partículas' },
  'particles.recipe.compile': { ...ref, recipeId: 'ambient-1' },
  'particles.field.simulate': { ...ref, ticks: 10 },
  'particles.organic.field': { ...ref, ticks: 30, assembly: .5 },
  'graphics.layout.resolve': ref,
  'graphics.text.prepare': ref,
  'graphics.data.bars': ref,
  'editorial.compile': ref,
  'editorial.sample': { ...ref, timeMs: 900 },
  'analytics.sculpture.prepare': ref,
  'surface.resolve': { ...ref, stage: 2, elapsedMs: 300, durationMs: 600 },
  'ambient.sample': { ...ref, timeMs: 2500, blendProgress: .5 },
  'spatial.view.compile': ref,
  'spatial.camera.navigate': { ...ref, focus: { kind: 'entity', id: 'a' }, progress: .5 },
  'spatial.tiles.layout': { ...ref, timeMs: 300 },
  'assets.retrieve.scoped': { ...ref, query: 'correo' },
  'assets.brief.build': { ...ref, query: 'correo' },
  'assets.rag.compile': ref,
  'blender.recipe.validate': ref,
  'blender.sculpture.compile': ref,
  'filter.apply': { ...ref, seed: 42, timeMs: 500 },
  'filter.chain': { ...ref, seed: 42, timeMs: 500 },
  'filter.preview': { ...ref, seed: 42, timeMs: 500, maxDimension: 16 },
};

// Expected denials: none with the complete host. An entry here must name
// the exact denial code and reason; anything else failing is a probe FAIL.
const expectedDenials = {};

const coverage = [];
const outputs = {};
for (const cap of manifest.capabilities) {
  const input = typeof inputs[cap.id] === 'function' ? inputs[cap.id]() : inputs[cap.id];
  assert.ok(input !== undefined, 'probe input missing for ' + cap.id);
  try {
    const result = await pkg.executors[cap.id](structuredClone(input), ctx);
    assert.equal(result.outcome, 'confirmed', cap.id);
    assert.equal(result.output.evidence.schemaVersion, 1, cap.id);
    assert.match(result.output.evidence.candidateId, /^cand_[0-9a-f]{16}$/, cap.id);
    outputs[cap.id] = result;
    if (cap.id === 'motion.render.request') state.jobId = result.output.result.jobId;
    if (cap.id === 'aesthetic.session') {
      const sessionId = result.output.result.sessionId;
      const read = await pkg.executors[cap.id]({ action: 'read', sessionId }, ctx);
      assert.equal(read.output.result.status, 'open');
      const closed = await pkg.executors[cap.id]({ action: 'close', sessionId, expectedStateRevision: 1 }, ctx);
      assert.equal(closed.output.result.status, 'closed');
    }
    coverage.push({ id: cap.id, outcome: 'confirmed', candidateId: result.output.evidence.candidateId });
  } catch (error) {
    const expected = expectedDenials[cap.id];
    if (!expected || !String(error?.message ?? error).includes(expected.code)) throw error;
    coverage.push({ id: cap.id, outcome: 'denied-expected', code: expected.code, reason: expected.reason });
  }
}
assert.equal(coverage.length, manifest.capabilities.length);
assert.deepEqual(coverage.map(c => c.id), manifest.capabilities.map(c => c.id));

assert.equal(outputs['aesthetic.scene'].output.result.layers[0].pose.tiltDeg, 0);
assert.equal(sampleBehaviorTimeline(outputs['motion.behavior.compile'].output.result, 500)[0].value, 0.3);
assert.equal(outputs['motion.status'].output.result.counts.operations, manifest.capabilities.length);
assert.deepEqual(outputs['motion.status'].output.result.hostPorts,
  { asset: true, visual: true, assets: true, sessions: true, jobs: true, engines: true, filters: true });
assert.equal(outputs['motion.jobs.read'].output.result.status, 'succeeded');
assert.match(outputs['filter.chain'].output.result.checksum, /^fnv1a64:[0-9a-f]{16}$/);
assert.equal(outputs['filter.preview'].output.result.frame.width, 16);

const denied = createIAMotionCapabilityPackage({ ...host, currentVisual: async () => false });
await assert.rejects(denied.executors['aesthetic.scene'](ref, ctx), /IAMOTION_RESOURCE_DENIED/);
const noPorts = createIAMotionCapabilityPackage({ resolveAsset: host.resolveAsset, current: host.current });
await assert.rejects(noPorts.executors['filter.apply'](ref, ctx), /IAMOTION_FILTER_PORT_UNAVAILABLE/);
await assert.rejects(noPorts.executors['ambient.sample']({ ...ref, timeMs: 0 }, ctx), /IAMOTION_ENGINE_PORT_UNAVAILABLE/);

const knowledge = buildMotionKnowledge(manifest.version);
const packed = JSON.parse(readFileSync(new URL('./node_modules/@agntia/motion/dist/knowledge/capabilities.json', import.meta.url), 'utf8'));
assert.deepEqual(packed, knowledge.capabilities);
const packedManual = readFileSync(new URL('./node_modules/@agntia/motion/dist/knowledge/manual.generated.md', import.meta.url), 'utf8');
assert.equal(packedManual, knowledge.manual);

const filters = {
  catalog: motionFilterCatalog.length,
  implemented: motionFilterCatalog.filter(d => d.status === 'implemented-frame').length,
  declared: motionFilterCatalog.filter(d => d.status === 'declared').length,
};
console.log(JSON.stringify({
  packageName: manifest.packageName,
  version: manifest.version,
  manifestDigest: digest(manifest),
  contractDigests: Object.fromEntries(manifest.capabilities.map(c => [c.id, digest(c)])),
  fixture: 'synthetic-host-complete-real-sdk',
  operations: coverage.map(c => c.id),
  coverage,
  counts: {
    manifest: manifest.capabilities.length,
    executed: coverage.length,
    confirmed: coverage.filter(c => c.outcome === 'confirmed').length,
    deniedExpected: coverage.filter(c => c.outcome === 'denied-expected').length,
    uncovered: manifest.capabilities.length - coverage.length,
    filters,
  },
  checks: ['manifest-parity', 'all-operations-executed', 'evidence-shape', 'reduced-motion', 'exact-endpoint', 'session-lifecycle', 'job-delegation-and-read', 'denial', 'no-port-denial', 'packed-living-skill'],
  outputDigest: digest(Object.fromEntries(Object.entries(outputs).map(([id, r]) => [id, r.output.evidence.candidateId]))),
}));
