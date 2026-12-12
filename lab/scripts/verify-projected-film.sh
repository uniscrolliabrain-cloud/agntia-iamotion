#!/usr/bin/env bash
set -euo pipefail
out="${1:?output directory required}"
mkdir -p "$out"
node lab/scripts/render-projected-film.mjs "$out"
ffmpeg -nostdin -hide_banner -loglevel error -y -threads 1 -c:v librsvg -framerate 24 -start_number 0 -i "$out/frames/frame-%03d.svg" -c:v libx264 -pix_fmt yuv420p -threads 1 -map_metadata -1 -movflags +faststart "$out/av02.mp4"
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,nb_frames,r_frame_rate,duration -of json "$out/av02.mp4" > "$out/probe.json"
node --input-type=module - "$out/probe.json" <<'JS'
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const s=JSON.parse(readFileSync(process.argv[2])).streams[0];assert.equal(s.codec_name,'h264');assert.equal(s.width,540);assert.equal(s.height,960);assert.equal(s.nb_frames,'48');assert.equal(s.r_frame_rate,'24/1');assert.equal(Number(s.duration),2);
JS
ffmpeg -nostdin -hide_banner -loglevel error -i "$out/av02.mp4" -map 0:v:0 -f framemd5 -y "$out/decoded-frames.txt"
test "$(grep -vc '^#' "$out/decoded-frames.txt")" -eq 48
ffmpeg -nostdin -hide_banner -loglevel error -y -ss 1 -i "$out/av02.mp4" -frames:v 1 "$out/preview.png"
(cd "$out" && sha256sum av02.mp4 preview.png > SHA256SUMS)
rm -r "$out/frames"
echo AV02_MP4_VERIFIED
