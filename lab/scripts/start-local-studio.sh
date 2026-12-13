#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
pnpm build
IAMOTION_LOCAL_EXPORT=1 pnpm exec vite apps/ui-lab --host 127.0.0.1
