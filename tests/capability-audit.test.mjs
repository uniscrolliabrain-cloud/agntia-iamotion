import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as sdk from '../dist/index.js';
import { auditCapabilities } from '../scripts/capability-audit.mjs';

// Ola 5: the audit must be able to FAIL. Real inputs pass (warnings only:
// implemented maturity without recorded evidence refs); manipulated
// registries in memory and via a temp file must produce errors and a
// non-zero CLI exit.
const root = process.cwd();
const manifest = sdk.buildMotionPackageManifest();
const { executors } = sdk.createIAMotionCapabilityPackage({});
const readSource = (source) => {
  const path = resolve(root, source);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
};
const audit = (overrides = {}) => auditCapabilities({
  registry: sdk.capabilityRegistry, manifest, executors,
  sdkExports: sdk, packageVersion: '0.0.1-alpha.4', readSource, root,
  ...overrides,
});
const codes = (report) => report.errors.map((e) => e.code);

test('real registry/manifest/executors/exports/disk agree at 45', () => {
  const report = audit();
  assert.equal(report.ok, true, JSON.stringify(report.errors));
  assert.deepEqual(report.counts, {
    registry: 45, manifest: 45, executors: 45,
    symbolsChecked: report.counts.symbolsChecked, errors: 0, warnings: 45,
  });
  assert.ok(report.counts.symbolsChecked >= 45);
  // Maturity without evidence is a warning, never silently certified.
  assert.ok(report.warnings.every((w) => w.code === 'MATURITY_WITHOUT_EVIDENCE'
    && w.maturity === 'implemented'));
});

test('manipulated registry in memory fails: missing, extra, duplicate', () => {
  const missing = audit({ registry: sdk.capabilityRegistry.slice(1) });
  assert.equal(missing.ok, false);
  // Dropped from the registry => extra in manifest/executors vs registry.
  assert.ok(missing.errors.some((e) => e.code === 'OPERATION_EXTRA'
    && e.id === sdk.capabilityRegistry[0].id && e.missingFrom === 'registry'));

  const extra = audit({
    registry: [...sdk.capabilityRegistry,
      { ...sdk.capabilityRegistry[0], id: 'motion.invented' }],
  });
  assert.equal(extra.ok, false);
  assert.ok(extra.errors.some((e) => e.code === 'OPERATION_MISSING' && e.id === 'motion.invented'));

  const duplicate = audit({
    registry: [...sdk.capabilityRegistry, sdk.capabilityRegistry[0]],
  });
  assert.equal(duplicate.ok, false);
  assert.ok(codes(duplicate).includes('ID_DUPLICATE'));
});

test('manipulated symbol/source/executor/manifest fails', () => {
  const bogusSymbol = sdk.capabilityRegistry.map((c, i) =>
    i === 0 ? { ...c, symbol: 'noSuchExportedSymbol' } : c);
  const r1 = audit({ registry: bogusSymbol });
  assert.equal(r1.ok, false);
  assert.ok(codes(r1).includes('SYMBOL_NOT_EXPORTED'));
  assert.ok(codes(r1).includes('SYMBOL_NOT_IN_SOURCE'));

  const bogusSource = sdk.capabilityRegistry.map((c, i) =>
    i === 0 ? { ...c, source: 'src/sdk/does-not-exist.ts' } : c);
  const r2 = audit({ registry: bogusSource });
  assert.equal(r2.ok, false);
  assert.ok(codes(r2).includes('SOURCE_MISSING_ON_DISK'));

  const escaping = sdk.capabilityRegistry.map((c, i) =>
    i === 0 ? { ...c, source: '../outside.ts' } : c);
  assert.ok(codes(audit({ registry: escaping })).includes('SOURCE_PATH_INVALID'));

  const extraExecutor = audit({ executors: { ...executors, 'motion.invented': async () => {} } });
  assert.equal(extraExecutor.ok, false);
  assert.ok(extraExecutor.errors.some((e) => e.id === 'motion.invented'));

  const { 'motion.status': _dropped, ...missingExecutor } = executors;
  assert.equal(audit({ executors: missingExecutor }).ok, false);

  const badVersion = audit({ packageVersion: '9.9.9' });
  assert.ok(codes(badVersion).includes('VERSION_MISMATCH'));

  const brokenContract = audit({
    manifest: { ...manifest, capabilities: manifest.capabilities.map((c, i) =>
      i === 0 ? { ...c, outputs: { result: {} } } : c) },
  });
  assert.ok(codes(brokenContract).includes('CONTRACT_INCOMPLETE'));
});

test('evidence refs silence the maturity warning; designed needs none', () => {
  const withEvidence = sdk.capabilityRegistry.map((c) => ({ ...c, evidence: ['tests/capability-audit.test.mjs'] }));
  assert.equal(audit({ registry: withEvidence }).counts.warnings, 0);
  const designed = sdk.capabilityRegistry.map((c) => ({ ...c, maturity: 'designed' }));
  assert.equal(audit({ registry: designed }).counts.warnings, 0);
});

test('CLI: real audit exits 0, temp manipulated registry exits non-zero', () => {
  const okRun = spawnSync(process.execPath, ['scripts/capability-audit.mjs'],
    { cwd: root, encoding: 'utf8' });
  assert.equal(okRun.status, 0, okRun.stderr);
  const okReport = JSON.parse(okRun.stdout);
  assert.equal(okReport.ok, true);
  assert.equal(okReport.counts.registry, 45);

  const dir = mkdtempSync(join(tmpdir(), 'iamotion-audit-'));
  try {
    const file = join(dir, 'registry.json');
    const manipulated = sdk.capabilityRegistry
      .filter((c) => c.id !== 'filter.chain')
      .map((c) => c.id === 'motion.status' ? { ...c, symbol: 'inventedSymbol' } : c);
    writeFileSync(file, JSON.stringify(manipulated));
    const badRun = spawnSync(process.execPath,
      ['scripts/capability-audit.mjs', '--registry', file],
      { cwd: root, encoding: 'utf8' });
    assert.notEqual(badRun.status, 0);
    const badReport = JSON.parse(badRun.stdout);
    assert.equal(badReport.ok, false);
    assert.ok(badReport.errors.some((e) => e.id === 'filter.chain'));
    assert.ok(badReport.errors.some((e) => e.code === 'SYMBOL_NOT_EXPORTED'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
