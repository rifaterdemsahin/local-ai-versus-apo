#!/usr/bin/env node
// Make the v5 audio assets from public/video/scenes.json (run build-composition.mjs first):
//  - assets/audio/vo/S*.mp3   each scene VO loudness-normalized (linear, -14.5 LUFS, -1.5 dBTP)
//  - assets/audio/music-bed.mp3  soft Am–F–C–G synth pad, ducked under the VO (sidechain), swells in gaps
//  - assets/audio/whoosh.wav   short filtered-noise swipe for scene changes
// Everything is generated locally with ffmpeg: no downloads, no licences.
import { mkdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const VIDEO = join(ROOT, 'public/video');
const AUDIO = join(VIDEO, 'assets/audio');
const scenes = JSON.parse(await readFile(join(VIDEO, 'scenes.json'), 'utf8'));
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// ffmpeg prints loudnorm's JSON on stderr; capture it via the shell.
const ffStderr = (cmd) => execFileSync('sh', ['-c', `${cmd} 2>&1`], { encoding: 'utf8' });

await mkdir(join(AUDIO, 'vo'), { recursive: true });

// 1. Normalize each VO clip with two-pass linear loudnorm.
const TARGET = { I: -16.3, TP: -2, LRA: 11 }; // the music bed adds ~1.8 LU: the full mix lands near -14 LUFS
for (const s of scenes.scenes) {
  const id = s.id.toUpperCase();
  const src = join(AUDIO, `${id}.mp3`);
  const probe = ffStderr(`ffmpeg -hide_banner -i "${src}" -af "loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}:print_format=json" -f null -`);
  const m = JSON.parse(probe.slice(probe.lastIndexOf('{'), probe.lastIndexOf('}') + 1));
  const af = `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  ff(['-i', src, '-af', af, '-ar', '44100', '-ac', '1', '-b:a', '192k', join(AUDIO, 'vo', `${id}.mp3`)]);
  console.log(`vo/${id}.mp3  ${m.input_i} → ${TARGET.I} LUFS`);
}

// 2. Whoosh: pink noise through a band-pass, fast rise, softer tail.
ff(['-f', 'lavfi', '-i', 'anoisesrc=color=pink:duration=0.6:amplitude=0.9:seed=7',
  '-af', 'highpass=f=250,lowpass=f=4200,bandpass=f=1400:width_type=o:w=2.2,afade=t=in:st=0:d=0.28:curve=exp,afade=t=out:st=0.3:d=0.3:curve=log,volume=1.4',
  '-ar', '44100', join(AUDIO, 'whoosh.wav')]);
console.log('whoosh.wav');

// 3. Music bed: four 8 s chords (Am F C G), cross-faded, looped to length, warm low-pass + echo.
const total = scenes.totalDuration;
const chords = [
  [110, 220, 261.63, 329.63],   // Am
  [87.31, 174.61, 220, 261.63], // F
  [130.81, 196, 261.63, 329.63],// C
  [98, 196, 246.94, 293.66],    // G
];
const tmp = join(AUDIO, '.tmp');
await mkdir(tmp, { recursive: true });
chords.forEach((c, i) => {
  const expr = c.map((f) => `0.18*sin(2*PI*${f}*t)+0.07*sin(2*PI*${(f * 1.003).toFixed(3)}*t)`).join('+');
  ff(['-f', 'lavfi', '-i', `aevalsrc='(${expr})*(0.85+0.15*sin(2*PI*0.25*t))':s=44100:d=10`,
    '-af', 'afade=t=in:st=0:d=2,afade=t=out:st=8:d=2', join(tmp, `c${i}.wav`)]);
});
// Cross-fade the four chords into one 34 s loop.
ff(['-i', join(tmp, 'c0.wav'), '-i', join(tmp, 'c1.wav'), '-i', join(tmp, 'c2.wav'), '-i', join(tmp, 'c3.wav'),
  '-filter_complex', '[0][1]acrossfade=d=2[a];[a][2]acrossfade=d=2[b];[b][3]acrossfade=d=2[c]', '-map', '[c]', join(tmp, 'loop.wav')]);

// VO bus at the composition's timings, used as the ducking key.
const voInputs = scenes.scenes.flatMap((s) => ['-i', join(AUDIO, 'vo', `${s.id.toUpperCase()}.mp3`)]);
const delays = scenes.scenes.map((s, i) => `[${i}]adelay=${Math.round(s.start * 1000)}:all=1[v${i}]`).join(';');
const mix = scenes.scenes.map((_, i) => `[v${i}]`).join('') + `amix=inputs=${scenes.scenes.length}:normalize=0,apad=whole_dur=${total}[vo]`;
ff([...voInputs, '-filter_complex', `${delays};${mix}`, '-map', '[vo]', '-t', String(total), '-ar', '44100', join(tmp, 'vo-bus.wav')]);

ff(['-stream_loop', '-1', '-i', join(tmp, 'loop.wav'), '-i', join(tmp, 'vo-bus.wav'),
  '-filter_complex',
  `[0]atrim=0:${total},lowpass=f=1800,aecho=0.8:0.7:120|260:0.25|0.18,volume=1.46,afade=t=in:st=0:d=2,afade=t=out:st=${(total - 3).toFixed(2)}:d=3[bed];` +
  `[1]asplit=2[key][keyout];[keyout]anullsink;` +
  `[bed][key]sidechaincompress=threshold=0.015:ratio=10:attack=60:release=450:makeup=1[duck]`,
  '-map', '[duck]', '-t', String(total), '-ac', '2', '-b:a', '192k', join(AUDIO, 'music-bed.mp3')]);
console.log(`music-bed.mp3 (${total}s)`);
execFileSync('rm', ['-rf', tmp]);
