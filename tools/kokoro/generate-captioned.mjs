#!/usr/bin/env node
// Generate each scene's voice-over with Kokoro's captioned endpoint so we get real word timings.
// Requires Kokoro on http://localhost:8880 (bash tools/kokoro/start.sh).
// Usage: node tools/kokoro/generate-captioned.mjs [S2 S3 ...]   (default: every scene)
// Writes public/video/assets/audio/<ID>.mp3 (copied to public/previs/audio/) and
// public/video/assets/audio/<ID>.words.json: [{ w, start, end }] — one entry per word of the manifest VO.
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const MANIFEST = JSON.parse(await readFile(join(ROOT, 'public/previs/manifest.json'), 'utf8'));
const URL_ = process.env.KOKORO_CAPTION_URL || 'http://localhost:8880/dev/captioned_speech';
const VOICE = process.env.KOKORO_VOICE || 'bm_daniel';
const SPEED = Number(process.env.KOKORO_SPEED || 0.95); // 0.95: a touch slower than default (v7 review: "feels a bit too fast")
const AUDIO = join(ROOT, 'public/video/assets/audio');
const PREVIS_AUDIO = join(ROOT, 'public/previs/audio');
const only = new Set(process.argv.slice(2));
await mkdir(PREVIS_AUDIO, { recursive: true });

const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

// Map Kokoro tokens (punctuation split off, sometimes merged/split differently) onto the manifest's words.
function align(words, tokens) {
  const toks = tokens.map((t) => ({ ...t, n: norm(t.word) })).filter((t) => t.n);
  const out = [];
  let ti = 0;
  for (const w of words) {
    const target = norm(w);
    if (!target) { // pure punctuation "word" (e.g. "—"): zero-length at the previous end
      const at = out.length ? out[out.length - 1].end : 0;
      out.push({ w, start: at, end: at });
      continue;
    }
    if (ti >= toks.length) { const at = out.length ? out[out.length - 1].end : 0; out.push({ w, start: at, end: at + 0.2 }); continue; }
    const start = toks[ti].start_time;
    let acc = '';
    let end = toks[ti].end_time;
    // Consume tokens until we have covered the word (numbers may be spoken as several tokens).
    while (ti < toks.length && (acc.length < target.length || !acc)) {
      acc += toks[ti].n;
      end = toks[ti].end_time;
      ti += 1;
      if (acc === target) break;
      if (!target.startsWith(acc)) break; // tokenizer disagreed (e.g. "40-plus" read differently): accept and move on
    }
    out.push({ w, start: Number(start.toFixed(3)), end: Number(end.toFixed(3)) });
  }
  return out;
}

for (const f of MANIFEST.frames) {
  if (only.size && !only.has(f.id)) continue;
  const text = (f.vo || '').trim();
  if (!text) continue;
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'kokoro', input: text, voice: VOICE, speed: SPEED, response_format: 'mp3', stream: false }),
  });
  if (!res.ok) throw new Error(`Kokoro failed for ${f.id}: HTTP ${res.status} ${await res.text()}`);
  const data = await res.json();
  const mp3 = Buffer.from(data.audio, 'base64');
  await writeFile(join(AUDIO, `${f.id}.mp3`), mp3);
  await copyFile(join(AUDIO, `${f.id}.mp3`), join(PREVIS_AUDIO, `${f.id}.mp3`));
  const words = text.split(/\s+/).filter(Boolean);
  const timed = align(words, data.timestamps || []);
  await writeFile(join(AUDIO, `${f.id}.words.json`), JSON.stringify(timed, null, 1));
  console.log(`${f.id}: ${mp3.length} bytes, ${timed.length} words, last word ends ${timed[timed.length - 1]?.end}s`);
}
