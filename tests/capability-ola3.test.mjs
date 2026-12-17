import test from 'node:test';
import assert from 'node:assert/strict';
import {
 createIAMotionCapabilityPackage, buildMotionPackageManifest,
 capabilityRegistry, ceramicCalendar,
} from '../dist/index.js';

// Ola 3: the 23 engine wrappers completing the closed list of 42.
// Synthetic host only: specifications, authority, measurement, dataset
// reader and scopes below are the parent side of the engines port.
const ctx = { tenantId: 'tenant-a', actorId: 'actor-a', idempotencyKey: 'claim-a', signal: new AbortController().signal };
const ref = { resourceId: 'engine-1', revision: 'r1' };
const visualId = 'v_00000000-0000-4000-8000-000000000001';
const scene = { version: 1, id: 'scene', durationMs: 1000, layers: [{ id: 'card', kind: 'surface', stage: 2, startMs: 0, durationMs: 500 }] };
const document = { schemaVersion: 1, id: 'doc', revision: 3, target: { previewId: 'p1', componentId: 'c1', sourceRevision: 'a'.repeat(40) }, composition: { kind: 'scene', spec: scene } };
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

const resources = {
 'motion.behavior.sample': { specification: { schemaVersion: 1, visualId, durationMs: 500, status: 'proposed', tracks: [{ behaviorId: 'fade', target: { kind: 'visual' }, property: 'opacity', unit: 'ratio', keyframes: [{ t: 0, value: .1, easing: 'linear' }, { t: 1, value: .3, easing: 'linear' }], startMs: 0, endMs: 500, fallbackAt: 1 }] } },
 'motion.behavior.expand': { specification: { schemaVersion: 1, behaviorId: 'reveal-1', visualId, target: { kind: 'visual' }, primitive: 'reveal', trigger: 'manual', state: 'manual', durationMs: 500, loop: false, reducedMotion: { kind: 'static', at: 1 }, bounds: { maxDurationMs: 1000 }, evidenceIds: [], status: 'proposed', intensity: .5 },
  asset: { visualId, partIds: [], properties: ['opacity'], maxDurationMs: 1000 } },
 'motion.document.edit': { specification: { document, history: { past: [], future: [] } } },
 'aesthetic.techniques.retrieve': { specification: { features: ['surface', 'particles'] } },
 'particles.recipe.compile': { specification: { recipes: [{ schemaVersion: 1, id: 'ambient-1', seed: 7, label: 'Ambient', capacity: 60, kind: 'ambient' }], capabilities: ['canvas2d'] } },
 'particles.field.simulate': { specification: { field: { schemaVersion: 1, seed: 7, capacity: 12, spawnPerTick: 2, lifetimeTicks: 100, tickRate: 60, maxSpeed: 9000, maxAcceleration: 400, gravity: [7, -11], attraction: 110, boundary: 'wrap' } } },
 'particles.organic.field': { specification: { field: { seed: 7, count: 12, drag: 1, speed: .5, spring: 2, flow: 1, vortex: .5, frequency: 4 }, form: 'constellation' } },
 'graphics.layout.resolve': { specification: { viewport: { width: 800, height: 600 }, safeArea: { top: 0, right: 0, bottom: 0, left: 0 }, layers: [{ id: 'card', parentId: null, rule: { minWidth: 100, maxWidth: 400, minHeight: 50, maxHeight: 300, horizontal: 'center', vertical: 'center', overflow: 'wrap', padding: { top: 10, right: 10, bottom: 10, left: 10 } } }] },
  measure: () => ({ width: 200, height: 100 }) },
 'graphics.text.prepare': { specification: { ...text, sourceText: 'Hola', spans: [{ start: 0, end: 4, styleId: 'title' }] } },
 'graphics.data.bars': { specification: dataSpec, authorizedScopes: new Set(['demo']), datasetReader },
 'editorial.compile': { specification: editorial },
 'editorial.sample': { specification: editorial },
 'analytics.sculpture.prepare': { specification: { ...dataSpec, layout: { width: 4, height: 3, gap: .2 } }, authorizedScopes: new Set(['demo']), datasetReader },
 'surface.resolve': { specification: { policy: { glass: true, spatial: true, reducedMotion: false, intensity: 1 }, fromStage: 0, supportsGlass: true } },
 'ambient.sample': { specification: { field: ambientField, blendField: { ...ambientField, base: [.8, .8, .95] } } },
 'spatial.view.compile': { specification: { view: spatialView }, authority: spatialAuthority },
 'spatial.camera.navigate': { specification: { view: spatialView }, authority: spatialAuthority },
 'spatial.tiles.layout': { specification: { layout: { width: 800, height: 600, gap: 8, tiles: [{ id: 'a', group: 'g', weight: 1, depth: 0, relation: 1 }, { id: 'b', group: 'g', weight: 1, depth: 0, relation: 1 }] },
  from: [{ id: 'a', group: 'g', x: 0, y: 0, width: 100, height: 100, opacity: 1, depth: 0 }, { id: 'b', group: 'g', x: 100, y: 0, width: 100, height: 100, opacity: 1, depth: 0 }] } },
 'assets.retrieve.scoped': { specification: { cards: [card], scope: 'demo', locale: 'es' }, authorizedScopes: new Set(['demo']) },
 'assets.brief.build': { specification: { cards: [card], scope: 'demo', locale: 'es', approvedAssetsByVisualId: { mail: ['b'.repeat(64)] }, characterBudget: 1000 }, authorizedScopes: new Set(['demo']) },
 'assets.rag.compile': { specification: { input: { schemaVersion: 1, scope: 'fixtures', sources: [ragSource], evidence: [ragEvidence] }, previous: [] }, authorizedScopes: new Set(['fixtures']) },
 'blender.recipe.validate': { specification: { recipe: { schemaVersion: 1, visualId, mode: '3d', units: 'm', upAxis: 'Z', parts: [{ id: 'body', parentId: null, geometry: { kind: 'box', dimensions: [1, 1, 1] }, materialId: 'mat', position: [0, 0, 0], pivot: [0, 0, 0] }], materials: [{ id: 'mat', color: [1, 0, 0], roughness: .5, metallic: 0 }], camera: { kind: 'perspective', position: [0, -5, 2], target: [0, 0, 0] }, lights: [], sourceAssets: ['c'.repeat(64)], uncertainty: { hiddenGeometry: 'unknown', notes: [] }, status: 'proposed' }, authorizedAssets: ['c'.repeat(64)] } },
 'blender.sculpture.compile': { specification: ceramicCalendar() },
};
const inputs = {
 'motion.behavior.sample': { ...ref, timeMs: 250 },
 'motion.behavior.expand': { ...ref },
 'motion.document.edit': { ...ref, action: 'edit', expectedRevision: 3, edits: [{ op: 'move', id: 'card', startMs: 100 }] },
 'aesthetic.techniques.retrieve': { ...ref, query: 'cristal partículas' },
 'particles.recipe.compile': { ...ref, recipeId: 'ambient-1' },
 'particles.field.simulate': { ...ref, ticks: 10 },
 'particles.organic.field': { ...ref, ticks: 30, assembly: .5 },
 'graphics.layout.resolve': { ...ref },
 'graphics.text.prepare': { ...ref },
 'graphics.data.bars': { ...ref },
 'editorial.compile': { ...ref },
 'editorial.sample': { ...ref, timeMs: 900 },
 'analytics.sculpture.prepare': { ...ref },
 'surface.resolve': { ...ref, stage: 2, elapsedMs: 300, durationMs: 600 },
 'ambient.sample': { ...ref, timeMs: 2500, blendProgress: .5 },
 'spatial.view.compile': { ...ref },
 'spatial.camera.navigate': { ...ref, focus: { kind: 'entity', id: 'a' }, progress: .5 },
 'spatial.tiles.layout': { ...ref, timeMs: 300 },
 'assets.retrieve.scoped': { ...ref, query: 'correo' },
 'assets.brief.build': { ...ref, query: 'correo' },
 'assets.rag.compile': { ...ref },
 'blender.recipe.validate': { ...ref },
 'blender.sculpture.compile': { ...ref },
};
const engineIds = Object.keys(resources);

