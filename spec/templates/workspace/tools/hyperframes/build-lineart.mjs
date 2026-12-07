#!/usr/bin/env node
// Build public/video/index.html: the "line-art" composition for Local AI versus API.
//
// Visual grammar reverse-engineered from the reference (see spec/skills/skool-intro-video/example/
// script-competitor.json): charcoal stage, one amber monospace heading with an underline at the top,
// thin off-white line-art icons that draw on when the matching word is spoken, red for costs and for
// unresolved [CONFIRM]/[PROOF] gaps, cyan for the local side. Subtitles are word-timed (spec §2).
//
// Inputs:  public/previs/manifest.json, public/video/assets/audio/<ID>.words.json (Kokoro timings)
// Outputs: public/video/index.html, public/video/scenes.json
// Then:    node tools/hyperframes/build-audio.mjs   (normalized VO, music bed, whoosh)
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const VIDEO = join(ROOT, 'public/video');
const MANIFEST = JSON.parse(await readFile(join(ROOT, 'public/previs/manifest.json'), 'utf8'));
const LEAD = 0.5; // silence before each scene's VO
const TAIL = 0.6; // silence after each scene's VO
const END_HOLD = 2.5;
const C = { bg: '#121417', ink: '#e8e6e1', dim: '#8a9099', amber: '#f5b301', cyan: '#5ec8f0', red: '#e5534b', green: '#4fd18b' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const probe = (p) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], { encoding: 'utf8' }).trim());

// ------------------------------------------------------------------ timing
const scenes = [];
let t = 0;
for (const f of MANIFEST.frames) {
  const words = JSON.parse(await readFile(join(VIDEO, 'assets/audio', `${f.id}.words.json`), 'utf8'));
  const audioLen = probe(join(VIDEO, 'assets/audio', `${f.id}.mp3`));
  const dur = Number((LEAD + audioLen + TAIL).toFixed(3));
  scenes.push({ ...f, start: Number(t.toFixed(3)), voStart: Number((t + LEAD).toFixed(3)), dur, audioLen, words });
  t += dur;
}
const TOTAL = Number((t + END_HOLD).toFixed(3));
scenes[scenes.length - 1].dur = Number((scenes[scenes.length - 1].dur + END_HOLD).toFixed(3)); // end card holds

// Absolute time of the first spoken word matching `w` (after the n-th match), else scene start + fallback.
function cue(s, w, n = 0, fallback = 0.4) {
  const target = norm(w);
  let seen = 0;
  for (const x of s.words) if (norm(x.w) === target && seen++ === n) return Number((s.voStart + x.start).toFixed(3));
  console.warn(`cue "${w}" not found in ${s.id}`);
  return Number((s.start + fallback).toFixed(3));
}

// ------------------------------------------------------------------ line-art kit (SVG, stroke only)
let uid = 0;
const items = []; // { id, at, kind }
const nid = (p) => `${p}${++uid}`;
const st = (c = C.ink, w = 3) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
function draw(at, inner, { x = 0, y = 0, s = 1 } = {}) {
  const id = nid('d');
  items.push({ id, at, kind: 'draw' });
  return `<g id="${id}" transform="translate(${x},${y}) scale(${s})">${inner}</g>`;
}
function pop(at, inner, { x = 0, y = 0, s = 1 } = {}) {
  const id = nid('p');
  items.push({ id, at, kind: 'pop' });
  return `<g transform="translate(${x},${y}) scale(${s})"><g id="${id}">${inner}</g></g>`;
}
const P = (d, c, w) => `<path pathLength="1" d="${d}" ${st(c, w)}/>`;
const R = (x, y, w, h, r = 8, c, sw) => `<rect pathLength="1" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${st(c, sw)}/>`;
const O = (cx, cy, r, c, sw) => `<circle pathLength="1" cx="${cx}" cy="${cy}" r="${r}" ${st(c, sw)}/>`;
const L = (x1, y1, x2, y2, c, sw) => `<line pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${st(c, sw)}/>`;
const T = (x, y, txt, c = C.ink, size = 28, anchor = 'middle') => `<text x="${x}" y="${y}" fill="${c}" font-size="${Math.max(28, size)}" text-anchor="${anchor}" font-family="IBM Plex Mono, monospace" letter-spacing="2">${esc(txt)}</text>`;

