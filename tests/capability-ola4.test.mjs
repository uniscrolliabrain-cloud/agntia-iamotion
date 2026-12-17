import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
 createIAMotionCapabilityPackage, buildMotionPackageManifest,
 capabilityRegistry, motionFilterCatalog, motionFilterById,
 applyMotionFilterNode, frameChecksum, declaredFilters,
} from '../dist/index.js';
import { buildReferenceFrames } from './fixtures/filter-reference.mjs';

// Ola 4: 200-filter catalog, 154 implemented on pure RGBA frames,
// 46 declared with adapter+reason; filter.apply/chain/preview governed.
const { frame, secondary, history, ctx: runCtx } = buildReferenceFrames();
const checksums = JSON.parse(
 readFileSync(new URL('./fixtures/filter-checksums.json', import.meta.url), 'utf8')).checksums;
const implemented = motionFilterCatalog.filter(d => d.status === 'implemented-frame');
const declared = motionFilterCatalog.filter(d => d.status === 'declared');
const ctx = { tenantId: 'tenant-a', actorId: 'actor-a', idempotencyKey: 'claim-a', signal: new AbortController().signal };
const ref = { resourceId: 'filter-1', revision: 'r1' };
const frameSpec = f => ({ width: f.width, height: f.height, data: Array.from(f.data) });

function host(specOverrides = {}, policy = {}, overrides = {}) {
 return {
  resolveAsset: async () => undefined, current: async () => true,
  resolveVisual: async () => undefined, currentVisual: async () => true,
  filters: {
   resolveFilter: async (c, id, r) => ({
    tenantId: c.tenantId, actorId: c.actorId, ...r, capabilityId: id,
    reducedMotion: false,
    specification: {
     schemaVersion: 1,
     nodes: [{ nodeId: 'n1', filterId: 'FX-182' }],
     frame: frameSpec(frame), secondaryFrame: frameSpec(secondary),
     historyFrames: history.map(frameSpec),
     events: runCtx.events, audio: runCtx.audio,
     ...specOverrides,
    },
    policy,
   }),
   currentFilter: async () => true,
  },
  ...overrides,
 };
}

test('catalog: 200 typed filters, 154 implemented-frame, 46 declared with reason', () => {
 assert.equal(motionFilterCatalog.length, 200);
 assert.equal(implemented.length, 154);
 assert.equal(declared.length, 46);
 assert.equal(Object.keys(declaredFilters).length, 46);
 const perFamily = {};
 for (const d of motionFilterCatalog) {
  perFamily[d.familyIndex] ??= [0, 0];
  perFamily[d.familyIndex][1]++;
  if (d.status === 'implemented-frame') perFamily[d.familyIndex][0]++;
  assert.equal(d.version, '1.0.0');
  assert.ok(d.inputs.length >= 1 && d.outputs.length >= 1, d.id);
  assert.ok(d.parameters.length >= 1, d.id);
  for (const p of d.parameters) {
   assert.ok(p.type && p.unit && p.default !== undefined, d.id + ':' + p.name);
   if (p.type === 'number' || p.type === 'integer') assert.ok(p.min < p.max, d.id);
  }
  assert.equal(d.common.seed, true);
  assert.equal(d.common.reducedMotion, 'freeze-time');
  assert.equal(d.common.antiFlash, 'luminance-delta-cap');
  if (d.status === 'declared') {
   assert.ok(d.pendingReason && d.adapter !== 'frame-js', d.id);
   assert.equal(d.perf.costClass, 0, d.id);
  } else {
   assert.equal(d.adapter, 'frame-js', d.id);
   assert.ok(d.perf.costClass >= 1, d.id);
  }
 }
 assert.deepEqual(Object.values(perFamily),
  [[6, 20], [19, 20], [18, 20], [16, 20], [19, 20],
   [8, 20], [19, 20], [14, 20], [16, 20], [19, 20]]);
});