function host(overrides = {}, resourceOverrides = {}) {
 return {
  resolveAsset: async () => undefined, current: async () => true,
  resolveVisual: async () => undefined, currentVisual: async () => true,
  engines: {
   resolveEngine: async (c, id, r) => ({ tenantId: c.tenantId, actorId: c.actorId, ...r, capabilityId: id, reducedMotion: false, ...resources[id], ...(resourceOverrides[id] ?? {}) }),
   currentEngine: async () => true,
  },
  ...overrides,
 };
}
function assertEvidence(r, seed = null) {
 assert.equal(r.outcome, 'confirmed');
 assert.equal(r.output.evidence.schemaVersion, 1);
 assert.equal(r.output.evidence.seed, seed);
 assert.match(r.output.evidence.candidateId, /^cand_[0-9a-f]{16}$/);
 assert.match(r.output.evidence.specDigest, /^fnv1a64:[0-9a-f]{16}$/);
 assert.ok(r.output.evidence.metrics.outputBytes > 0);
}

test('manifest and registry close the list at 45, engines port declared', async () => {
 const m = buildMotionPackageManifest();
 assert.equal(m.version, '0.0.1-alpha.4');
 assert.equal(m.capabilities.length, 45);
 assert.deepEqual(capabilityRegistry.map(c => c.id).sort(), m.capabilities.map(c => c.id).sort());
 for (const id of engineIds) {
  const cap = m.capabilities.find(c => c.id === id);
  assert.ok(cap, id);
  assert.equal(cap.inputs.seed.required, false, id);
  assert.match(cap.preconditions[0], /engines port/, id);
 }
 const p = createIAMotionCapabilityPackage(host());
 assert.deepEqual(Object.keys(p.executors).sort(), m.capabilities.map(c => c.id).sort());
 const status = await p.executors['motion.status']({}, ctx);
 assert.equal(status.output.result.counts.operations, 45);
 assert.equal(status.output.result.hostPorts.engines, true);
 const noPort = createIAMotionCapabilityPackage(host({ engines: undefined }));
 const status2 = await noPort.executors['motion.status']({}, ctx);
 assert.equal(status2.output.result.hostPorts.engines, false);
});

