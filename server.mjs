// Skool intro video workspace: static site + versioned script store.
// Zero dependencies. Runs on Fly.io (see fly.toml) or locally with `npm start`.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat, readdir } from 'node:fs/promises';
import { existsSync, readFileSync, createReadStream } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PUBLIC = join(ROOT, 'public');
const SPEC = join(ROOT, 'spec');
const SKILLS = join(SPEC, 'skills');
const SEED_DIR = join(SKILLS, 'skool-intro-video', 'example');
const DATA_DIR = process.env.DATA_DIR || join(ROOT, 'data');
const DATA_FILE = join(DATA_DIR, 'scripts.json');
const PORT = Number(process.env.PORT || 8080);
const DOCS_KEYS = ['ours', 'competitor'];
const KOKORO_BASE = (process.env.KOKORO_BASE || 'http://localhost:8880').replace(/\/$/, '');
const APP_VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
};

const CLEAN_PAGES = new Set(['index', 'script', 'storyboard', 'videos', 'spec', 'skills', 'prerequisites', 'okr', 'competitor', 'format', 'previs', 'tools', 'workflow', 'sanity', 'review', 'ai-studio-feedback', 'cost', 'broll', 'critic', 'design', 'recommendations', 'frames', 'shotlist', 'avatar', 'inspiration', 'kokoro']);

// ---------- script store ----------
async function loadSeed(key) {
  const raw = await readFile(join(SEED_DIR, `script-${key}.json`), 'utf8');
  return JSON.parse(raw);
}

function defaultWorkflow() {
  return { current: 'script', done: {}, note: '', updatedAt: new Date().toISOString() };
}

async function readStore() {
  if (existsSync(DATA_FILE)) {
    const existing = JSON.parse(await readFile(DATA_FILE, 'utf8'));
    existing.activity = existing.activity || [];
    existing.currentPage = existing.currentPage || { path: '/review', label: '📝 Review', note: '', updatedAt: new Date().toISOString() };
    existing.workflow = existing.workflow || defaultWorkflow();
    return existing;
  }
  const store = {
    activity: [],
    currentPage: { path: '/review', label: '📝 Review', note: '', updatedAt: new Date().toISOString() },
    workflow: defaultWorkflow(),
  };
  for (const key of DOCS_KEYS) {
    const seed = await loadSeed(key);
    store[key] = {
      versions: [{ id: randomUUID(), label: 'v1 (seed)', notes: 'Initial script from skills/skool-intro-video/example', createdAt: new Date().toISOString(), scenes: seed.scenes }],
    };
  }
  await writeStore(store);
  return store;
}

async function writeStore(store) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(store, null, 2));
}

function sanitizeScenes(scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0 || scenes.length > 60) return null;
  const clean = [];
  for (const s of scenes) {
    if (!s || typeof s !== 'object') return null;
    clean.push({
      id: String(s.id ?? '').slice(0, 20),
      time: String(s.time ?? '').slice(0, 20),
      name: String(s.name ?? '').slice(0, 80),
      path: String(s.path ?? 'Core').slice(0, 80),
      framing: String(s.framing ?? '').slice(0, 60),
      vo: String(s.vo ?? '').slice(0, 1200),
      onscreen: String(s.onscreen ?? '').slice(0, 400),
      visual: String(s.visual ?? '').slice(0, 600),
      inspired: String(s.inspired ?? '').slice(0, 40),
    });
  }
  return clean;
}

// ---------- http helpers ----------
// Where saves really land: the Fly.io volume in production, data/scripts.json locally.
function storageInfo(bytes) {
  const fly = process.env.FLY_APP_NAME;
  return {
    where: fly ? `Fly.io volume ${DATA_DIR} · ${process.env.FLY_REGION || 'ams'}` : `this Mac · ${DATA_FILE.replace(ROOT + sep, '')}`,
    host: fly ? `${fly}.fly.dev` : 'localhost',
    bytes,
  };
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req, limit = 512 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('payload too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function serveFile(res, baseDir, relPath) {
  const target = normalize(join(baseDir, relPath));
  if (target !== baseDir && !target.startsWith(baseDir + sep)) return false;
  let info;
  try {
    info = await stat(target);
  } catch {
    return false;
  }
  if (!info.isFile()) return false;
  const ext = extname(target).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  // Byte ranges for media so <video>/<audio> can seek (e.g. the /frames "play from here" button).
  const range = res.req?.headers?.range;
  if (range && /^(\.mp4|\.mp3|\.wav)$/.test(ext)) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    let startB = m && m[1] ? Number(m[1]) : 0;
    let endB = m && m[2] ? Number(m[2]) : info.size - 1;
    if (!m || startB > endB || endB >= info.size) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` });
      res.end();
      return true;
    }
    res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${startB}-${endB}/${info.size}`, 'content-length': endB - startB + 1, 'cache-control': 'no-cache' });
    createReadStream(target, { start: startB, end: endB }).pipe(res);
    return true;
  }
  let body = await readFile(target);
  // Stamp the app version into pages automatically (meta tag and ?v= asset links).
  if (ext === '.html') body = Buffer.from(body.toString('utf8').replaceAll('{{APP_VERSION}}', APP_VERSION));
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', ...(ext === '.mp4' ? { 'accept-ranges': 'bytes' } : {}) });
  res.end(body);
  return true;
}