test('every implemented filter matches its reference-frame checksum (seed 42)', () => {
 assert.equal(Object.keys(checksums).length, 154);
 for (const def of implemented) {
  const out = applyMotionFilterNode(def, { nodeId: 'n', filterId: def.id },
   frame, undefined, runCtx);
  assert.equal(frameChecksum(out), checksums[def.id], def.id);
  assert.notEqual(checksums[def.id], frameChecksum(frame), def.id + ' must change fixture');
 }
});

test('parameter extremes (min/max, intensity 0/1) never crash or resize', () => {
 for (const def of implemented) {
  for (const extreme of ['min', 'max']) {
   const params = {};
   for (const p of def.parameters) {
    params[p.name] = p.type === 'enum'
     ? p.options[extreme === 'min' ? 0 : p.options.length - 1]
     : p.type === 'color' ? '#ff0000'
     : p.type === 'boolean' ? extreme === 'max'
     : extreme === 'min' ? p.min : p.max;
   }
   const out = applyMotionFilterNode(def,
    { nodeId: 'n', filterId: def.id, intensity: extreme === 'min' ? 0 : 1, params },
    frame, undefined, runCtx);
   assert.equal(out.width, frame.width, def.id);
   assert.equal(out.data.length, frame.data.length, def.id);
  }
 }
});

test('chain combination per family through filter.chain', async () => {
 for (let family = 1; family <= 10; family++) {
  const pair = implemented.filter(d => d.familyIndex === family).slice(0, 2);
  const p = createIAMotionCapabilityPackage(host({
   nodes: pair.map((d, i) => ({ nodeId: 'n' + i, filterId: d.id })),
  }));
  const r = await p.executors['filter.chain']({ ...ref, seed: 42, timeMs: 500 }, ctx);
  assert.equal(r.outcome, 'confirmed', 'family ' + family);
  assert.deepEqual(r.output.result.filterIds, pair.map(d => d.id));
  assert.equal(r.output.result.nodeChecksums.length, 2);
  assert.match(r.output.result.checksum, /^fnv1a64:[0-9a-f]{16}$/);
  assert.equal(r.output.evidence.metrics.nodes, 2);
 }
});

test('manifest/registry close at 45 (alpha.4), status reports filters port', async () => {
 const m = buildMotionPackageManifest();
 assert.equal(m.version, '0.0.1-alpha.4');
 assert.equal(m.capabilities.length, 45);
 assert.deepEqual(capabilityRegistry.map(c => c.id).sort(),
  m.capabilities.map(c => c.id).sort());
 for (const id of ['filter.apply', 'filter.chain', 'filter.preview']) {
  const cap = m.capabilities.find(c => c.id === id);
  assert.ok(cap, id);
  assert.equal(cap.inputs.seed.required, false, id);
  assert.match(cap.preconditions[0], /filters port/, id);
 }
 const p = createIAMotionCapabilityPackage(host());
 assert.deepEqual(Object.keys(p.executors).sort(), m.capabilities.map(c => c.id).sort());
 const status = await p.executors['motion.status']({}, ctx);
 assert.equal(status.output.result.counts.operations, 45);
 assert.equal(status.output.result.hostPorts.filters, true);
});

test('filter.apply happy path: evidence, checksum, anti-flash fields', async () => {
 const p = createIAMotionCapabilityPackage(host());
 const r = await p.executors['filter.apply']({ ...ref, seed: 42, timeMs: 500 }, ctx);
 assert.equal(r.outcome, 'confirmed');
 assert.equal(r.output.result.frame.data.length, 32 * 24 * 4);
 assert.equal(r.output.evidence.seed, '42');
 assert.match(r.output.evidence.specDigest, /^fnv1a64:/);
 assert.ok(r.output.evidence.metrics.costUnits > 0);
 assert.ok(r.output.result.antiFlash.luminanceDelta <= 0.35 + 1e-9);
});

