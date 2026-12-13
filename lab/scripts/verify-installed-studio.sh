#!/usr/bin/env bash
set -euo pipefail
out="${1:?output}"; av05="${2:?av05}"; av03="${3:?av03}"; sdk="${4:?sdk}"
root="$PWD"; tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp "$root/lab/scripts/verify-installed-studio.mjs" "$tmp/verify.mjs"
cd "$tmp"
printf '%s\n' '{"name":"studio-local-consumer","private":true,"type":"module"}' > package.json
npm install --ignore-scripts --no-audit --no-fund --save-exact "$sdk"/*.tgz zod@4.6.7 hono@4.13.22
node verify.mjs "$out" "$av05" "$av03"
