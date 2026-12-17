// Capability audit (Ola 5): cross-checks the four views of the closed
// capability list against each other and against disk, and FAILS
// (exit != 0) on any divergence:
//
//   registry (capabilityRegistry)  vs  manifest (buildMotionPackageManifest)
//   vs  executors (createIAMotionCapabilityPackage)  vs  real SDK exports
//   vs  source files on disk (registry `source` + `symbol`).
//
// Rules:
// - operation missing or extra in any of registry/manifest/executors: ERROR
// - duplicate id in registry/manifest: ERROR
// - registry source file absent on disk, absolute, or escaping the repo: ERROR
// - registry symbol (composite symbols are '/'-joined, every part checked)
//   not exported as a function from the SDK entry, or not named in its
//   source file: ERROR
// - executor not a function, manifest contract missing id/version/inputs/
//   outputs.result/outputs.evidence/sideEffects: ERROR
// - manifest version != package.json version (when supplied): ERROR
// - maturity beyond 'designed' with no evidence refs: WARNING only.
//   Implemented is not certified and not active; the warning is the honest
//   state until evidence refs are recorded per capability.
//
// Usage: node scripts/capability-audit.mjs [--registry <file.json>]
//   Requires a built dist/ (pnpm build). --registry swaps the registry for
//   a JSON array (used by tests to prove the audit can fail); everything
//   else still comes from the real package.
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MATURITIES = ['designed', 'implemented', 'tested', 'certified'];

function idSet(entries, label, errors) {
  const ids = entries.map((e) => e?.id);
  const seen = new Set();
  for (const id of ids) {
    if (typeof id !== 'string' || !id) {
      errors.push({ code: 'ID_INVALID', label, id: String(id) });
    } else if (seen.has(id)) {
      errors.push({ code: 'ID_DUPLICATE', label, id });
    }
    seen.add(id);
  }
  return seen;
}

function diffSets(a, aLabel, b, bLabel, errors) {
  for (const id of a) {
    if (!b.has(id)) errors.push({ code: 'OPERATION_MISSING', id, presentIn: aLabel, missingFrom: bLabel });
  }
  for (const id of b) {
    if (!a.has(id)) errors.push({ code: 'OPERATION_EXTRA', id, presentIn: bLabel, missingFrom: aLabel });
  }
}

/**
 * Pure audit core; all inputs injectable so tests can manipulate the
 * registry/manifest/executors/exports in memory.
 * readSource(path) -> string|null (null = absent on disk).
 */
export function auditCapabilities({
  registry, manifest, executors, sdkExports,
  packageVersion = undefined, readSource = () => null, root = process.cwd(),
}) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(registry)) throw Error('AUDIT_REGISTRY_INVALID');
  if (!manifest || !Array.isArray(manifest.capabilities)) throw Error('AUDIT_MANIFEST_INVALID');
  if (!executors || typeof executors !== 'object') throw Error('AUDIT_EXECUTORS_INVALID');
  if (!sdkExports || typeof sdkExports !== 'object') throw Error('AUDIT_EXPORTS_INVALID');

  const registryIds = idSet(registry, 'registry', errors);
  const manifestIds = idSet(manifest.capabilities, 'manifest', errors);
  const executorIds = new Set(Object.keys(executors));
  diffSets(registryIds, 'registry', manifestIds, 'manifest', errors);
  diffSets(registryIds, 'registry', executorIds, 'executors', errors);
  diffSets(manifestIds, 'manifest', executorIds, 'executors', errors);

  if (packageVersion !== undefined && manifest.version !== packageVersion) {
    errors.push({ code: 'VERSION_MISMATCH', manifestVersion: manifest.version, packageVersion });
  }

  for (const [id, fn] of Object.entries(executors)) {
    if (typeof fn !== 'function') errors.push({ code: 'EXECUTOR_NOT_FUNCTION', id });
  }

  for (const cap of manifest.capabilities) {
    if (!cap.version || !cap.inputs || typeof cap.inputs !== 'object'
      || !cap.outputs?.result || !cap.outputs?.evidence
      || !Array.isArray(cap.sideEffects) || !Array.isArray(cap.preconditions)) {
      errors.push({ code: 'CONTRACT_INCOMPLETE', id: cap.id });
    }
  }

  let symbolsChecked = 0;
  for (const entry of registry) {
    const { id, source, symbol, maturity, evidence } = entry ?? {};
    if (!MATURITIES.includes(maturity)) {
      errors.push({ code: 'MATURITY_INVALID', id, maturity: String(maturity) });
    } else if (maturity !== 'designed' && (!Array.isArray(evidence) || evidence.length === 0)) {
      warnings.push({ code: 'MATURITY_WITHOUT_EVIDENCE', id, maturity });
    }
    // Composite sources are '+'-joined when a capability's symbols live in
    // more than one file; each part must exist and each symbol must be
    // named in at least one of them.
    const sourceParts = typeof source === 'string' ? source.split('+') : [];
    if (!sourceParts.length || sourceParts.some((part) => !part || isAbsolute(part)
      || relative(root, resolve(root, part)).startsWith('..'))) {
      errors.push({ code: 'SOURCE_PATH_INVALID', id, source: String(source) });
      continue;
    }
    const sourceTexts = sourceParts.map((part) => readSource(part));
    if (sourceTexts.some((text) => text === null || text === undefined)) {
      errors.push({ code: 'SOURCE_MISSING_ON_DISK', id, source });
      continue;
    }
    const sourceText = sourceTexts.join('\n');
    if (typeof symbol !== 'string' || !symbol) {
      errors.push({ code: 'SYMBOL_INVALID', id });
      continue;
    }
    for (const part of symbol.split('/')) {
      symbolsChecked++;
      if (typeof sdkExports[part] !== 'function') {
        errors.push({ code: 'SYMBOL_NOT_EXPORTED', id, symbol: part });
      }
      if (!new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(sourceText)) {
        errors.push({ code: 'SYMBOL_NOT_IN_SOURCE', id, symbol: part, source });
      }
    }
  }

  return {
    ok: errors.length === 0,
    counts: {
      registry: registry.length,
      manifest: manifest.capabilities.length,
      executors: executorIds.size,
      symbolsChecked,
      errors: errors.length,
      warnings: warnings.length,
    },
    errors,
    warnings,
  };
}

async function main(argv) {
  const root = process.cwd();
  const sdk = await import(pathToFileURL(resolve(root, 'dist/index.js')).href);
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  let registry = sdk.capabilityRegistry;
  const flag = argv.indexOf('--registry');
  if (flag >= 0) {
    if (!argv[flag + 1]) throw Error('AUDIT_REGISTRY_FILE_REQUIRED');
    registry = JSON.parse(readFileSync(resolve(argv[flag + 1]), 'utf8'));
  }
  // Executors are only inspected for keys/type; the stub host is never
  // called, so no authority is granted or needed for the audit.
  const { executors } = sdk.createIAMotionCapabilityPackage({});
  const report = auditCapabilities({
    registry,
    manifest: sdk.buildMotionPackageManifest(),
    executors,
    sdkExports: sdk,
    packageVersion: pkg.version,
    root,
    readSource: (source) => {
      const path = resolve(root, source);
      return existsSync(path) ? readFileSync(path, 'utf8') : null;
    },
  });
  console.log(JSON.stringify({ packageName: pkg.name, version: pkg.version, ...report }, null, 2));
  if (!report.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(JSON.stringify({ ok: false, code: 'AUDIT_FAILED_TO_RUN', message: String(error?.message ?? error) }));
    process.exitCode = 1;
  });
}
