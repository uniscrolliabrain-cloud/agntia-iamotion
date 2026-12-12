#!/usr/bin/env bash
set -euo pipefail
out="${1:?output directory required}"
mkdir -p "$out"
node lab/scripts/render-cinematic-fixture.mjs "$out"
ffmpeg -version > "$out/ffmpeg-version.txt"
ffmpeg -nostdin -hide_banner -loglevel error -y -threads 1 -c:v librsvg -framerate 24 -start_number 0 -i "$out/frames/frame-%03d.svg" -c:v libx264 -pix_fmt yuv420p -threads 1 -map_metadata -1 -movflags +faststart "$out/av01.mp4"
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,nb_frames,r_frame_rate,duration -of json "$out/av01.mp4" > "$out/probe.json"
node --input-type=module - "$out/probe.json" <<'JS'
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=JSON.parse(readFileSync(process.argv[2])).streams[0];
assert.equal(s.codec_name,'h264');assert.equal(s.width,540);assert.equal(s.height,960);assert.equal(s.nb_frames,'42');assert.equal(s.r_frame_rate,'24/1');assert.equal(Number(s.duration),1.75);
JS
ffmpeg -nostdin -hide_banner -loglevel error -i "$out/av01.mp4" -map 0:v:0 -f framemd5 -y "$out/decoded-frames.txt"
test "$(grep -vc '^#' "$out/decoded-frames.txt")" -eq 42
(cd "$out" && sha256sum av01.mp4 > SHA256SUMS)
rm -r "$out/repeat"
echo AV01_MP4_VERIFIED