// Local prerequisites: Docker daemon, the Kokoro container and Kokoro TTS (port 8880).
// All checks time out fast and fail soft (they fail on Fly.io by design).
async function prereqStatus() {
    const run = (args) => new Promise((done) => execFile('docker', args, { timeout: 4000 }, (err, out) => done(err ? null : out.trim())));
    const ver = await run(['info', '--format', '{{.ServerVersion}}']);
    const docker = ver ? { ok: true, detail: `Docker ${ver}` } : { ok: false, detail: 'not running (start Colima: bash tools/kokoro/start.sh)' };
    // Find the Kokoro container by name or image (kokoro, kokoro-tts, …). KOKORO_CONTAINER overrides.
    const rows = ver ? ((await run(['ps', '-a', '--format', '{{.Names}}|{{.Image}}|{{.State}}'])) || '').split('\n').filter(Boolean).map((l) => l.split('|')) : [];
    const want = process.env.KOKORO_CONTAINER;
    const matches = rows.filter(([n, img]) => want ? n === want : /kokoro/i.test(n) || /kokoro/i.test(img));
    const hit = matches.find((r) => r[2] === 'running') || matches[0]; // prefer a running one
    const container = !ver ? { ok: false, detail: 'needs Docker first' }
      : !hit ? { ok: false, detail: 'no Kokoro container (bash tools/kokoro/start.sh)' }
      : hit[2] === 'running' ? { ok: true, detail: `${hit[0]} running`, name: hit[0] }
      : { ok: false, detail: `${hit[0]} is ${hit[2]} (docker start ${hit[0]})`, name: hit[0] };
    let kokoro, voices = { ok: false, detail: 'needs Kokoro first', list: [] };
    try {
      const r = await fetch(`${KOKORO_BASE}/health`, { signal: AbortSignal.timeout(3000) });
      const j = await r.json().catch(() => ({}));
      kokoro = r.ok ? { ok: true, detail: `${j.status || 'healthy'} on ${KOKORO_BASE}` } : { ok: false, detail: `HTTP ${r.status}` };
    } catch { kokoro = { ok: false, detail: `unreachable on ${KOKORO_BASE}` }; }
    if (kokoro.ok) {
      try {
        const r = await fetch(`${KOKORO_BASE}/v1/audio/voices`, { signal: AbortSignal.timeout(3000) });
        const list = (await r.json()).voices || [];
        voices = list.length ? { ok: true, detail: `${list.length} voices loaded`, list } : { ok: false, detail: 'no voices returned', list };
      } catch { voices = { ok: false, detail: 'voice list unavailable', list: [] }; }
    }
  return { docker, container, kokoro, voices, checkedAt: new Date().toISOString() };
}

// ---------- workflow (stages from spec/workflow.json, progress in the store) ----------
const WORKFLOW_FILE = join(SPEC, 'workflow.json');
const GAP_RE = /\[(CONFIRM|PROOF)[^\]]*\]/g;