test('filter.preview downscales and keeps validation', async () => {
 const big = { width: 64, height: 48, data: Array.from({ length: 64 * 48 * 4 }, (_, i) => i % 4 === 3 ? 255 : (i * 7) % 256) };
 const p = createIAMotionCapabilityPackage(host({ frame: big, secondaryFrame: undefined, historyFrames: undefined }));
 const r = await p.executors['filter.preview']({ ...ref, maxDimension: 16, timeMs: 500 }, ctx);
 assert.equal(r.output.result.frame.width, 16);
 assert.equal(r.output.result.frame.height, 12);
 assert.equal(r.output.result.previewScale, 0.25);
});

test('declared filters deny closed with adapter, never faked', async () => {
 for (const id of ['FX-001', 'FX-023', 'FX-101', 'FX-187']) {
  const p = createIAMotionCapabilityPackage(host({
   nodes: [{ nodeId: 'n1', filterId: id }],
  }));
  await assert.rejects(p.executors['filter.apply']({ ...ref }, ctx),
   new RegExp('IAMOTION_FILTER_NOT_IMPLEMENTED:' + id));
 }
});

test('no filters port denies closed; identity and revocation enforced', async () => {
 const noPort = createIAMotionCapabilityPackage(host({}, {}, { filters: undefined }));
 await assert.rejects(noPort.executors['filter.apply']({ ...ref }, ctx),
  /IAMOTION_FILTER_PORT_UNAVAILABLE/);
 const wrongTenant = createIAMotionCapabilityPackage(host({}, {}, {
  filters: {
   resolveFilter: async (c, id, r) => ({
    tenantId: 'other', actorId: c.actorId, ...r, capabilityId: id,
    reducedMotion: false,
    specification: { schemaVersion: 1, nodes: [{ nodeId: 'n', filterId: 'FX-182' }], frame: frameSpec(frame) },
    policy: {},
   }),
   currentFilter: async () => true,
  },
 }));
 await assert.rejects(wrongTenant.executors['filter.apply']({ ...ref }, ctx),
  /IAMOTION_RESOURCE_DENIED/);
 let calls = 0;
 const revoked = createIAMotionCapabilityPackage(host({}, {}, {
  filters: {
   resolveFilter: host().filters.resolveFilter,
   currentFilter: async () => ++calls === 1,
  },
 }));
 await assert.rejects(revoked.executors['filter.apply']({ ...ref }, ctx),
  /IAMOTION_RESOURCE_REVOKED/);
});

test('signal compatibility: history/event/audio/secondary must be supplied', async () => {
 const noSignals = { secondaryFrame: undefined, historyFrames: undefined, events: undefined, audio: undefined };
 for (const [id, signal] of [['FX-080', 'history'], ['FX-121', 'event'],
  ['FX-131', 'audio'], ['FX-073', 'secondary-frame']]) {
  const p = createIAMotionCapabilityPackage(host({
   ...noSignals, nodes: [{ nodeId: 'n1', filterId: id }],
  }));
  await assert.rejects(p.executors['filter.apply']({ ...ref }, ctx),
   new RegExp('IAMOTION_FILTER_SIGNAL_UNAVAILABLE:' + id + ':' + signal));
 }
});

