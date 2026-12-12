#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
parent="$(cd "$1" && pwd)"
pin=c80ec7f23141e13dc2391158fa5b9933b86e966b
[[ "$(git -C "$parent" rev-parse HEAD)" == "$pin" ]]
git -C "$parent" diff --exit-code HEAD -- packages/domain/src
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/pack" "$tmp/consumer/upstream"
cd "$root"
pnpm pack --pack-destination "$tmp/pack"
tarball="$(find "$tmp/pack" -maxdepth 1 -name '*.tgz' -print -quit)"
[[ -n "$tarball" ]]
sha256sum "$tarball"
# Independent TypeScript output and repeated packaging gate (same checkout/toolchain).
pnpm exec tsc -p tsconfig.json --outDir "$tmp/rebuilt-dist"
diff -qr dist "$tmp/rebuilt-dist"
mkdir -p "$tmp/repack"
pnpm pack --pack-destination "$tmp/repack"
repack="$(find "$tmp/repack" -maxdepth 1 -name '*.tgz' -print -quit)"
[[ -n "$repack" ]]
cmp "$tarball" "$repack"
echo 'C8_REBUILD_AND_REPACK_IDENTICAL'
# Ensure the tarball contains the node entry and declarations, not consumer fixtures.
tar -tzf "$tarball" > "$tmp/contents"
grep -Fx 'package/integration/capability-export-c8/candidate.mjs' "$tmp/contents"
grep -Fx 'package/integration/capability-export-c8/candidate.d.mts' "$tmp/contents"
if grep -E 'consumer\.mjs|consumer-types\.mts|upstream/' "$tmp/contents"; then exit 1; fi
for name in capability-package capability actions taxonomy; do
  git -C "$parent" show "$pin:packages/domain/src/$name.ts" > "$tmp/consumer/upstream/$name.ts"
done
cp integration/capability-export-c8/{consumer.mjs,consumer-types.mts} "$tmp/consumer/"
cd "$tmp/consumer"
printf '%s\n' '{"name":"iamotion-c8-synthetic-consumer","private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund --save-exact "$tarball" zod@4.6.7 hono@4.13.22
"$root/node_modules/.bin/tsc" --noEmit --strict --skipLibCheck --module NodeNext --target ES2022 --allowImportingTsExtensions consumer-types.mts
node --experimental-transform-types --test consumer.mjs

# Preserve the actual consumed tarball only after the clean consumer passes.
if [[ -n "${C8_ARTIFACT_DIR:-}" ]]; then
  mkdir -p "$C8_ARTIFACT_DIR"
  cp "$tarball" "$C8_ARTIFACT_DIR/"
  name="$(basename "$tarball")"
  (cd "$C8_ARTIFACT_DIR" && sha256sum "$name" > SHA256SUMS)
  printf 'sourceCommit=%s\nparentContractCommit=%s\nnode=%s\npnpm=%s\nstatus=CANDIDATE_NOT_AUTHORIZED\n' "$(git -C "$root" rev-parse HEAD)" "$pin" "$(node --version)" "$(pnpm --version)" > "$C8_ARTIFACT_DIR/provenance.txt"
fi