const ICON = {
  machine: (c = C.ink) => R(-110, -45, 220, 90, 18, c) + L(-70, 0, -70, 18, c) + L(-50, 0, -50, 18, c) + L(10, 10, 60, 10, c),
  laptop: (c = C.ink) => R(-90, -70, 180, 115, 8, c) + P('M-120 45 L120 45 L105 62 L-105 62 Z', c),
  cloud: (c = C.ink) => P('M-80 30 Q-120 30 -116 -4 Q-112 -34 -78 -32 Q-70 -78 -20 -76 Q24 -74 34 -40 Q80 -52 92 -10 Q120 -6 116 18 Q112 32 90 30 Z', c),
  doc: (c = C.ink) => P('M-30 -40 L14 -40 L30 -24 L30 40 L-30 40 Z M14 -40 L14 -24 L30 -24', c) + L(-18, -6, 18, -6, c, 2.5) + L(-18, 8, 18, 8, c, 2.5) + L(-18, 22, 8, 22, c, 2.5),
  lock: (c = C.amber) => R(-32, -8, 64, 52, 8, c) + P('M-20 -8 L-20 -28 Q-20 -50 0 -50 Q20 -50 20 -28 L20 -8', c) + O(0, 16, 5, c, 2.5),
  coin: (c = C.red) => O(0, 0, 16, c, 2.5) + P('M5 -7 Q0 -11 -5 -7 Q-8 -2 0 0 Q8 2 5 7 Q0 11 -5 7', c, 2),
  loop: (c = C.cyan) => P('M40 -8 A40 40 0 1 0 28 28', c, 4) + P('M50 -30 L40 -6 L16 -16', c, 4),
  bolt: (c = C.amber) => P('M8 -40 L-18 6 L2 6 L-8 40 L20 -8 L0 -8 Z', c),
  bulb: (c = C.amber) => P('M-24 6 Q-40 -12 -36 -34 Q-28 -62 0 -62 Q28 -62 36 -34 Q40 -12 24 6 L20 24 L-20 24 Z', c) + L(-16, 36, 16, 36, c) + L(-10, 48, 10, 48, c),
  switch: (c = C.ink) => R(-36, -60, 72, 120, 12, c) + R(-16, -40, 32, 44, 6, c),
  pause: (c = C.amber) => R(-26, -36, 18, 72, 3, c, 4) + R(8, -36, 18, 72, 3, c, 4),
  send: (c = C.ink) => O(0, 0, 30, c) + P('M0 14 L0 -14 M-10 -4 L0 -14 L10 -4', c),
  cursor: (c = C.ink) => P('M0 0 L0 38 L10 28 L18 46 L26 42 L18 24 L32 24 Z', c, 2.5),
  check: (c = C.amber) => R(-16, -16, 32, 32, 4, c, 2.5),
  tick: (c = C.amber) => P('M-10 0 L-3 8 L12 -10', c, 3.5),
  cross: (c = C.red) => L(-30, -30, 30, 30, c, 5) + L(30, -30, -30, 30, c, 5),
  search: (c = C.ink) => O(-6, -6, 22, c) + L(10, 10, 30, 30, c, 4),
  browser: (c = C.ink) => R(-40, -30, 80, 60, 6, c) + L(-40, -16, 40, -16, c, 2.5),
  router: (c = C.ink) => R(-44, -6, 88, 34, 6, c) + L(-24, -6, -34, -34, c, 2.5) + L(24, -6, 34, -34, c, 2.5),
  bubble: (c = C.ink) => P('M-90 -26 L90 -26 L90 22 L-50 22 L-70 40 L-66 22 L-90 22 Z', c) + L(-70, -6, 50, -6, c, 2.5),
  question: (c = C.red) => P('M-12 -16 Q-12 -32 4 -32 Q20 -32 20 -18 Q20 -6 4 0 L4 10', c, 4) + O(4, 24, 2.5, c, 4),
};

// Memory-cell grid: cells light amber in order up to `filled` cells.
function memoryGrid(at0, cols, rows, filled, x, y, cell = 30) {
  let out = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    const on = i < filled;
    out += pop(Number((at0 + (on ? i * 0.03 : 0)).toFixed(3)), `<rect x="${c * (cell + 6)}" y="${r * (cell + 6)}" width="${cell}" height="${cell}" rx="3" fill="${on ? C.amber : 'none'}" stroke="${on ? C.amber : C.dim}" stroke-width="2"/>`, { x, y });
  }
  return out;
}

