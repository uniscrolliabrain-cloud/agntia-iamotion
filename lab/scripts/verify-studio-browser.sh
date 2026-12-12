#!/usr/bin/env bash
set -euo pipefail
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export CHROME_BIN="$(command -v google-chrome || command -v chromium || command -v chromium-browser)"
npm install --prefix "$tmp" --ignore-scripts --no-audit --no-fund --save-exact playwright-core@1.56.1
export PLAYWRIGHT_ENTRY="$tmp/node_modules/playwright-core/index.mjs"
node lab/scripts/verify-studio-browser.mjs "$1" "$2"
