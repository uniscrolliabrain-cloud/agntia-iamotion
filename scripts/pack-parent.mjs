// Pack the parent-consumable tarball and prove it in a throwaway consumer.
//
// Default (release) mode: requires a CLEAN git tree and a destination
// outside the repo; sourceRevision is the exact HEAD.
//
// Campaign mode (--allow-working-tree): the olas 0-5 working tree is dirty
// BY DESIGN (uncommitted campaign work the parent must vendor before any
// commit exists). This mode does not pretend otherwise: sourceRevision is
// "<shortHEAD>+working-tree", baseRevision is the full HEAD, and the
// release JSON records a workingTreeDigest over `git status`, the tracked
// diff and every untracked file's contents (excluding release/, dist/ and
// node_modules/), plus the dirty path list. The destination may then be
// the in-repo release/ directory and its files are overwritten in place.
//
// Either mode: install (frozen lockfile, --ignore-scripts), clean build,
// typecheck, capability audit (must pass), full test suite (counts
// parsed), Living Skill generation, pnpm pack, then a real npm consumer
// install of the tarball running scripts/consume-parent.mjs, which must
// execute every manifest operation (confirmed or expected-denied).
//
// --skip-install (campaign mode only): dependencies are already installed
// in the clone (--ignore-scripts) and the sandbox filesystem rejects the
// chown pnpm install performs on node_modules; the release JSON records
// installSkipped instead of pretending a fresh install happened. The
// consumer install of the tarball is never skipped.
// pnpm binary: $IAMOTION_PNPM_BIN or `pnpm` on PATH.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync, readdirSync, existsSync, renameSync, realpathSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname, relative } from 'node:path';

const run = (cmd, args, cwd = process.cwd()) =>
  execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 }).trim();
const runBuffer = (cmd, args, cwd = process.cwd()) =>
  execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const pnpm = process.env.IAMOTION_PNPM_BIN || 'pnpm';
const pnpmArgs = args => ['--config.verify-deps-before-run=false', ...args];

const argv = process.argv.slice(2);
const campaign = argv.includes('--allow-working-tree');
const skipInstall = argv.includes('--skip-install');
if (skipInstall && !campaign) throw Error('SKIP_INSTALL_REQUIRES_CAMPAIGN');
const positional = argv.filter(a => !a.startsWith('--'));
if (positional.length > 1) throw Error('RELEASE_ARGUMENTS_INVALID');
const root = realpathSync(process.cwd());
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
if (pkg.name !== '@agntia/motion' || !pkg.version) throw Error('PACKAGE_IDENTITY_INVALID');
const revision = run('git', ['rev-parse', 'HEAD']);

// Dirty state, excluding the release output itself so re-packing into
// release/ does not change its own provenance digest.
const statusLines = () => run('git', ['status', '--porcelain', '--untracked-files=normal'])
  .split('\n').filter(Boolean)
  .filter(line => !line.slice(3).startsWith('release/'));
const initialStatus = statusLines();
if (!campaign && initialStatus.length) throw Error('SOURCE_NOT_CLEAN');
if (campaign && !initialStatus.length) {
  // Flag is explicit; a clean tree under it is still recorded honestly.
  console.error('warning: --allow-working-tree with a clean tree');
}
function workingTreeDigest() {
  const hash = createHash('sha256');
  hash.update(initialStatus.join('\n'));
  hash.update(runBuffer('git', ['diff', 'HEAD', '--binary', '--', '.', ':(exclude)release']));
  for (const line of initialStatus) {
    if (!line.startsWith('?? ')) continue;
    const path = line.slice(3);
    if (path.startsWith('dist/') || path.startsWith('node_modules/')) continue;
    const abs = join(root, path);
    if (existsSync(abs) && statSync(abs).isFile()) {
      hash.update('\0' + path + '\0');
      hash.update(readFileSync(abs));
    }
  }
  return hash.digest('hex');
}

const out = resolve(root, positional[0] ?? (campaign ? 'release' : '../iamotion-release'));
mkdirSync(dirname(out), { recursive: true });
const parent = realpathSync(dirname(out));
const outInsideRoot = out === root || out.startsWith(root + '/');
if (campaign) {
  // In-repo output is only the release/ directory, never the source tree.
  if (outInsideRoot && relative(root, out) !== 'release') throw Error('RELEASE_DESTINATION_INVALID');
} else if (parent === root || parent.startsWith(root + '/') || existsSync(out)) {
  throw Error('RELEASE_DESTINATION_INVALID');
}