// HTML text pieces on top of the SVG.
const html = [];
function heading(s, text, at = s.start === 0 ? 0 : s.start + 0.15) {
  const id = nid('h');
  items.push({ id, at, kind: 'heading' });
  html.push(`<div id="${id}" class="heading" style="top:110px"><span>${esc(text)}</span><i></i></div>`);
}
function label(at, text, x, y, color = C.ink, size = 40) {
  const id = nid('t');
  items.push({ id, at, kind: 'text' });
  html.push(`<div id="${id}" class="label" style="left:${x}px;top:${y}px;color:${color};font-size:${size}px">${esc(text)}</div>`);
}
function gap(at, text, x, y) { // unresolved [CONFIRM]/[PROOF] marker, shown in red dashed box
  const id = nid('g');
  items.push({ id, at, kind: 'text' });
  html.push(`<div id="${id}" class="gap" style="left:${x}px;top:${y}px">${esc(text)}</div>`);
}

// ------------------------------------------------------------------ scenes
const S = Object.fromEntries(scenes.map((s) => [s.id, s]));
const svg = {};
function scene(id, build) { uid += 0; html.length = 0; svg[id] = build(S[id]); S[id].html = html.join(''); }

scene('S1', (s) => {
  heading(s, 'LOCAL AI  vs  API');
  return draw(cue(s, 'prompt'), ICON.laptop(), { x: 760, y: 560 })
    + draw(cue(s, 'API'), ICON.cloud(), { x: 1200, y: 420, s: 1.3 })
    + draw(cue(s, 'leaves'), P('M860 520 Q980 420 1060 440', C.dim, 3).replace('stroke-linecap', 'stroke-dasharray="0.02 0.02" stroke-linecap'))
    + [0, 1, 2, 3, 4].map((i) => pop(cue(s, 'costs') + i * 0.18, ICON.coin(), { x: 1130 + i * 42, y: 560 })).join('')
    + draw(cue(s, 'desk'), ICON.machine(C.cyan), { x: 760, y: 760 })
    + pop(cue(s, 'desk') + 0.3, T(0, 0, 'ON MY DESK', C.cyan, 24), { x: 760, y: 845 })
    + pop(cue(s, 'smart'), T(0, 0, 'SMART MOVE?', C.amber, 34), { x: 1340, y: 740 })
    + pop(cue(s, 'mistake'), T(0, 0, 'EXPENSIVE MISTAKE?', C.red, 34), { x: 1340, y: 800 });
});

scene('S2', (s) => {
  heading(s, 'THE FIRST TIME I PAUSED');
  return draw(cue(s, 'build'), ICON.machine(), { x: 520, y: 470 })
    + pop(cue(s, 'build') + 0.2, T(0, 0, 'FORWARD DEPLOYED ENGINEER', C.amber, 24), { x: 520, y: 570 })
    + draw(cue(s, 'APIs'), ICON.cloud(), { x: 1400, y: 430, s: 1.2 })
    + draw(cue(s, 'APIs') + 0.2, P('M640 470 L1270 450', C.dim, 3))
    + [0, 1, 2].map((i) => draw(cue(s, 'document') + i * 0.15, ICON.doc(), { x: 820 + i * 90, y: 640 })).join('')
    + draw(cue(s, 'prompt', 0, 9), ICON.send(), { x: 1150, y: 640 })
    + draw(cue(s, 'prompt', 0, 9) + 0.2, ICON.cursor(), { x: 1162, y: 652 })
    + pop(cue(s, 'paused'), ICON.pause(), { x: 1150, y: 760 });
});

scene('S3', (s) => {
  heading(s, 'THE PLAN');
  const rows = [['Run a model locally', 'capable'], ['Use it in real work', 'real'], ['Replace API calls?', 'replace']];
  let out = draw(cue(s, 'local'), ICON.machine(), { x: 620, y: 600 })
    + draw(cue(s, 'cloud'), ICON.cloud(C.dim), { x: 620, y: 400 })
    + draw(cue(s, 'cloud') + 0.3, ICON.cross(), { x: 620, y: 400 })
    + pop(cue(s, 'cloud') + 0.4, T(0, 0, 'NO CLOUD', C.red, 24), { x: 620, y: 500 });
  rows.forEach(([txt, w], i) => {
    const at = cue(s, w);
    out += draw(at, ICON.check(), { x: 1000, y: 430 + i * 110 }) + draw(at + 0.25, ICON.tick(), { x: 1000, y: 430 + i * 110 });
    label(at, txt, 1040, 405 + i * 110);
  });
  return out;
});