async function workflowChecks(store, need) {
  const out = {};
  const latest = store.ours.versions[store.ours.versions.length - 1];
  if (need.has('script-gaps')) {
    const gaps = latest.scenes.reduce((n, sc) => n + (Object.values(sc).join(' ').match(GAP_RE) || []).length, 0);
    out['script-gaps'] = { ok: gaps === 0, detail: gaps ? `${gaps} [CONFIRM]/[PROOF] markers left in ${latest.label}` : `no markers left in ${latest.label}` };
  }
  if (need.has('script-named')) {
    out['script-named'] = latest.autosave ? { ok: false, detail: `latest is ${latest.label}: press 💾 Save` } : { ok: true, detail: `latest is ${latest.label}` };
  }
  if (need.has('kokoro')) {
    const p = await prereqStatus();
    out.kokoro = p.kokoro.ok ? { ok: true, detail: p.kokoro.detail } : { ok: false, detail: `${p.kokoro.detail} (see /kokoro)` };
  }
  if (need.has('vo-audio')) {
    const dir = join(PUBLIC, 'video', 'assets', 'audio', 'vo');
    const have = existsSync(dir) ? (await readdir(dir)).filter((f) => /^S\d+\.mp3$/.test(f)).length : 0;
    const want = latest.scenes.length;
    out['vo-audio'] = { ok: have >= want, detail: `${have} / ${want} scene MP3s in public/video/assets/audio/vo` };
  }
  if (need.has('render')) {
    const dir = join(PUBLIC, 'video', 'renders');
    const files = existsSync(dir) ? (await readdir(dir)).filter((f) => f.endsWith('.mp4')).sort() : [];
    out.render = files.length ? { ok: true, detail: `${files.length} render(s), latest ${files[files.length - 1]}` } : { ok: false, detail: 'no render in public/video/renders' };
  }
  return out;
}

async function workflowView(store) {
  const seed = JSON.parse(await readFile(WORKFLOW_FILE, 'utf8'));
  const wf = store.workflow;
  const need = new Set(seed.stages.flatMap((st) => st.tasks.map((t) => t.check).filter(Boolean)));
  const checks = await workflowChecks(store, need);
  const curIdx = Math.max(0, seed.stages.findIndex((st) => st.id === wf.current));
  const stages = seed.stages.map((st, i) => {
    const tasks = st.tasks.map((t) => {
      const c = t.check ? checks[t.check] : null;
      const done = c ? c.ok : !!wf.done[`${st.id}.${t.id}`];
      return { ...t, done, auto: !!c, detail: c ? c.detail : '' };
    });
    const status = i < curIdx ? 'done' : i === curIdx ? 'now' : 'todo';
    return { ...st, tasks, status, progress: tasks.filter((t) => t.done).length };
  });
  const cur = stages[curIdx];
  const nextTask = cur.tasks.find((t) => !t.done) || null;
  return { stages, current: cur.id, next: nextTask, note: wf.note, updatedAt: wf.updatedAt, afterEveryChange: seed.afterEveryChange, checkedAt: new Date().toISOString() };
}

// ---------- sync with the shared copy on Fly.io ----------
// Fly.io holds the shared copy. A local server pulls from it on read and pushes to it on save, so
// localhost and the live site show the same versions. Fly can't reach your Mac, so sync starts locally.
// SYNC_URL=off disables it; on Fly itself (FLY_APP_NAME set) it is off.
const SYNC_URL = process.env.FLY_APP_NAME ? '' : (process.env.SYNC_URL ?? 'https://local-ai-versus-apo.fly.dev').replace(/\/$/, '').replace(/^off$/, '');
const stamp = (v) => v.updatedAt || v.createdAt || '';

function cleanVersion(v) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string') return null;
  const scenes = sanitizeScenes(v.scenes);
  if (!scenes) return null;
  const iso = (x) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : undefined);
  return {
    id: v.id.slice(0, 40), label: String(v.label ?? '').slice(0, 80), notes: String(v.notes ?? '').slice(0, 2000),
    createdAt: iso(v.createdAt) || new Date().toISOString(), ...(iso(v.updatedAt) ? { updatedAt: iso(v.updatedAt) } : {}),
    ...(v.autosave ? { autosave: true } : {}), scenes,
  };
}