test('budgets and graph validation fail closed', async () => {
 const chain = nodes => host({ nodes });
 const two = [{ nodeId: 'a', filterId: 'FX-182' }, { nodeId: 'b', filterId: 'FX-183' }];
 await assert.rejects(
  createIAMotionCapabilityPackage(host({ nodes: two }, { maxNodes: 1 }))
   .executors['filter.chain']({ ...ref }, ctx), /IAMOTION_FILTER_NODE_BUDGET/);
 await assert.rejects(
  createIAMotionCapabilityPackage(host({ nodes: two }, { maxMemoryBytes: 1024 }))
   .executors['filter.chain']({ ...ref }, ctx), /IAMOTION_FILTER_MEMORY_BUDGET/);
 await assert.rejects(
  createIAMotionCapabilityPackage(host({ nodes: two }, { maxCostUnits: 10 }))
   .executors['filter.chain']({ ...ref }, ctx), /IAMOTION_FILTER_PERF_BUDGET/);
 await assert.rejects(
  createIAMotionCapabilityPackage(host({}, { maxPixels: 100 }))
   .executors['filter.apply']({ ...ref }, ctx), /IAMOTION_FILTER_PIXEL_BUDGET/);
 await assert.rejects(
  createIAMotionCapabilityPackage(host({}, { allowedFilterIds: ['FX-183'] }))
   .executors['filter.apply']({ ...ref }, ctx), /IAMOTION_FILTER_DENIED:FX-182/);
 await assert.rejects(
  createIAMotionCapabilityPackage(chain([
   { nodeId: 'a', filterId: 'FX-182', inputs: ['b'] },
   { nodeId: 'b', filterId: 'FX-183' }]))
   .executors['filter.chain']({ ...ref }, ctx), /IAMOTION_FILTER_GRAPH_EDGE/);
 await assert.rejects(
  createIAMotionCapabilityPackage(chain(two))
   .executors['filter.apply']({ ...ref }, ctx),
  /IAMOTION_FILTER_GRAPH_SINGLE_NODE_REQUIRED/);
 await assert.rejects(
  createIAMotionCapabilityPackage(host({
   nodes: [{ nodeId: 'n', filterId: 'FX-182', params: { nope: 1 } }] }))
   .executors['filter.apply']({ ...ref }, ctx), /IAMOTION_FILTER_PARAM_UNKNOWN/);
 await assert.rejects(
  createIAMotionCapabilityPackage(host({
   nodes: [{ nodeId: 'n', filterId: 'FX-182', params: { distancia: 99 } }] }))
   .executors['filter.apply']({ ...ref }, ctx), /IAMOTION_FILTER_PARAM_RANGE/);
});

test('anti-flash cap blends back; reduced motion freezes time', async () => {
 const p = createIAMotionCapabilityPackage(host(
  { nodes: [{ nodeId: 'n', filterId: 'FX-200' }] },
  { maxLuminanceDelta: 0.02 }));
 const r = await p.executors['filter.apply']({ ...ref, timeMs: 500 }, ctx);
 assert.ok(r.output.result.antiFlash.blendBack > 0);
 assert.ok(r.output.result.antiFlash.luminanceDelta > 0.02);
 const def = motionFilterById.get('FX-046');
 const frozen = { ...runCtx, reducedMotion: true };
 const a = applyMotionFilterNode(def, { nodeId: 'n', filterId: def.id },
  frame, undefined, { ...frozen, timeMs: 0 });
 const b = applyMotionFilterNode(def, { nodeId: 'n', filterId: def.id },
  frame, undefined, { ...frozen, timeMs: 9000 });
 assert.equal(frameChecksum(a), frameChecksum(b));
});

test('mask/blend/mix and linear+premultiplied boundary declarations', async () => {
 const masked = createIAMotionCapabilityPackage(host({
  nodes: [{ nodeId: 'n', filterId: 'FX-194', mix: 0.5, blendMode: 'screen', maskKind: 'luminance' }],
 }));
 const r = await masked.executors['filter.apply']({ ...ref, timeMs: 500 }, ctx);
 assert.equal(r.outcome, 'confirmed');
 const linear = createIAMotionCapabilityPackage(host({
  frame: { ...frameSpec(frame), colorSpace: 'linear', alpha: 'premultiplied' },
  nodes: [{ nodeId: 'n', filterId: 'FX-192', enabled: false }],
 }));
 const r2 = await linear.executors['filter.apply']({ ...ref, timeMs: 500 }, ctx);
 assert.equal(r2.output.result.frame.colorSpace, 'linear');
 assert.equal(r2.output.result.frame.alpha, 'premultiplied');
 assert.equal(r2.output.result.frame.data.length, 32 * 24 * 4);
});