scene('S4', (s) => {
  heading(s, '1  PRIVACY');
  return [0, 1, 2].map((i) => draw(cue(s, ['data', 'contracts', 'invoices'][i]), ICON.doc(), { x: 560 + i * 110, y: 560 })).join('')
    + pop(cue(s, 'data') - 0.2, T(0, 0, ['CLIENT DATA', 'CONTRACTS', 'INVOICES'].join('   '), C.dim, 20), { x: 670, y: 640 })
    + draw(cue(s, 'keep'), ICON.lock(), { x: 670, y: 440 })
    + draw(cue(s, 'desk'), L(480, 690, 860, 690, C.ink, 3))
    + pop(cue(s, 'desk'), T(0, 0, 'STAYS ON MY DESK', C.amber, 26), { x: 670, y: 740 })
    + draw(cue(s, 'privacy', 1), L(960, 380, 960, 760, C.dim, 2))
    + draw(cue(s, 'privacy', 1), ICON.cloud(), { x: 1280, y: 520 })
    + pop(cue(s, 'policy'), ICON.question(), { x: 1400, y: 450 })
    + pop(cue(s, 'policy'), T(0, 0, 'TRUST THE POLICY?', C.cyan, 26), { x: 1280, y: 740 });
});

scene('S5', (s) => {
  heading(s, '2  COST');
  let coins = '';
  for (let i = 0; i < 18; i++) coins += pop(cue(s, 'loop') + i * 0.12, ICON.coin(), { x: 470 + (i % 6) * 50, y: 470 + Math.floor(i / 6) * 50 });
  return draw(cue(s, 'API'), ICON.cloud(), { x: 595, y: 360, s: 0.9 }) + coins
    + pop(cue(s, 'bill'), T(0, 0, 'EVERY CALL IS BILLED', C.red, 26), { x: 595, y: 690 })
    + draw(cue(s, 'Locally'), L(960, 330, 960, 760, C.dim, 2))
    + draw(cue(s, 'Locally'), ICON.machine(C.cyan), { x: 1320, y: 530 })
    + pop(cue(s, 'electricity'), ICON.bolt(), { x: 1470, y: 500 })
    + draw(cue(s, 'loop', 1), ICON.loop(), { x: 1320, y: 380 })
    + pop(cue(s, 'electricity'), T(0, 0, 'ONLY MY ELECTRICITY', C.amber, 26), { x: 1320, y: 690 });
});

scene('S6', (s) => {
  heading(s, '3  UNDERSTANDING');
  return draw(cue(s, 'switch'), ICON.switch(), { x: 700, y: 540 })
    + pop(cue(s, 'press'), R(-16, 4, 32, 44, 6, C.amber).replace('<rect', '<rect fill-opacity="0"'), { x: 700, y: 540 })
    + draw(cue(s, 'works'), ICON.bulb(), { x: 960, y: 540, s: 1.3 })
    + draw(cue(s, 'box'), R(-110, -20, 220, 50, 8), { x: 1260, y: 640 })
    + draw(cue(s, 'parts'), R(-110, -20, 220, 50, 8, C.cyan), { x: 1260, y: 560 })
    + draw(cue(s, 'parts') + 0.25, R(-110, -20, 220, 50, 8, C.amber), { x: 1260, y: 480 })
    + pop(cue(s, 'parts') + 0.5, T(0, 0, 'INTERFACE · ENGINE · MODEL', C.dim, 20), { x: 1260, y: 720 });
});

scene('S7', (s) => {
  heading(s, 'THE MODEL MUST FIT IN MEMORY');
  gap(cue(s, 'setup'), '[CONFIRM: machine · memory · price]', 980, 560);
  return draw(cue(s, 'memory'), R(-20, -20, 12 * 36 + 34, 6 * 36 + 34, 12, C.ink), { x: 480, y: 400 })
    + memoryGrid(cue(s, 'model'), 12, 6, 52, 477, 397)
    + pop(cue(s, 'fit'), T(0, 0, 'MODEL', C.amber, 24), { x: 690, y: 680 });
});