// Union by id (newest edit wins), one seed per identical content, ordered by creation time.
function mergeVersions(a, b) {
  const byId = new Map();
  for (const v of [...a, ...b]) {
    const have = byId.get(v.id);
    if (!have || stamp(v) > stamp(have)) byId.set(v.id, v);
  }
  const sorted = [...byId.values()].sort((x, y) => (x.createdAt < y.createdAt ? -1 : x.createdAt > y.createdAt ? 1 : x.id < y.id ? -1 : 1));
  const seen = new Set();
  return sorted.filter((v) => {
    if (!/\(seed\)/.test(v.label)) return true;
    const key = JSON.stringify(sanitizeScenes(v.scenes)); // compare in normalised form (raw seeds keep file key order)
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

const sameVersions = (a, b) => a.length === b.length && a.every((v, i) => v.id === b[i].id && stamp(v) === stamp(b[i]));
const lastPull = {};

// Pull the shared copy, merge it into the local store, and push back anything Fly is missing.
async function syncDoc(doc, { force = false } = {}) {
  if (!SYNC_URL) return { ok: false, mode: 'off' };
  if (!force && Date.now() - (lastPull[doc] || 0) < 5000) return { ok: true, mode: 'cached', remote: SYNC_URL };
  lastPull[doc] = Date.now();
  try {
    const r = await fetch(`${SYNC_URL}/api/scripts?doc=${doc}`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const remote = ((await r.json()).versions || []).map(cleanVersion).filter(Boolean);
    const store = await readStore();
    const merged = mergeVersions(store[doc].versions, remote);
    if (!sameVersions(merged, store[doc].versions)) { store[doc].versions = merged; await writeStore(store); }
    if (!sameVersions(merged, remote)) { // Fly differs (missing, older or duplicate versions): send the merged list
      const p = await fetch(`${SYNC_URL}/api/sync?doc=${doc}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ versions: merged }),
      });
      if (!p.ok) throw new Error(`push HTTP ${p.status}`);
    }
    return { ok: true, mode: 'synced', remote: SYNC_URL, at: new Date().toISOString() };
  } catch (err) {
    lastPull[doc] = 0;
    return { ok: false, mode: 'offline', remote: SYNC_URL, error: err.message };
  }
}

// ---------- router ----------
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);

    if (path === '/healthz') return send(res, 200, { ok: true, version: APP_VERSION });

    // Local prerequisites: Docker daemon, the kokoro container and Kokoro TTS (port 8880).
    // Used by /prerequisites and /kokoro. All checks time out fast and fail soft (they fail on Fly.io by design).
    if (path === '/api/prereq-status' && req.method === 'GET') return send(res, 200, await prereqStatus());

    if (path === '/api/workflow' && req.method === 'GET') return send(res, 200, await workflowView(await readStore()));

    // Update progress: { current?: stageId, task?: { stage, id, done }, note? }
    if (path === '/api/workflow' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const seed = JSON.parse(await readFile(WORKFLOW_FILE, 'utf8'));
      const store = await readStore();
      const wf = store.workflow;
      const log = [];
      if (body.current) {
        const st = seed.stages.find((x) => x.id === body.current);
        if (!st) return send(res, 400, { error: 'unknown stage' });
        if (wf.current !== st.id) { wf.current = st.id; log.push(`stage → ${st.emoji} ${st.name}`); }
      }
      if (body.task) {
        const st = seed.stages.find((x) => x.id === body.task.stage);
        const t = st && st.tasks.find((x) => x.id === body.task.id);
        if (!t || t.check) return send(res, 400, { error: 'unknown or auto-checked task' });
        wf.done[`${st.id}.${t.id}`] = !!body.task.done;
        log.push(`${body.task.done ? '✅' : '↩️'} ${t.t}`);
      }
      if (typeof body.note === 'string') { wf.note = body.note.slice(0, 500); log.push('note updated'); }
      wf.updatedAt = new Date().toISOString();
      for (const l of log) store.activity.push({ id: randomUUID(), at: wf.updatedAt, action: 'workflow', detail: l });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, await workflowView(store));
    }

    // Test-speak proxy so the browser can try Kokoro without CORS. Local use only; text is capped.
    if (path === '/api/kokoro/speak' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req, 8 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      const input = String(body.text ?? '').trim().slice(0, 1000);
      const voice = /^[a-z]{2}_[a-z0-9]+$/.test(String(body.voice)) ? body.voice : 'af_heart';
      const speed = Math.min(2, Math.max(0.5, Number(body.speed) || 1));
      if (!input) return send(res, 400, { error: 'text required' });
      try {
        const r = await fetch(`${KOKORO_BASE}/v1/audio/speech`, {
          method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
          body: JSON.stringify({ model: 'kokoro', input, voice, speed, response_format: 'mp3' }),
        });
        if (!r.ok) return send(res, 502, { error: `Kokoro HTTP ${r.status}` });
        const audio = Buffer.from(await r.arrayBuffer());
        res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length, 'cache-control': 'no-store' });
        return res.end(audio);
      } catch { return send(res, 503, { error: `Kokoro unreachable on ${KOKORO_BASE}` }); }
    }

    if (path === '/api/scripts' && req.method === 'GET') {
      const doc = url.searchParams.get('doc') || 'ours';
      if (!DOCS_KEYS.includes(doc)) return send(res, 400, { error: 'unknown doc' });
      const sync = await syncDoc(doc);
      const store = await readStore();
      return send(res, 200, { doc, versions: store[doc].versions, sync });
    }

    // Receive versions from a local workspace and merge them into this (shared) copy.
    if (path === '/api/sync' && req.method === 'POST') {
      const doc = url.searchParams.get('doc') || 'ours';
      if (!DOCS_KEYS.includes(doc)) return send(res, 400, { error: 'unknown doc' });
      let body;
      try { body = JSON.parse(await readBody(req, 4 * 1024 * 1024)); } catch { return send(res, 400, { error: 'bad json' }); }
      if (!Array.isArray(body.versions) || body.versions.length > 1000) return send(res, 400, { error: 'versions must be an array (max 1000)' });
      const incoming = body.versions.map(cleanVersion).filter(Boolean);
      const store = await readStore();
      const before = store[doc].versions.length;
      store[doc].versions = mergeVersions(store[doc].versions, incoming); // also collapses duplicate seeds
      const added = store[doc].versions.length - before;
      store.activity.push({ id: randomUUID(), at: new Date().toISOString(), action: 'synced', detail: `${doc}: ${store[doc].versions.length} versions${added > 0 ? `, +${added} from local` : ''}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { doc, count: store[doc].versions.length });
    }

    if (path === '/api/activity' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { activity: [...store.activity].reverse().slice(0, 150) });
    }

    if (path === '/api/current-page' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, store.currentPage);
    }

    if (path === '/api/current-page' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 16 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const p = String(body.path || '/').slice(0, 120);
      const label = String(body.label || p).slice(0, 80);
      const note = String(body.note || '').slice(0, 240);
      const store = await readStore();
      store.currentPage = { path: p, label, note, updatedAt: new Date().toISOString() };
      store.activity.push({ id: randomUUID(), at: store.currentPage.updatedAt, action: 'current page', detail: `${label} (${p})` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, store.currentPage);
    }

    // ---------- frame-by-frame feedback (/frames) ----------
    if (path === '/api/frame-feedback' && req.method === 'GET') {
      const render = String(url.searchParams.get('render') || '').slice(0, 40);
      const store = await readStore();
      const all = store.frameFeedback || {};
      return send(res, 200, { render, items: render ? all[render] || {} : {}, renders: Object.keys(all) });
    }

    if (path === '/api/frame-feedback' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 64 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const render = String(body.render || '').replace(/[^\w.-]/g, '').slice(0, 40);
      const key = String(body.key || '').replace(/[^\w.-]/g, '').slice(0, 20);
      if (!render || !key) return send(res, 400, { error: 'render and key required' });
      const TAGS = ['visual', 'text', 'timing', 'voice', 'captions', 'audio', 'keep'];
      const entry = {
        text: String(body.text || '').slice(0, 2000),
        tags: (Array.isArray(body.tags) ? body.tags : []).map(String).filter((t) => TAGS.includes(t)),
        severity: ['P0', 'P1', 'P2', ''].includes(body.severity) ? body.severity : '',
        status: ['open', 'done', 'wont'].includes(body.status) ? body.status : 'open',
        t: Number(body.t) || 0,
        scene: String(body.scene || '').slice(0, 60),
        updatedAt: new Date().toISOString(),
      };
      const store = await readStore();
      store.frameFeedback = store.frameFeedback || {};
      store.frameFeedback[render] = store.frameFeedback[render] || {};
      const empty = !entry.text.trim() && !entry.tags.length && !entry.severity;
      if (empty) delete store.frameFeedback[render][key];
      else store.frameFeedback[render][key] = entry;
      if (!empty) {
        store.activity.push({ id: randomUUID(), at: entry.updatedAt, action: 'frame feedback', detail: `${render} @${entry.t.toFixed(2)}s ${entry.severity} ${entry.text.slice(0, 120)}` });
        store.activity = store.activity.slice(-300);
      }
      await writeStore(store);
      return send(res, 200, { ok: true, key, entry: empty ? null : entry });
    }

    // ---------- shoot tracking (/shotlist) ----------
    if (path === '/api/shotlist' && req.method === 'GET') {
      const store = await readStore();
      return send(res, 200, { items: store.shotlist || {} });
    }

    if (path === '/api/shotlist' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 32 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const key = String(body.key || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!key) return send(res, 400, { error: 'key required' });
      const entry = {
        status: ['todo', 'shot', 'good', 'redo'].includes(body.status) ? body.status : 'todo',
        takes: Math.max(0, Math.min(99, Math.round(Number(body.takes) || 0))),
        note: String(body.note || '').slice(0, 1000),
        updatedAt: new Date().toISOString(),
      };
      const store = await readStore();
      store.shotlist = store.shotlist || {};
      const empty = entry.status === 'todo' && !entry.takes && !entry.note.trim();
      if (empty) delete store.shotlist[key];
      else store.shotlist[key] = entry;
      store.activity.push({ id: randomUUID(), at: entry.updatedAt, action: 'shot', detail: `${key}: ${entry.status}${entry.takes ? ` (${entry.takes} takes)` : ''}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 200, { ok: true, key, entry: empty ? null : entry });
    }

    if (path === '/api/activity' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req, 64 * 1024));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const detail = String(body.detail || '').trim().slice(0, 1000);
      if (!detail) return send(res, 400, { error: 'detail required' });
      const store = await readStore();
      const entry = { id: randomUUID(), at: new Date().toISOString(), action: String(body.action || 'edit').slice(0, 40), detail };
      store.activity.push(entry);
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      return send(res, 201, entry);
    }

    if (path === '/api/scripts' && req.method === 'POST') {
      const doc = url.searchParams.get('doc') || 'ours';
      if (!DOCS_KEYS.includes(doc)) return send(res, 400, { error: 'unknown doc' });
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch (err) {
        return send(res, 400, { error: err.message });
      }
      const scenes = sanitizeScenes(body.scenes);
      if (!scenes) return send(res, 400, { error: 'scenes must be a non-empty array (max 60)' });
      const store = await readStore();
      const versions = store[doc].versions;
      // Autosave keeps ONE rolling version: if replaceId names the latest version and it is an autosave,
      // update it in place (autosave again) or promote it to a normal version (manual save). Otherwise append.
      const last = versions[versions.length - 1];
      const replacing = body.replaceId && last && last.id === body.replaceId && last.autosave;
      const autosave = body.autosave === true;
      const n = replacing ? versions.length : versions.length + 1;
      const version = {
        id: replacing ? last.id : randomUUID(),
        label: String(body.label || `v${n}${autosave ? ' (autosave)' : ''}`).slice(0, 80),
        notes: String(body.notes || (autosave ? 'Autosaved' : '')).slice(0, 2000),
        createdAt: replacing ? last.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...(autosave ? { autosave: true } : {}),
        scenes,
      };
      if (replacing) versions[versions.length - 1] = version; else versions.push(version);
      const action = autosave ? 'autosaved' : replacing ? 'autosave promoted' : 'version saved';
      if (!(autosave && replacing)) store.activity.push({ id: randomUUID(), at: version.updatedAt, action, detail: `${doc}: ${version.label}` });
      store.activity = store.activity.slice(-300);
      await writeStore(store);
      const bytes = (await stat(DATA_FILE)).size;
      const sync = await syncDoc(doc, { force: true }); // push to the shared copy right away
      return send(res, 201, { ...version, storage: storageInfo(bytes), total: store[doc].versions.length, sync });
    }

    if (path === '/' || path === '') return serveFile(res, PUBLIC, 'index.html') || send(res, 404, 'not found', 'text/plain');
    if (path.startsWith('/spec/')) {
      if (await serveFile(res, SPEC, path.slice('/spec/'.length))) return;
      return send(res, 404, 'not found', 'text/plain');
    }
    if (path.startsWith('/docs/')) {
      const sub = path.slice('/docs/'.length).replace('MASTER_SPEC_v3.md', 'MASTER_SPEC.md');
      if (await serveFile(res, SPEC, sub)) return;
      return send(res, 404, 'not found', 'text/plain');
    }
    if (path.startsWith('/skills/')) {
      if (await serveFile(res, SKILLS, path.slice('/skills/'.length))) return;
      return send(res, 404, 'not found', 'text/plain');
    }

    if (path === '/player' || path === '/player/') {
      return (await serveFile(res, PUBLIC, 'video/player.html')) || send(res, 404, 'not found', 'text/plain');
    }
    const clean = path.replace(/^\/+/, '').replace(/\/+$/, '');
    if (CLEAN_PAGES.has(clean)) {
      return (await serveFile(res, PUBLIC, `${clean}.html`)) || send(res, 404, 'not found', 'text/plain');
    }

    if (await serveFile(res, PUBLIC, clean)) return;
    return send(res, 404, '<h1>404</h1><p><a href="/">Home</a></p>', 'text/html; charset=utf-8');
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'internal error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`local-ai-versus-apo listening on :${PORT} (data: ${DATA_DIR}; sync: ${SYNC_URL || 'off'})`);
});
