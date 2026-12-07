#!/usr/bin/env node
// Extract a reviewable storyboard of frames from a rendered video for the /frames page.
// Usage: node tools/hyperframes/extract-frames.mjs v5
// Takes one frame per caption line (its midpoint) plus one at each scene start, so every image is
// paired with the exact voice-over line being spoken. Timings come from public/video/scenes.json,
// which must match the render (run right after rendering that version).
// Output: public/video/frames/<version>/*.jpg, frames.json, and public/video/frames/index.json.
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const VIDEO = join(ROOT, 'public/video');
const version = process.argv[2];
if (!/^v\d+$/.test(version || '')) {
  console.error('usage: extract-frames.mjs v<N>');
  process.exit(1);
}
const render = `renders/skool-intro-${version}.mp4`;
const renderPath = join(VIDEO, render);
if (!existsSync(renderPath)) throw new Error(`missing ${render}`);

const scenes = JSON.parse(await readFile(join(VIDEO, 'scenes.json'), 'utf8'));
const outDir = join(VIDEO, 'frames', version);
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const r2 = (n) => Number(n.toFixed(2));
const frames = [];
scenes.scenes.forEach((s, si) => {
  const sceneEnd = r2(s.start + s.duration);
  const subs = s.subs || [];
  frames.push({ kind: 'scene-start', t: r2(s.start + 0.6), line: subs[0]?.text || '', lineStart: subs[0]?.start ?? s.start, lineEnd: subs[0]?.end ?? sceneEnd, si });
  subs.forEach((u, ui) => {
    frames.push({ kind: 'line', t: r2((u.start + u.end) / 2), line: u.text, lineStart: u.start, lineEnd: u.end, si, ui });
  });
  if (si === scenes.scenes.length - 1) frames.push({ kind: 'end', t: r2(scenes.totalDuration - 0.1), line: '', lineStart: sceneEnd, lineEnd: sceneEnd, si });
});

const out = [];
for (const f of frames) {
  const s = scenes.scenes[f.si];
  const key = `t${Math.round(f.t * 1000)}`;
  const file = `${key}.jpg`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(f.t), '-i', renderPath, '-frames:v', '1', '-vf', 'scale=960:-1', '-q:v', '4', join(outDir, file)]);
  out.push({
    key, t: f.t, kind: f.kind, img: `/video/frames/${version}/${file}`,
    sceneId: s.id, sceneLabel: s.label, sceneTitle: s.title, sceneStart: s.start, sceneEnd: r2(s.start + s.duration),
    line: f.line, lineStart: f.lineStart, lineEnd: f.lineEnd,
  });
}

const data = {
  version, render: `/video/${render}`, createdAt: new Date().toISOString(), totalDuration: scenes.totalDuration,
  scenes: scenes.scenes.map((s) => ({ id: s.id, label: s.label, title: s.title, start: s.start, end: r2(s.start + s.duration), vo: s.vo })),
  frames: out,
};
await writeFile(join(outDir, 'frames.json'), JSON.stringify(data, null, 2));

const idxPath = join(VIDEO, 'frames', 'index.json');
const idx = existsSync(idxPath) ? JSON.parse(await readFile(idxPath, 'utf8')) : { versions: [] };
idx.versions = idx.versions.filter((v) => v.version !== version);
idx.versions.push({ version, render: data.render, frames: out.length, totalDuration: data.totalDuration, createdAt: data.createdAt });
idx.versions.sort((a, b) => Number(a.version.slice(1)) - Number(b.version.slice(1)));
await writeFile(idxPath, JSON.stringify(idx, null, 2));
console.log(`Extracted ${out.length} frames for ${version} → public/video/frames/${version}/`);