scene('S8', (s) => {
  heading(s, 'TWO PATHS');
  const api = cue(s, 'API', 0, 15);
  label(api, 'base_url = "https://api.…"', 560, 760, C.red, 34);
  label(api + 1.2, 'base_url = "http://localhost/v1"', 560, 820, C.green, 34);
  return draw(cue(s, 'host'), ICON.machine(), { x: 520, y: 480 })
    + draw(cue(s, 'LM'), P('M630 480 L760 480 L760 380 L900 380', C.dim), {})
    + draw(cue(s, 'Ollama'), P('M760 480 L760 580 L900 580', C.dim), {})
    + pop(cue(s, 'LM'), T(0, 0, 'LM STUDIO', C.amber, 34, 'start'), { x: 920, y: 392 })
    + pop(cue(s, 'chat'), T(0, 0, 'ALL IN ONE · CHAT WINDOW', C.dim, 22, 'start'), { x: 920, y: 432 })
    + pop(cue(s, 'Ollama'), T(0, 0, 'OLLAMA', C.cyan, 34, 'start'), { x: 920, y: 592 })
    + pop(cue(s, 'tinkering'), T(0, 0, 'OPEN SOURCE · PLUG IN ANYTHING', C.dim, 22, 'start'), { x: 920, y: 632 })
    + pop(api + 1.2, ICON.cross(), { x: 1460, y: 776, s: 0.5 });
});

scene('S9', (s) => {
  heading(s, 'LOCAL DOES NOT MEAN OFFLINE');
  const ends = [['search', ICON.search(), 'SEARCH ENGINE', 380], ['web', ICON.browser(), 'WEBSITES', 540], ['leaves', ICON.router(), 'INTERNET PROVIDER', 700]];
  let out = draw(cue(s, 'research'), ICON.machine(C.cyan), { x: 640, y: 540 })
    + pop(cue(s, 'research') + 0.3, T(0, 0, 'TEST 1 · RESEARCH', C.amber, 24), { x: 640, y: 630 });
  ends.forEach(([w, icon, txt, y], i) => {
    const at = cue(s, w);
    out += draw(at, P(`M760 540 L960 540 L960 ${y} L1160 ${y}`, C.amber, 2.5)) + draw(at + 0.2, icon, { x: 1220, y }) + pop(at + 0.3, T(0, 0, txt, C.ink, 22, 'start'), { x: 1290, y: y + 8 });
  });
  gap(cue(s, 'catch'), '[PROOF: screen capture of the research run]', 500, 760);
  return out;
});

scene('S10', (s) => {
  heading(s, 'TEST 2 · PRIVATE DOCUMENTS');
  gap(cue(s, 'documents') + 0.8, '[PROOF: docs · minutes · accuracy]', 760, 700);
  return [0, 1, 2, 3].map((i) => draw(cue(s, 'documents') + i * 0.2, ICON.doc(), { x: 520 + i * 26, y: 480 - i * 14 })).join('')
    + draw(cue(s, 'processed'), P('M680 480 L1000 480', C.amber, 3)) + draw(cue(s, 'processed') + 0.2, P('M980 466 L1000 480 L980 494', C.amber, 3))
    + draw(cue(s, 'desk'), ICON.machine(C.cyan), { x: 1160, y: 480 })
    + draw(cue(s, 'desk') + 0.2, ICON.cloud(C.dim), { x: 1160, y: 300, s: 0.7 })
    + draw(cue(s, 'desk') + 0.5, ICON.cross(), { x: 1160, y: 300, s: 0.7 })
    + pop(cue(s, 'earns'), T(0, 0, 'NOTHING LEAVES THE MACHINE', C.cyan, 26), { x: 1160, y: 580 });
});

scene('S11', (s) => {
  heading(s, 'DAY 1 VERDICT');
  gap(cue(s, 'verdict'), '[CONFIRM: your scores]', 1200, 770);
  const rows = ['quality', 'speed', 'cost'];
  let out = pop(cue(s, 'Yes'), T(0, 0, 'YES AND NO', C.amber, 34), { x: 960, y: 290 })
    + pop(cue(s, 'scorecard'), T(0, 0, 'LOCAL', C.cyan, 22) + T(260, 0, 'API', C.red, 22), { x: 1040, y: 390 });
  rows.forEach((r, i) => {
    const at = cue(s, r);
    const y = 440 + i * 120;
    label(at, r.toUpperCase(), 560, y - 4, C.ink, 40);
    for (let k = 0; k < 5; k++) {
      out += pop(at + k * 0.06, `<rect x="0" y="0" width="34" height="34" rx="4" fill="none" stroke="${C.cyan}" stroke-width="2.5" stroke-dasharray="5 4"/>`, { x: 950 + k * 44, y });
      out += pop(at + k * 0.06, `<rect x="0" y="0" width="34" height="34" rx="4" fill="none" stroke="${C.red}" stroke-width="2.5" stroke-dasharray="5 4"/>`, { x: 1210 + k * 44, y });
    }
  });
  return out;
});

