// Skool intro video workspace: static site + versioned script store.
// Zero dependencies. Runs on Fly.io (see fly.toml) or locally with `npm start`.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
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

async function readStore() {
  if (existsSync(DATA_FILE)) {
    const existing = JSON.parse(await readFile(DATA_FILE, 'utf8'));
    existing.activity = existing.activity || [];
    existing.currentPage = existing.currentPage || { path: '/review', label: '📝 Review', note: '', updatedAt: new Date().toISOString() };
    return existing;
  }
  const store = {
    activity: [],
    currentPage: { path: '/review', label: '📝 Review', note: '', updatedAt: new Date().toISOString() },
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

// ---------- router ----------
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);

    if (path === '/healthz') return send(res, 200, { ok: true, version: APP_VERSION });

    // Local prerequisites: Docker daemon, the kokoro container and Kokoro TTS (port 8880).
    // Used by /prerequisites and /kokoro. All checks time out fast and fail soft (they fail on Fly.io by design).
    if (path === '/api/prereq-status' && req.method === 'GET') {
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
      return send(res, 200, { docker, container, kokoro, voices, checkedAt: new Date().toISOString() });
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
      const store = await readStore();
      return send(res, 200, { doc, versions: store[doc].versions });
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
      return send(res, 201, { ...version, storage: storageInfo(bytes), total: store[doc].versions.length });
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
  console.log(`local-ai-versus-apo listening on :${PORT} (data: ${DATA_DIR})`);
});