const temp = mkdtempSync(join(tmpdir(), 'iamotion-pack-'));
let stage;
try {
  if (skipInstall) {
    for (const dep of ['typescript', ...Object.keys(pkg.dependencies)]) {
      if (!existsSync(join(root, 'node_modules', dep, 'package.json'))) {
        throw Error('SKIP_INSTALL_DEPS_MISSING ' + dep);
      }
    }
  } else {
    run(pnpm, pnpmArgs(['install', '--frozen-lockfile', '--ignore-scripts']));
  }
  rmSync(join(root, 'dist'), { recursive: true, force: true });
  run(pnpm, pnpmArgs(['run', 'build']));
  run(pnpm, pnpmArgs(['run', 'typecheck']));
  const audit = JSON.parse(run(process.execPath, ['scripts/capability-audit.mjs']));
  if (!audit.ok) throw Error('CAPABILITY_AUDIT_FAILED');
  const tap = run(process.execPath, ['--test', '--test-isolation=none', '--test-reporter=tap']);
  const tests = {
    pass: Number(tap.match(/^# pass (\d+)$/m)?.[1] ?? NaN),
    fail: Number(tap.match(/^# fail (\d+)$/m)?.[1] ?? NaN),
  };
  if (!Number.isInteger(tests.pass) || tests.fail !== 0) throw Error('TEST_SUITE_FAILED');
  run(pnpm, pnpmArgs(['run', 'build:knowledge']));
  run(pnpm, pnpmArgs(['pack', '--pack-destination', temp]));
  const archives = readdirSync(temp).filter(n => n.endsWith('.tgz'));
  if (archives.length !== 1) throw Error('PACKAGE_ARCHIVE_INVALID');
  const artifact = archives[0], bytes = readFileSync(join(temp, artifact));
  const consumer = join(temp, 'consumer'); mkdirSync(consumer);
  // Pin direct runtime dependencies to the versions in the source lockfile.
  // The generated consumer lock is retained and replayed; it is not the parent's lock.
  const lock = readFileSync('pnpm-lock.yaml', 'utf8');
  const dependencies = {};
  for (const name of Object.keys(pkg.dependencies)) {
    const lines = lock.split('\n'), i = lines.findIndex(l => l === '      ' + name + ':');
    const match = i >= 0 && lines[i + 2]?.match(/^        version: ([0-9]+\.[0-9]+\.[0-9]+)$/);
    if (!match) throw Error('RUNTIME_DEPENDENCY_PIN_MISSING ' + name);
    dependencies[name] = match[1];
  }
  writeFileSync(join(consumer, 'package.json'),
    JSON.stringify({ private: true, type: 'module', dependencies: { ...dependencies, [pkg.name]: 'file:../' + artifact } }));
  run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], consumer);
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], consumer);
  writeFileSync(join(consumer, 'consume.mjs'), readFileSync(join(root, 'scripts/consume-parent.mjs'), 'utf8'));
  const evidence = JSON.parse(run(process.execPath, ['consume.mjs'], consumer));
  if (evidence.packageName !== pkg.name || evidence.version !== pkg.version) throw Error('CONSUMER_IDENTITY_MISMATCH');
  if (evidence.counts.uncovered !== 0
    || evidence.counts.executed !== evidence.counts.manifest
    || evidence.counts.confirmed + evidence.counts.deniedExpected !== evidence.counts.manifest) {
    throw Error('CONSUMER_COVERAGE_INCOMPLETE');
  }
  if (run('git', ['rev-parse', 'HEAD']) !== revision
    || statusLines().join('\n') !== initialStatus.join('\n')) throw Error('SOURCE_CHANGED');

  const consumerLock = readFileSync(join(consumer, 'package-lock.json'));
  const evidenceJson = JSON.stringify(evidence, null, 2) + '\n';
  const release = {
    schemaVersion: 2,
    packageName: pkg.name,
    version: pkg.version,
    origin: 'agntia-iamotion',
    sourceRevision: campaign ? revision.slice(0, 7) + '+working-tree' : revision,
    baseRevision: revision,
    campaignWorkingTree: campaign,
    installSkipped: skipInstall,
    ...(campaign ? {
      workingTreeDigest: workingTreeDigest(),
      dirtyPaths: initialStatus.map(line => line.slice(3)),
    } : {}),
    artifact,
    sha256: sha256(bytes),
    artifactDigest: sha256(bytes),
    manifestDigest: evidence.manifestDigest,
    contractDigests: evidence.contractDigests,
    consumerLockDigest: sha256(consumerLock),
    consumerEvidenceDigest: sha256(evidenceJson),
    counts: {
      capabilities: evidence.counts.manifest,
      probe: {
        executed: evidence.counts.executed,
        confirmed: evidence.counts.confirmed,
        deniedExpected: evidence.counts.deniedExpected,
        uncovered: evidence.counts.uncovered,
      },
      filters: evidence.counts.filters,
      audit: audit.counts,
      tests,
    },
    status: 'consumer-fixture-pass',
  };
  const files = {
    [artifact]: bytes,
    'consumer-lock.json': consumerLock,
    'consumer-evidence.json': evidenceJson,
    'iamotion-release.json': JSON.stringify(release, null, 2) + '\n',
  };
  if (campaign) {
    mkdirSync(out, { recursive: true });
    for (const [name, content] of Object.entries(files)) writeFileSync(join(out, name), content);
  } else {
    stage = mkdtempSync(join(parent, '.iamotion-release-'));
    for (const [name, content] of Object.entries(files)) writeFileSync(join(stage, name), content, { flag: 'wx' });
    if (existsSync(out)) throw Error('RELEASE_DESTINATION_EXISTS');
    renameSync(stage, out); stage = undefined;
  }
  console.log(JSON.stringify({
    out, artifact, sourceRevision: release.sourceRevision,
    artifactDigest: release.artifactDigest, manifestDigest: release.manifestDigest,
    counts: release.counts,
  }));
} finally {
  if (stage) rmSync(stage, { recursive: true, force: true });
  rmSync(temp, { recursive: true, force: true });
}