scene('S12', (s) => {
  heading(s, 'TELL ME IN THE COMMENTS');
  label(cue(s, 'link'), 'skool.com/delivery-pilot-8938', 560, 780, C.amber, 48);
  return [0, 1, 2].map((i) => draw(cue(s, ['locally', 'wrong', 'comments'][i]), ICON.bubble(), { x: 760 + (i % 2) * 120, y: 380 + i * 100 })).join('')
    + pop(cue(s, 'join'), T(0, 0, 'BUILD THIS WITH US', C.ink, 30), { x: 1340, y: 480 })
    + draw(cue(s, 'join'), ICON.machine(C.cyan), { x: 1340, y: 580 })
    + pop(cue(s, 'community'), T(0, 0, 'DELIVERY PILOT', C.amber, 34), { x: 1340, y: 680 });
});

// ------------------------------------------------------------------ captions (8–12 words per chunk)
function chunks(s) {
  const out = [];
  let cur = [];
  for (const w of s.words) {
    cur.push(w);
    const end = /[.!?:]$/.test(w.w) && cur.length >= 4;
    if (cur.length >= 10 || end || (/,$/.test(w.w) && cur.length >= 7)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}
let capHtml = '';
const capTweens = [];
for (const s of scenes) {
  chunks(s).forEach((ch, ci) => {
    const id = `cap-${s.id}-${ci}`;
    const a = Number((s.voStart + ch[0].start - 0.05).toFixed(3));
    const b = Number((s.voStart + ch[ch.length - 1].end + 0.15).toFixed(3));
    capHtml += `<div id="${id}" class="cap">${ch.map((w, wi) => `<span id="${id}-${wi}">${esc(w.w)}</span>`).join(' ')}</div>`;
    capTweens.push(`tl.fromTo("#${id}",{opacity:0,y:12},{opacity:1,y:0,duration:0.18,ease:"power2.out"},${a});`);
    ch.forEach((w, wi) => capTweens.push(`tl.to("#${id}-${wi}",{color:"${C.ink}",duration:0.08},${(s.voStart + w.start).toFixed(3)});`));
    capTweens.push(`tl.to("#${id}",{opacity:0,duration:0.15},${b});`);
  });
}

// ------------------------------------------------------------------ assemble
const sceneTweens = items.map(({ id, at, kind }) => {
  const a = Number(at.toFixed(3));
  if (kind === 'draw') return `tl.fromTo("#${id} [pathLength]",{strokeDashoffset:1},{strokeDashoffset:0,duration:0.7,ease:"power2.inOut",stagger:0.05},${a});tl.fromTo("#${id}",{opacity:0},{opacity:1,duration:0.01},${a});`;
  if (kind === 'pop') return `tl.fromTo("#${id}",{opacity:0,scale:0.85,transformOrigin:"50% 50%"},{opacity:1,scale:1,duration:0.3,ease:"back.out(2)"},${a});`;
  if (kind === 'heading' && a === 0) return `tl.set("#${id} span",{opacity:1},0);tl.set("#${id} i",{scaleX:1},0);`;
  if (kind === 'heading') return `tl.fromTo("#${id} span",{opacity:0,y:-10},{opacity:1,y:0,duration:0.35,ease:"power2.out"},${a});tl.fromTo("#${id} i",{scaleX:0},{scaleX:1,duration:0.5,ease:"power2.inOut"},${(a + 0.2).toFixed(3)});`;
  return `tl.fromTo("#${id}",{opacity:0,y:10},{opacity:1,y:0,duration:0.3,ease:"power2.out"},${a});`;
}).join('\n');

const sceneDivs = scenes.map((s, i) => `
    <div id="scene-${s.id}" class="clip scene" data-start="${s.start}" data-duration="${s.dur}" data-track-index="1" data-track-kind="graphics" style="z-index:${i + 1}">
      <div class="sc-inner" id="in-${s.id}">
        <div class="chapter">${esc(s.id)} · ${esc(s.name.toUpperCase())}</div>
        <svg class="art" viewBox="0 0 1920 1080" width="1920" height="1080" data-layout-allow-overflow>${svg[s.id]}</svg>
        ${s.html}
      </div>
    </div>`).join('');
const sceneFades = scenes.map((s) => `${s.start === 0 ? '' : `tl.fromTo("#in-${s.id}",{opacity:0},{opacity:1,duration:0.35},${s.start});`}tl.to("#in-${s.id}",{opacity:0,duration:0.3},${(s.start + s.dur - 0.32).toFixed(3)});`).join('\n');
const audio = scenes.map((s) => `
    <audio id="vo-${s.id}" class="clip" src="assets/audio/vo/${s.id}.mp3" data-start="${s.voStart}" data-duration="${s.audioLen.toFixed(3)}" data-track-index="3" data-volume="1"></audio>`).join('')
  + scenes.slice(1).map((s) => `
    <audio id="wh-${s.id}" class="clip" src="assets/audio/whoosh.wav" data-start="${Math.max(0, s.start - 0.25).toFixed(3)}" data-duration="0.6" data-track-index="5" data-volume="0.35"></audio>`).join('');

const page = `<!doctype html>
<html lang="en" data-composition-variables='[
  {"id":"color-ground","type":"color","label":"Background","default":"${C.bg}"},
  {"id":"color-ink","type":"color","label":"Line and text","default":"${C.ink}"},
  {"id":"color-accent","type":"color","label":"Heading accent","default":"${C.amber}"}
]'>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>Local AI versus API · line-art previs</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root { --color-ground: ${C.bg}; --color-ink: ${C.ink}; --color-accent: ${C.amber}; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1080px; overflow: hidden; background: var(--color-ground); color: var(--color-ink); font-family: "IBM Plex Mono", monospace; }
      #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; background: var(--color-ground); }
      #glow { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, rgba(245,179,1,0.06) 0%, rgba(18,20,23,0) 60%); }
      .scene { position: absolute; inset: 0; }
      .sc-inner { position: absolute; inset: 0; }
      .art { position: absolute; left: 0; top: 0; }
      .art [pathLength] { stroke-dasharray: 1; }
      .chapter { position: absolute; left: 110px; top: 66px; font-size: 28px; letter-spacing: .18em; color: ${C.dim}; }
      .heading { position: absolute; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; }
      .heading span { font-size: 46px; font-weight: 700; letter-spacing: .14em; color: var(--color-accent); }
      .heading i { display: block; width: 360px; height: 4px; background: var(--color-accent); transform-origin: 50% 50%; }
      .label { position: absolute; font-weight: 500; letter-spacing: .04em; white-space: nowrap; }
      .gap { position: absolute; padding: 14px 22px; border: 3px dashed ${C.red}; color: ${C.red}; font-size: 40px; font-weight: 700; border-radius: 10px; white-space: nowrap; }
      #captions { position: absolute; left: 192px; right: 192px; bottom: 70px; height: 120px; }
      .cap { position: absolute; left: 0; right: 0; bottom: 0; text-align: center; font-size: 42px; line-height: 1.3; font-weight: 600; color: ${C.dim}; opacity: 0; }
      .cap span { color: inherit; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
      <div id="glow"></div>${sceneDivs}
      <div id="captions" data-track-kind="captions" data-layout-allow-caption-zone>${capHtml}</div>${audio}
      <audio id="music" class="clip" src="assets/audio/music-bed.mp3" data-start="0" data-duration="${probe(join(VIDEO, 'assets/audio/music-bed.mp3')).toFixed(2)}" data-track-index="4" data-volume="0.55"></audio>
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
${sceneFades}
${sceneTweens}
${capTweens.join('\n')}
      tl.set({}, {}, ${TOTAL});
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
await writeFile(join(VIDEO, 'index.html'), page);
await writeFile(join(VIDEO, 'scenes.json'), JSON.stringify({ totalDuration: TOTAL, scenes: scenes.map((s) => ({ id: s.id.toLowerCase(), name: s.name, start: s.start, voStart: s.voStart, duration: s.dur, end: Number((s.start + s.dur).toFixed(3)), onscreen: s.title, vo: s.vo })) }, null, 2));
console.log(`index.html: ${scenes.length} scenes, ${items.length} animated items, ${capTweens.length} caption tweens, total ${TOTAL}s`);