test('behavior family: sample, expand verdict, document edit/undo, techniques', async () => {
 const p = createIAMotionCapabilityPackage(host());
 const sample = await p.executors['motion.behavior.sample']({ ...inputs['motion.behavior.sample'], seed: 's1' }, ctx);
 assertEvidence(sample, 's1');
 assert.equal(sample.output.result[0].value, .2);
 const expand = await p.executors['motion.behavior.expand']({ ...ref, intensity: .5 }, ctx);
 assertEvidence(expand);
 assert.equal(expand.output.result.ok, true);
 assert.equal(expand.output.result.spec.primitive, 'reveal');
 const edited = await p.executors['motion.document.edit'](inputs['motion.document.edit'], ctx);
 assertEvidence(edited);
 assert.equal(edited.output.result.document.revision, 4);
 assert.equal(edited.output.result.document.composition.spec.layers[0].startMs, 100);
 assert.equal(edited.output.result.history.past.length, 1);
 // Host persists the returned state; undo is a new call over that state.
 const undone = await createIAMotionCapabilityPackage(host({}, {
  'motion.document.edit': { specification: { document: edited.output.result.document, history: edited.output.result.history } },
 })).executors['motion.document.edit']({ ...ref, action: 'undo', expectedRevision: 4 }, ctx);
 assert.equal(undone.output.result.document.revision, 5);
 assert.equal(undone.output.result.document.composition.spec.layers[0].startMs, 0);
 await assert.rejects(p.executors['motion.document.edit']({ ...ref, action: 'edit', expectedRevision: 9, edits: [{ op: 'move', id: 'card', startMs: 0 }] }, ctx), /STALE_MOTION_REVISION/);
 const techniques = await p.executors['aesthetic.techniques.retrieve'](inputs['aesthetic.techniques.retrieve'], ctx);
 assertEvidence(techniques);
 assert.ok(techniques.output.result.length >= 1);
 assert.ok(techniques.output.result.every(t => ['surface', 'particles'].includes(t.requires)));
});

