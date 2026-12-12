#!/usr/bin/env bash
set -euo pipefail
out="${1:?output directory required}"
base="${2:?base MP4 required}"
node lab/scripts/render-media-film.mjs "$out" "$base"
ffprobe -v error -show_streams -show_format -of json "$out/av03.mp4" > "$out/probe.json"
node --input-type=module - "$out/probe.json" <<'JS'
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const p=JSON.parse(readFileSync(process.argv[2]));const v=p.streams.find(s=>s.codec_type==='video'),a=p.streams.find(s=>s.codec_type==='audio');
assert.equal(v.codec_name,'h264');assert.equal(v.width,540);assert.equal(v.height,960);assert.equal(v.nb_frames,'48');assert.equal(v.r_frame_rate,'24/1');assert.equal(a.codec_name,'aac');assert.equal(a.sample_rate,'48000');assert.ok(Math.abs(Number(a.duration)-2)<.05);assert.equal(Number(p.format.duration),2);
JS
ffmpeg -nostdin -hide_banner -loglevel error -i "$out/av03.mp4" -map 0:v:0 -f framemd5 -y "$out/decoded-frames.txt"
test "$(grep -vc '^#' "$out/decoded-frames.txt")" -eq 48
ffmpeg -nostdin -hide_banner -loglevel error -i "$out/av03.mp4" -map 0:a:0 -f s16le -y "$out/decoded-audio.pcm"
node --input-type=module - "$out/decoded-audio.pcm" <<'JS'
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const b=readFileSync(process.argv[2]);function rms(from,to){let n=0,s=0;for(let i=from*48000*2;i<to*48000*2;i+=2){const x=b.readInt16LE(i);s+=x*x;n++;}return Math.sqrt(s/n);}
assert.ok(rms(.5,1.25)>500);assert.ok(rms(0,.1)<20);assert.ok(rms(1.9,1.99)<20);
JS
rm "$out/decoded-audio.pcm"
(cd "$out" && sha256sum av03.mp4 image.png clip.mp4 voice-placeholder.wav > SHA256SUMS)
echo AV03_AV_SYNC_VERIFIED
