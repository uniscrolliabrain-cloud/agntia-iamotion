#!/usr/bin/env bash
set -euo pipefail
out="$1"; old="$2"
IAMOTION_RENDER_QUALITY=smooth bash lab/scripts/verify-projected-film.sh "$out"
mv "$out/av02.mp4" "$out/smooth.mp4"
cp "$old/preview.png" "$out/painter.png"
mv "$out/preview.png" "$out/smooth.png"
ffmpeg -nostdin -hide_banner -loglevel error -y -i "$out/painter.png" -i "$out/smooth.png" -filter_complex hstack "$out/comparison.png"
(cd "$out" && sha256sum smooth.mp4 painter.png smooth.png comparison.png > SHA256SUMS)
echo STUDIO_R2_SMOOTH_RENDER_VERIFIED