test('particles family: recipe verdict, checkpoint continuity, organic pure', async () => {
 const p = createIAMotionCapabilityPackage(host());
 const recipe = await p.executors['particles.recipe.compile'](inputs['particles.recipe.compile'], ctx);
 assertEvidence(recipe);
 assert.equal(recipe.output.result.ok, true);
 assert.equal(recipe.output.result.renderer, 'canvas2d');
 const unknown = await p.executors['particles.recipe.compile']({ ...ref, recipeId: 'nope' }, ctx);
 assert.equal(unknown.output.result.ok, false);
 const sim = await p.executors['particles.field.simulate'](inputs['particles.field.simulate'], ctx);
 assertEvidence(sim);
 assert.equal(sim.output.result.tick, 10);
 assert.ok(sim.output.result.particles.length > 0);
 const continued = await createIAMotionCapabilityPackage(host({}, {
  'particles.field.simulate': { specification: { field: resources['particles.field.simulate'].specification.field, checkpoint: sim.output.result.checkpoint } },
 })).executors['particles.field.simulate']({ ...ref, ticks: 5 }, ctx);
 assert.equal(continued.output.result.tick, 15);
 const frozen = await createIAMotionCapabilityPackage(host({}, {
  'particles.field.simulate': { reducedMotion: true },
 })).executors['particles.field.simulate']({ ...ref, ticks: 10 }, ctx);
 assert.equal(frozen.output.result.tick, 0);
 const organic = await p.executors['particles.organic.field'](inputs['particles.organic.field'], ctx);
 assertEvidence(organic);
 assert.equal(organic.output.result.positions.length, 36);
 const again = await p.executors['particles.organic.field'](inputs['particles.organic.field'], ctx);
 assert.deepEqual(again.output.result.positions, organic.output.result.positions);
});

test('graphics family: layout measure, text, data, editorial, analytics', async () => {
 const p = createIAMotionCapabilityPackage(host());
 const layout = await p.executors['graphics.layout.resolve'](ref, ctx);
 assertEvidence(layout);
 assert.equal(layout.output.result.ok, true);
 assert.equal(layout.output.result.layers[0].bounds.width, 220);
 const prepared = await p.executors['graphics.text.prepare'](ref, ctx);
 assert.equal(prepared.output.result.ok, true);
 assert.equal(prepared.output.result.graphemes.length, 4);
 const bars = await p.executors['graphics.data.bars'](ref, ctx);
 assertEvidence(bars);
 assert.deepEqual(bars.output.result.marks.map(m => m.proportion), [.5, 1]);
 const compiled = await p.executors['editorial.compile'](ref, ctx);
 assert.deepEqual(compiled.output.result.groups, ['Hola', ' mundo']);
 const sampled = await p.executors['editorial.sample'](inputs['editorial.sample'], ctx);
 assert.ok(sampled.output.result.every(g => g.opacity === 1));
 const sculpture = await p.executors['analytics.sculpture.prepare'](ref, ctx);
 assertEvidence(sculpture);
 assert.deepEqual(sculpture.output.result.marks.map(m => m.height), [1.5, 3]);
 // Scope denial throws, never empty data.
 for (const id of ['graphics.data.bars', 'analytics.sculpture.prepare']) {
  const denied = createIAMotionCapabilityPackage(host({}, { [id]: { authorizedScopes: new Set() } }));
  await assert.rejects(denied.executors[id](ref, ctx), /IAMOTION_ENGINE_DENIED/);
 }
});

test('materials/spatial family: surface, ambient, view, camera, tiles', async () => {
 const p = createIAMotionCapabilityPackage(host());
 const surface = await p.executors['surface.resolve'](inputs['surface.resolve'], ctx);
 assertEvidence(surface);
 assert.ok(surface.output.result.pose.blurPx > 0);
 assert.match(surface.output.result.css['--ag-motion-blur'], /px$/);
 const ambient = await p.executors['ambient.sample'](inputs['ambient.sample'], ctx);
 assertEvidence(ambient);
 assert.match(ambient.output.result.css, /radial-gradient/);
 const view = await p.executors['spatial.view.compile'](ref, ctx);
 assertEvidence(view);
 assert.equal(view.output.result.positions.length, 2);
 const camera = await p.executors['spatial.camera.navigate'](inputs['spatial.camera.navigate'], ctx);
 assertEvidence(camera);
 assert.ok(camera.output.result.pose.distance > 7);
 assert.ok(camera.output.result.pose.distance < camera.output.result.bookmark.distance + 40);
 const tiles = await p.executors['spatial.tiles.layout'](inputs['spatial.tiles.layout'], ctx);
 assertEvidence(tiles);
 assert.equal(tiles.output.result.poses.length, 2);
 assert.ok(tiles.output.result.poses[0].width > 100);
});

