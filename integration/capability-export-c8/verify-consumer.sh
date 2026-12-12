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
