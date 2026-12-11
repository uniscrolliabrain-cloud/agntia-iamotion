#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
parent="$(cd "$1" && pwd)"
pin=d5cb375cac2804f620bc09340081599b6a0c8298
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
for name in capability-package capability actions taxonomy; do
  git -C "$parent" show "$pin:packages/domain/src/$name.ts" > "$tmp/consumer/upstream/$name.ts"
done
cp integration/capability-export-c8/{candidate.mjs,consumer.mjs} "$tmp/consumer/"
cd "$tmp/consumer"
printf '%s\n' '{"name":"iamotion-c8-synthetic-consumer","private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund --save-exact "$tarball" zod@4.6.7 hono@4.13.22
node --experimental-transform-types --test consumer.mjs
