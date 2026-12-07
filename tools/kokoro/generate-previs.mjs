#!/usr/bin/env node
// Generate Kokoro TTS MP3 files for every scene in public/previs/manifest.json.
// Requires Kokoro running on http://localhost:8880 (bash tools/kokoro/start.sh).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const MANIFEST_PATH = join(ROOT, 'public', 'previs', 'manifest.json');
const AUDIO_DIR = join(ROOT, 'public', 'previs', 'audio');
const KOKORO_URL = process.env.KOKORO_URL || 'http://localhost:8880/v1/audio/speech';
const VOICE = process.env.KOKORO_VOICE || 'bm_daniel';

const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
const only = new Set(process.argv.slice(2));
await mkdir(AUDIO_DIR, { recursive: true });

for (const frame of manifest.frames) {
  if (only.size && !only.has(frame.id)) continue;
  const text = (frame.vo || '').trim();
  if (!text) {
    console.log(`Skipping ${frame.id} (empty vo)`);
    continue;
  }
  const res = await fetch(KOKORO_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'kokoro',
      input: text,
      voice: VOICE,
      response_format: 'mp3',
    }),
  });
  if (!res.ok) {
    throw new Error(`Kokoro failed for ${frame.id}: HTTP ${res.status} ${await res.text()}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const outPath = join(AUDIO_DIR, `${frame.id}.mp3`);
  await writeFile(outPath, buf);
  frame.vo_audio = `audio/${frame.id}.mp3`;
  console.log(`Generated ${frame.id}.mp3 (${buf.length} bytes, voice=${VOICE})`);
}

await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
console.log('Updated', MANIFEST_PATH);