test('assets/blender family: retrieve lexical+hybrid, brief, rag, recipes', async () => {
 const p = createIAMotionCapabilityPackage(host());
 const hits = await p.executors['assets.retrieve.scoped'](inputs['assets.retrieve.scoped'], ctx);
 assertEvidence(hits);
 assert.equal(hits.output.result.mode, 'lexical');
 assert.equal(hits.output.result.hits[0].card.id, 'rag:aaa');
 const hybrid = await createIAMotionCapabilityPackage(host({}, {
  'assets.retrieve.scoped': { specification: { cards: [card], scope: 'demo', locale: 'es', hybrid: { vectors: [{ cardId: 'rag:aaa', scope: 'demo', modelId: 'm', modelVersion: '1', values: [1, 0] }], model: { modelId: 'm', modelVersion: '1', dimension: 2 }, queryVector: { modelId: 'm', modelVersion: '1', values: [1, 0] } } } },
 })).executors['assets.retrieve.scoped'](inputs['assets.retrieve.scoped'], ctx);
 assert.equal(hybrid.output.result.mode, 'hybrid');
 assert.equal(hybrid.output.result.hits[0].card.id, 'rag:aaa');
 const brief = await p.executors['assets.brief.build'](inputs['assets.brief.build'], ctx);
 assertEvidence(brief);
 assert.equal(brief.output.result.status, 'ready');
 assert.deepEqual(brief.output.result.approvedAssetIds, ['b'.repeat(64)]);
 const rag = await p.executors['assets.rag.compile'](ref, ctx);
 assertEvidence(rag);
 assert.equal(rag.output.result.ok, true);
 assert.equal(rag.output.result.cards.length, 1);
 const recipe = await p.executors['blender.recipe.validate'](ref, ctx);
 assertEvidence(recipe);
 assert.equal(recipe.output.result.ok, true);
 const unauthorized = await createIAMotionCapabilityPackage(host({}, {
  'blender.recipe.validate': { specification: { ...resources['blender.recipe.validate'].specification, authorizedAssets: [] } },
 })).executors['blender.recipe.validate'](ref, ctx);
 assert.equal(unauthorized.output.result.ok, false);
 assert.equal(unauthorized.output.result.code, 'RECIPE_ASSET_UNAUTHORIZED');
 const sculpture = await p.executors['blender.sculpture.compile'](ref, ctx);
 assertEvidence(sculpture);
 assert.equal(sculpture.output.result.id, 'ceramic-calendar');
 for (const id of ['assets.retrieve.scoped', 'assets.brief.build', 'assets.rag.compile']) {
  const denied = createIAMotionCapabilityPackage(host({}, { [id]: { authorizedScopes: new Set() } }));
  await assert.rejects(denied.executors[id](inputs[id], ctx), /IAMOTION_ENGINE_DENIED/);
 }
});

test('no engines port denies all 23 closed; wrong identity and revocation deny', async () => {
 const noPort = createIAMotionCapabilityPackage(host({ engines: undefined }));
 for (const id of engineIds) {
  await assert.rejects(noPort.executors[id](inputs[id], ctx), /IAMOTION_ENGINE_PORT_UNAVAILABLE/, id);
 }
 // One wrong-identity probe per family.
 for (const id of ['motion.behavior.sample', 'particles.field.simulate', 'graphics.data.bars', 'surface.resolve', 'assets.retrieve.scoped']) {
  const bad = createIAMotionCapabilityPackage(host({}, { [id]: { tenantId: 'other' } }));
  await assert.rejects(bad.executors[id](inputs[id], ctx), /IAMOTION_RESOURCE_DENIED/, id);
 }
 let calls = 0;
 const revoked = createIAMotionCapabilityPackage(host({
  engines: { resolveEngine: host().engines.resolveEngine, currentEngine: async () => ++calls === 1 },
 }));
 await assert.rejects(revoked.executors['ambient.sample'](inputs['ambient.sample'], ctx), /IAMOTION_RESOURCE_REVOKED/);
 // Caller cannot inject specification/policy: refs-only strict inputs.
 const p = createIAMotionCapabilityPackage(host());
 await assert.rejects(p.executors['ambient.sample']({ ...inputs['ambient.sample'], specification: ambientField }, ctx));
 await assert.rejects(p.executors['graphics.data.bars']({ ...ref, scope: 'demo' }, ctx));
 await assert.rejects(p.executors['motion.behavior.sample'](inputs['motion.behavior.sample'], { ...ctx, tenantId: '' }), /IAMOTION_PRINCIPAL_REQUIRED/);
});
