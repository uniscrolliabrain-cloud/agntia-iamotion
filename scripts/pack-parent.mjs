import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

const run = (cmd, args, cwd = process.cwd()) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const root = process.cwd();
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
if (pkg.name !== '@agntia/motion' || !pkg.version) throw Error('PACKAGE_IDENTITY_INVALID');
const revision = run('git', ['rev-parse', 'HEAD']);
if (run('git', ['status', '--porcelain', '--untracked-files=normal'])) throw Error('SOURCE_NOT_CLEAN');
const temp = mkdtempSync(join(tmpdir(), 'iamotion-pack-'));
try {
  run('pnpm', ['build']);
  run('pnpm', ['test']);
  run('pnpm', ['pack', '--pack-destination', temp]);
  const archives = readdirSync(temp).filter(name => name.endsWith('.tgz'));
  if (archives.length !== 1) throw Error('PACKAGE_ARCHIVE_INVALID');
  const bytes = readFileSync(join(temp, archives[0]));
  const consumer = join(temp, 'consumer');
  mkdirSync(consumer);
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({private:true,type:'module'}));
  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', join(temp, archives[0])], consumer);
  run(process.execPath, ['--input-type=module', '-e', "import { BehaviorSpecSchema, composeBehaviors, sampleBehaviorTimeline } from '@agntia/motion'; if (!BehaviorSpecSchema || typeof composeBehaviors !== 'function' || typeof sampleBehaviorTimeline !== 'function') throw Error('EXPORT_MISSING')"], consumer);
  const out = resolve(root, process.argv[2] ?? '../iamotion-release');
  mkdirSync(out, { recursive: true });
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  writeFileSync(join(out, archives[0]), bytes, {flag:'wx'});
  writeFileSync(join(out, 'iamotion-release.json'), JSON.stringify({schemaVersion:1, packageName:pkg.name, version:pkg.version, sourceRevision:revision, artifact:archives[0], sha256, phase:1}, null, 2)+'\n', {flag:'wx'});
  console.log(JSON.stringify({out, sha256, revision}));
} finally {
  rmSync(temp, {recursive:true,force:true});
}
