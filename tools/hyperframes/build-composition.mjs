#!/usr/bin/env node
// Build public/video/index.html — v6 "keynote" composition.
// One idea per screen, big type and simple animated graphics on a clean dark stage, timed to the
// real spoken words (Kokoro word timestamps in public/video/assets/audio/<ID>.words.json, made by
// tools/kokoro/generate-captioned.mjs). Then run tools/hyperframes/build-audio.mjs.
// The v5 card layout lives on in tools/hyperframes/build-composition-v5.mjs.
//
// Each scene is a list of beats: [phrase, html]. A beat starts when `phrase` is spoken and lasts
// until the next beat. Inside a beat, any element with an a-* class animates at its data-at time:
//   data-at="@w:word"  when that word is spoken (searching forward from the beat's first word)
//   data-at="@+1.2"    seconds after the beat starts
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const MANIFEST = JSON.parse(await readFile(join(ROOT, 'public/previs/manifest.json'), 'utf8'));
const AUDIO_DIR = join(ROOT, 'public/video/assets/audio');

const GAP = 0.3;
const END_HOLD = 3;
const SKOOL_URL = 'skool.com/delivery-pilot-8938';
const C = { amber: '#f59e0b', sky: '#38bdf8', green: '#34d399', pink: '#f472b6', violet: '#a78bfa', red: '#f87171', ink: '#e7ecf7', mute: '#5b6788', dim: '#26304a' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const probe = (p) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], { encoding: 'utf8' }).trim());

// Deterministic pseudo-random numbers for layouts (no Math.random in the composition).
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- icons (SVG markup, centred on 0,0)
const PLANE = (fill) => `<path d="M-58 -7 L44 -7 Q62 -5 64 0 Q62 5 44 7 L-58 7 Z" fill="${fill}"/><path d="M14 -6 L-14 -48 L-28 -48 L-10 -6 Z M14 6 L-14 48 L-28 48 L-10 6 Z" fill="${fill}"/><path d="M-44 -6 L-60 -26 L-68 -26 L-60 -6 Z M-44 6 L-60 26 L-68 26 L-60 6 Z" fill="${fill}"/>`;
const I = {
  person: (fill = C.ink) => `<circle cx="0" cy="-34" r="20" fill="${fill}"/><path d="M-32 26 Q-32 -6 0 -6 Q32 -6 32 26 Z" fill="${fill}"/>`,
  building: () => `<rect x="-70" y="-110" width="140" height="210" rx="6" fill="none" stroke="${C.sky}" stroke-width="6"/>${[0, 1, 2, 3, 4].map((r) => [0, 1, 2].map((c) => `<rect x="${-48 + c * 34}" y="${-88 + r * 36}" width="22" height="22" rx="3" fill="${C.sky}" opacity=".55"/>`).join('')).join('')}`,
  shop: () => `<rect x="-80" y="-30" width="160" height="110" rx="6" fill="none" stroke="${C.amber}" stroke-width="6"/>${[0, 1, 2, 3].map((i) => `<path d="M${-80 + i * 40} -30 L${-80 + i * 40} -70 L${-40 + i * 40} -70 L${-40 + i * 40} -30 Z" fill="${i % 2 ? C.amber : '#fff'}" opacity=".9"/>`).join('')}<rect x="-20" y="20" width="40" height="60" fill="${C.amber}" opacity=".6"/>`,
  plane: (fill = C.amber) => PLANE(fill),
  box: (id = '') => `<rect x="-60" y="-40" width="120" height="84" rx="6" fill="#b45309"/><rect x="-6" y="-40" width="12" height="84" fill="#fcd34d"/><g ${id ? `id="${id}"` : ''}><rect x="-66" y="-56" width="132" height="22" rx="5" fill="#d97706"/></g>`,
  gem: (fill = C.sky) => `<path d="M0 -30 L26 -8 L0 34 L-26 -8 Z" fill="${fill}"/><path d="M-26 -8 L26 -8 M0 -30 L-9 -8 L0 34 L9 -8 Z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`,
  crown: () => `<path d="M-60 26 L-60 -24 L-30 4 L0 -38 L30 4 L60 -24 L60 26 Z" fill="${C.amber}"/>`,
  shield: () => `<path d="M0 -60 L48 -42 L48 6 Q48 46 0 64 Q-48 46 -48 6 L-48 -42 Z" fill="none" stroke="${C.green}" stroke-width="8"/><path d="M-20 4 L-4 20 L24 -14" fill="none" stroke="${C.green}" stroke-width="8" stroke-linecap="round"/>`,
  refresh: () => `<path d="M44 -10 A46 46 0 1 0 30 34" fill="none" stroke="${C.sky}" stroke-width="9" stroke-linecap="round"/><path d="M58 -34 L46 -6 L18 -18" fill="none" stroke="${C.sky}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
  target: () => `<circle r="58" fill="none" stroke="${C.red}" stroke-width="8"/><circle r="36" fill="none" stroke="${C.red}" stroke-width="8"/><circle r="12" fill="${C.red}"/>`,
  bot: (fill = C.sky) => `<rect x="-54" y="-40" width="108" height="84" rx="20" fill="none" stroke="${fill}" stroke-width="7"/><circle cx="-20" cy="0" r="10" fill="${fill}"/><circle cx="20" cy="0" r="10" fill="${fill}"/><path d="M0 -40 L0 -62" stroke="${fill}" stroke-width="6"/><circle cx="0" cy="-66" r="8" fill="${fill}"/>`,
  trophy: () => `<path d="M-40 -50 L40 -50 L36 0 Q30 30 0 34 Q-30 30 -36 0 Z" fill="${C.amber}"/><path d="M-40 -40 Q-70 -40 -60 -10 Q-52 8 -36 6 M40 -40 Q70 -40 60 -10 Q52 8 36 6" fill="none" stroke="${C.amber}" stroke-width="7"/><rect x="-10" y="34" width="20" height="22" fill="${C.amber}"/><rect x="-34" y="56" width="68" height="12" rx="4" fill="${C.amber}"/>`,
  lock: () => `<path d="M-30 -10 L-30 -40 Q-30 -70 0 -70 Q30 -70 30 -40 L30 -10" fill="none" stroke="${C.mute}" stroke-width="10"/><rect x="-50" y="-12" width="100" height="80" rx="10" fill="${C.mute}"/><circle cx="0" cy="22" r="10" fill="#06080f"/>`,
  compass: () => `<circle r="62" fill="none" stroke="${C.amber}" stroke-width="8"/><path d="M0 -44 L14 0 L0 44 L-14 0 Z" fill="${C.amber}"/><path d="M0 0 L14 0 L0 44 L-14 0 Z" fill="#fff" opacity=".85"/>`,
  phone: () => `<rect x="-40" y="-70" width="80" height="140" rx="14" fill="none" stroke="${C.green}" stroke-width="8"/><rect x="-14" y="52" width="28" height="6" rx="3" fill="${C.green}"/>`,
  flame: () => `<path d="M0 70 Q-56 50 -46 -4 Q-40 -30 -14 -52 Q-18 -20 0 -10 Q2 -50 28 -78 Q30 -30 50 -4 Q62 50 0 70 Z" fill="${C.amber}"/><path d="M0 64 Q-24 54 -20 26 Q-14 6 0 -4 Q10 20 22 30 Q28 56 0 64 Z" fill="#fde68a"/>`,
  calendar: () => `<rect x="-80" y="-70" width="160" height="150" rx="14" fill="none" stroke="${C.ink}" stroke-width="7"/><rect x="-80" y="-70" width="160" height="40" rx="12" fill="${C.red}"/>`,
  wrench: () => `<path d="M-60 60 L10 -10 A36 36 0 1 1 30 10 L-40 80 Q-50 90 -60 80 Q-70 70 -60 60 Z" fill="none" stroke="${C.sky}" stroke-width="8" stroke-linejoin="round"/>`,
  helmet: () => `<path d="M-60 20 Q-60 -60 10 -60 Q60 -60 64 -6 L64 20 Z" fill="${C.red}"/><rect x="-6" y="-26" width="70" height="24" rx="8" fill="#0f172a"/><rect x="-60" y="20" width="124" height="12" rx="4" fill="${C.red}" opacity=".7"/>`,
  pilot: () => `<path d="M-70 -6 Q0 -50 70 -6 L70 6 L-70 6 Z" fill="#1e293b" stroke="${C.amber}" stroke-width="5"/><rect x="-74" y="4" width="148" height="12" rx="6" fill="${C.amber}"/><g transform="translate(0,-26) scale(.45)">${PLANE('#fde68a')}</g>`,
  check: (c = C.green) => `<circle r="56" fill="none" stroke="${c}" stroke-width="8"/><path d="M-24 2 L-6 20 L26 -16" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
  pin: (c = C.amber) => `<path d="M0 30 Q-26 -2 -26 -22 A26 26 0 1 1 26 -22 Q26 -2 0 30 Z" fill="${c}"/><circle cx="0" cy="-22" r="9" fill="#06080f"/>`,
  ikigai: (r = 60, o = 0.32) => `<circle cx="0" cy="${-r * 0.55}" r="${r}" fill="${C.amber}" fill-opacity="${o}"/><circle cx="${r * 0.55}" cy="0" r="${r}" fill="${C.sky}" fill-opacity="${o}"/><circle cx="0" cy="${r * 0.55}" r="${r}" fill="${C.green}" fill-opacity="${o}"/><circle cx="${-r * 0.55}" cy="0" r="${r}" fill="${C.pink}" fill-opacity="${o}"/>`,
};
// Anchor wrapper for animations on SVG: the outer <g> positions, the inner <g> animates.
const ga = (x, y, inner, cls, at, s = 1) => `<g transform="translate(${x},${y}) scale(${s})"><g class="${cls}" data-at="${at}">${inner}</g></g>`;
const svg = (body, vb = '0 0 1600 720') => `<svg class="vis" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
const T = (x, y, text, size = 44, fill = C.ink, cls = '', at = '', weight = 800, anchor = 'middle') =>
  `<text class="${cls}" ${at ? `data-at="${at}"` : ''} x="${x}" y="${y}" font-size="${Math.max(size, 40)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(text)}</text>`;
const big = (text, cls = 'a-pop', at = '@+0', color = '#fff', size = 150) => `<div class="big ${cls}" data-at="${at}" style="font-size:${size}px;color:${color}">${text}</div>`;
const center = (...parts) => `<div class="center">${parts.join('')}</div>`;
const sub = (text, at = '@+0.4', cls = 'a-rise', color = C.mute) => `<div class="sub ${cls}" data-at="${at}" style="color:${color}">${text}</div>`;
const strikeWrap = (text, at, size = 120, color = '#fff') => `<div class="strike-wrap a-pop" data-at="@+0" style="font-size:${size}px;color:${color}">${text}<span class="strike a-strike" data-at="${at}"></span></div>`;
const shot = (src, label, at = '@+0', portrait = false) =>
  `<div class="shot ${portrait ? 'portrait' : ''} a-zoom" data-at="${at}"><img src="${src}" alt="${esc(label)}"/><div class="shot-label">${esc(label)}</div></div>`;
const rel = (base, k) => (base.startsWith('@+') ? `@+${(Number(base.slice(2)) + k).toFixed(2)}` : base);

// Network of nodes and edges (seeded) — used for community / network-effect beats.
function network({ seed = 7, n = 22, w = 1400, h = 600, ox = 100, oy = 60, at = '@+0', step = 0.06, colors = null, edgeAt = '@+0.3', extraEdges = 0 }) {
  const r = rng(seed);
  const pts = Array.from({ length: n }, () => [ox + 40 + r() * (w - 80), oy + 40 + r() * (h - 80)]);
  const edges = [];
  pts.forEach((p, i) => {
    const d = pts.map((q, j) => [j, Math.hypot(q[0] - p[0], q[1] - p[1])]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]);
    for (const [j] of d.slice(0, 2 + (i % (2 + extraEdges)))) if (i < j) edges.push([i, j]);
  });
  const e = edges.map(([i, j], k) => `<path class="a-draw" data-at="${rel(edgeAt, k * step * 0.6)}" data-dur="0.5" pathLength="1" d="M${pts[i][0].toFixed(0)} ${pts[i][1].toFixed(0)} L${pts[j][0].toFixed(0)} ${pts[j][1].toFixed(0)}" stroke="${C.dim}" stroke-width="4" fill="none"/>`).join('');
  const nodes = pts.map((p, i) => ga(p[0].toFixed(0), p[1].toFixed(0), `<circle r="${14 + (i % 3) * 5}" fill="${colors ? colors[i % colors.length] : C.sky}"/>`, 'a-pop', rel(at, i * step))).join('');
  return { svg: e + nodes, pts, edges };
}

// ---------------------------------------------------------------- scenes
const SCENES = {
  S1: [
    ['Stop scrolling', () => {
      // A feed of community screenshots scrolls fast, stops on "scrolling", then eases back.
      const imgs = ['skool-main.png', 'S10-community.jpg', 'github-profile.png', 'S8-classroom.jpg', 'S11-app.jpg', 'skool-roadmap.png', 'S10-sunday.jpg', 'gateway-home.png'];
      const cards = [...imgs, ...imgs].map((f) => `<div class="feed-card"><img src="assets/images/${f}" alt=""/></div>`).join('');
      return `<div class="feed a-feed" data-at="@+0" data-stop="@w:scrolling" data-back="@w:scrolling"><div class="feed-col">${cards}</div></div>
        <div class="feed-shade"></div>
        ${center(big('Stop scrolling.', 'a-pop', '@w:stop', '#fff', 160))}`;
    }],
    ['build real', () => `
      <div class="feed-burst a-converge" data-at="@+0"></div>
      ${svg(`<g transform="translate(800,340)"><circle class="a-pop" data-at="@+0.2" r="250" fill="${C.amber}" fill-opacity=".12"/></g>
        <circle class="a-draw" data-at="@+0.1" data-dur="0.9" pathLength="1" cx="800" cy="340" r="250" fill="none" stroke="${C.amber}" stroke-width="6"/>
        ${T(800, 330, 'Build', 120, '#fff', 'a-rise', '@w:build', 900)}${T(800, 420, 'real AI skills', 56, C.amber, 'a-rise', '@w:real')}`)}`],
    ['and solve real problems', () => svg(`
      ${T(800, 90, 'Solve real problems', 84, '#fff', 'a-rise', '@w:solve', 900)}
      ${ga(420, 330, I.building(), 'a-left', '@w:work', 1.3)}
      ${T(420, 590, 'At work', 60, '#fff', 'a-rise', '@w:work')}
      ${T(800, 360, 'or', 64, C.mute, 'a-fade', '@w:or', 700)}
      ${ga(1180, 350, I.shop(), 'a-right', '@w:business', 1.3)}
      ${T(1180, 590, 'In your own business', 60, '#fff', 'a-rise', '@w:business')}`)],
    ['without the hype', () => {
      const net = network({ seed: 11, n: 26, w: 1500, h: 560, ox: 50, oy: 120, at: '@w:welcome', step: 0.04, colors: [C.sky, C.amber, C.green, C.pink], edgeAt: '@w:welcome' });
      return svg(`${T(800, 120, 'No hype.', 84, '#fff', 'a-rise', '@+0', 900)}
        <g class="a-fade" data-at="@w:welcome">${net.svg}</g>
        <rect class="a-pop" data-at="@w:delivery" x="360" y="300" width="880" height="190" rx="28" fill="#0b1020" stroke="${C.amber}" stroke-width="5"/>
        ${T(800, 385, 'Delivery Pilot', 96, '#fff', 'a-pop', '@w:delivery', 900)}${T(800, 455, 'Skool community', 52, C.amber, 'a-rise', '@w:skool')}`);
    }],
  ],
  S2: [
    ['Hi', () => `
      <div class="cambridge a-skyline" data-at="@w:cambridge">${svg(`
        <path fill="#16223f" d="M700 720 L700 520 L760 520 L760 470 L800 470 L800 520 L860 520 L860 430 L880 400 L900 430 L900 520 L980 520 L980 380 L1005 330 L1030 380 L1030 300 L1060 240 L1090 300 L1090 380 L1120 330 L1145 380 L1145 520 L1230 520 L1230 300 L1260 250 L1290 300 L1290 220 L1320 160 L1350 220 L1350 300 L1380 250 L1410 300 L1410 520 L1480 520 L1480 440 L1530 400 L1580 440 L1580 520 L1600 520 L1600 720 Z"/>
        <path d="M700 610 Q1000 590 1300 612 T1600 600" stroke="${C.sky}" stroke-opacity=".5" stroke-width="5" fill="none"/>
        ${T(1150, 110, 'Cambridge, UK', 50, C.sky, 'a-rise', '@w:cambridge')}`)}</div>
      <div class="profile a-rise" data-at="@+0">
        <div class="pf-banner"></div>
        <img class="pf-photo" src="assets/images/presenter-1.png" alt="Rifat Erdem Sahin"/>
        <div class="pf-name">Rifat Erdem Sahin</div>
        <div class="pf-role">Founder, Delivery Pilot · AI engineer</div>
        <div class="pf-meta">Cambridge, UK · 30,000+ network</div>
        <div class="pf-badge">in</div>
      </div>`],
    ['Delivery Pilot is a community', () => shot('assets/images/skool-main.png', SKOOL_URL, '@+0')],
    ['simple enough', () => `<div class="triad">
        <div class="tri a-pop" data-at="@+0">Build.</div><div class="tri a-pop" data-at="@+0.5" style="color:${C.sky}">Fix.</div><div class="tri a-pop" data-at="@w:adapt" style="color:${C.amber}">Adapt.</div></div>`],
    ['We gather real-life feedback', () => {
      const seats = [];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) seats.push([380 + c * 168, 470 + r * 120, r * 6 + c]);
      const qs = [1, 4, 7, 10, 2, 8];
      return svg(`<g class="a-rise" data-at="@+0"><rect x="380" y="70" width="840" height="290" rx="18" fill="#0f1830" stroke="${C.sky}" stroke-width="5"/></g>
        ${T(800, 150, 'Classroom', 64, '#fff', 'a-rise', '@+0.1')}${T(800, 230, 'Real questions from members', 44, C.sky, 'a-rise', '@w:feedback', 700)}
        ${T(800, 305, 'Fixed for our audience', 44, C.amber, 'a-rise', '@w:audience', 800)}
        ${seats.map(([x, y, i]) => ga(x, y, I.person(i % 3 ? C.mute : C.ink), 'a-pop', `@+${(0.2 + i * 0.05).toFixed(2)}`, 0.9)).join('')}
        ${qs.map((i, k) => { const [x, y] = seats[i]; return ga(x + 38, y - 70, `<circle r="26" fill="${C.amber}"/>${T(0, 12, '?', 36, '#111')}`, 'a-pop', `@+${(0.9 + k * 0.32).toFixed(2)}`); }).join('')}`);
    }],
    ["I've worked at Microsoft", () => {
      // Top-down F1 car pointing right; each employer is a sticker that lands as its name is spoken.
      const stickers = [['Microsoft', -230, -60, '@w:microsoft'], ['IBM', -40, -60, '@w:ibm'], ['Accenture', -230, 60, '@w:accenture'], ['Capgemini', 30, 60, '@w:capgemini'], ['Goldman Sachs', 320, 0, '@w:goldman']];
      const wheel = (x, y) => `<rect x="${x - 46}" y="${y - 26}" width="92" height="52" rx="14" fill="#111" stroke="#3f3f46" stroke-width="6"/>`;
      return svg(`<g class="a-drive" data-at="@+0" data-from="-1700"><g transform="translate(780,330) scale(1.05)">
          ${wheel(-330, -128)}${wheel(-330, 128)}${wheel(270, -118)}${wheel(270, 118)}
          <path d="M-300 -120 L-300 120 M270 -100 L270 100" stroke="#3f3f46" stroke-width="10"/>
          <rect x="-470" y="-150" width="56" height="300" rx="10" fill="#9f1239"/>
          <rect x="455" y="-140" width="46" height="280" rx="10" fill="#9f1239"/>
          <path d="M-430 -42 L-330 -100 L60 -104 L130 -52 L470 -24 Q500 0 470 24 L130 52 L60 104 L-330 100 L-430 42 Z" fill="#e11d48"/>
          <path d="M100 -18 L470 -8 M100 18 L470 8" stroke="#fff" stroke-opacity=".45" stroke-width="5"/>
          <ellipse cx="60" cy="0" rx="70" ry="34" fill="#0b0b0b"/><circle cx="48" cy="0" r="20" fill="${C.amber}"/>
          <path d="M120 -30 Q150 0 120 30" stroke="#94a3b8" stroke-width="8" fill="none"/>
          ${stickers.map(([t, x, y, at]) => { const w = t.length * 23 + 34; return `<g class="a-pop" data-at="${at}"><rect x="${x - w / 2}" y="${y - 27}" width="${w}" height="54" rx="9" fill="#fff"/>${T(x, y + 14, t, 40, '#111', '', '', 900)}</g>`; }).join('')}
        </g></g>
        ${T(800, 660, 'Microsoft · IBM · Accenture · Capgemini · Goldman Sachs', 44, C.mute, 'a-fade', '@w:goldman', 700)}`);
    }],
    ['and I have over 600 repos', () => svg(`
        <path id="track" d="M 300 360 A 500 230 0 1 0 1300 360 A 500 230 0 1 0 300 360" fill="none" stroke="${C.dim}" stroke-width="34"/>
        <path d="M 300 360 A 500 230 0 1 0 1300 360 A 500 230 0 1 0 300 360" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3" stroke-dasharray="18 18"/>
        <g class="a-motion" data-at="@+0" data-path="#track" data-dur="3.2" data-laps="3"><rect x="-26" y="-12" width="52" height="24" rx="8" fill="#e11d48"/><circle cx="6" cy="0" r="7" fill="${C.amber}"/></g>
        <text x="800" y="370" font-size="150" font-weight="900" fill="#fff" text-anchor="middle"><tspan class="a-count" data-at="@+0" data-to="600" data-dur="2.4">0</tspan><tspan fill="${C.amber}">+</tspan></text>
        ${T(800, 440, 'repos on GitHub', 52, C.amber, 'a-rise', '@w:github')}`)],
    ['I love the creative process', () => svg(`
        ${ga(520, 330, I.helmet(), 'a-pop', '@+0', 1.6)}${T(520, 520, 'Driver', 60, '#fff', 'a-rise', '@+0.2')}
        <path class="a-draw" data-at="@w:creative" data-dur="0.6" pathLength="1" d="M700 330 L900 330 M870 300 L900 330 L870 360" stroke="${C.amber}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        ${ga(1100, 330, I.pilot(), 'a-pop', '@w:sharing', 1.8)}${T(1100, 520, 'Pilot', 60, C.amber, 'a-rise', '@w:sharing')}`)],
    ['I know newcomers', () => svg(`
        <path d="M260 120 L260 560 L1340 560" stroke="${C.mute}" stroke-width="5" fill="none"/>
        ${T(280, 100, 'New hires (entry level)', 40, C.mute, 'a-fade', '@+0', 700, 'start')}
        <path class="a-draw" data-at="@w:newcomers" data-dur="1.8" pathLength="1" d="M280 180 C 520 190, 620 260, 820 360 S 1120 500, 1320 520" stroke="${C.red}" stroke-width="10" fill="none" stroke-linecap="round"/>
        ${T(1320, 470, '↓ harder to get in', 46, C.red, 'a-rise', '@w:hard', 800, 'end')}
        <g class="a-pop" data-at="@w:help"><rect x="520" y="230" width="560" height="110" rx="24" fill="${C.amber}"/>${T(800, 305, 'I want to help.', 60, '#111', '', '', 900)}</g>`)],
    ['This is not a hard-sell community', () => {
      const dots = [];
      for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) dots.push([800 - r * 52 + c * 104, 160 + r * 90, r]);
      return svg(`${dots.map(([x, y, r], i) => ga(x, y, `<circle r="30" fill="${r === 0 ? C.amber : C.mute}"/>${r === 0 ? T(0, 12, '$', 34, '#111') : ''}`, 'a-pop', `@+${(i * 0.04).toFixed(2)}`)).join('')}
        <g class="a-rise" data-at="@+0.3"><rect x="1040" y="140" width="330" height="80" rx="12" fill="${C.red}" fill-opacity=".2" stroke="${C.red}" stroke-width="4"/>${T(1205, 193, 'GET RICH QUICK', 36, C.red)}</g>
        <path class="a-draw" data-at="@w:hardsell" data-dur="0.4" pathLength="1" d="M440 120 L1180 640" stroke="${C.red}" stroke-width="18" stroke-linecap="round"/>
        <path class="a-draw" data-at="@w:hardsell" data-dur="0.4" pathLength="1" d="M1180 120 L440 640" stroke="${C.red}" stroke-width="18" stroke-linecap="round"/>
        ${T(800, 700, 'No hard sell. No pyramid.', 54, '#fff', 'a-rise', '@w:community')}`);
    }],
    ['Our goal is to make it easier', () => svg(`
        <path class="a-draw a-out" data-at="@+0" data-out="@w:easier" data-dur="1" pathLength="1" d="M200 360 C 300 120, 380 600, 480 300 S 620 140, 660 480 S 820 640, 860 260 S 1000 80, 1060 420 S 1260 560, 1400 360" stroke="${C.mute}" stroke-width="10" fill="none"/>
        <path class="a-draw" data-at="@w:easier" data-dur="0.6" pathLength="1" d="M200 420 L1400 420" stroke="${C.amber}" stroke-width="12" fill="none" stroke-linecap="round"/>
        ${T(800, 340, 'Simple.', 110, '#fff', 'a-pop', '@w:easier', 900)}`)],
    ['to help yourself', () => {
      const cols = 15, rows = 7, cx = 7, cy = 3;
      let dots = '';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const d = Math.hypot(c - cx, r - cy);
        dots += `<circle class="a-light" data-at="@+${(0.3 + d * 0.16).toFixed(2)}" cx="${240 + c * 80}" cy="${120 + r * 76}" r="16" fill="${C.dim}"/>`;
      }
      return svg(`${dots}<g class="a-pop" data-at="@w:selflearning"><rect x="510" y="290" width="580" height="100" rx="22" fill="#06080f" stroke="${C.amber}" stroke-width="4"/>${T(800, 357, 'Self-learning spreads', 52, '#fff')}</g>`);
    }],
    ['We also connect you', () => {
      const net = network({ seed: 23, n: 24, w: 1500, h: 600, ox: 50, oy: 40, at: '@+0', step: 0.05, edgeAt: '@+0.4', extraEdges: 2 });
      const partners = [2, 7, 11, 15, 19];
      const pc = [C.amber, C.green, C.pink, C.violet, C.amber];
      const route = partners.map((i, k) => `${k ? 'L' : 'M'}${net.pts[i][0].toFixed(0)} ${net.pts[i][1].toFixed(0)}`).join(' ');
      return svg(`${net.svg}
        ${partners.map((i, k) => ga(net.pts[i][0].toFixed(0), net.pts[i][1].toFixed(0), `<circle r="30" fill="${pc[k]}"/>`, 'a-pop', '@w:partners')).join('')}
        <path class="a-draw" data-at="@w:roadmap" data-dur="1" pathLength="1" d="${route}" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/>
        ${T(800, 700, 'Network effect: partners on your roadmap', 46, '#fff', 'a-rise', '@w:partners')}`);
    }],
  ],
  S3: [
    ["We're not tied", () => {
      const spokes = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [800 + Math.cos(a) * 280, 380 + Math.sin(a) * 230]; });
      const mesh = spokes.map((p, i) => { const q = spokes[(i + 3) % 10]; const q2 = spokes[(i + 1) % 10]; return `<path class="a-draw" data-at="@w:lab" data-dur="0.6" pathLength="1" d="M${p[0].toFixed(0)} ${p[1].toFixed(0)} L${q[0].toFixed(0)} ${q[1].toFixed(0)} M${p[0].toFixed(0)} ${p[1].toFixed(0)} L${q2[0].toFixed(0)} ${q2[1].toFixed(0)}" stroke="${C.green}" stroke-width="4" fill="none"/>`; }).join('');
      const hubEdges = spokes.map((p) => `<path d="M800 380 L${p[0].toFixed(0)} ${p[1].toFixed(0)}" stroke="${C.mute}" stroke-width="4"/>`).join('');
      return svg(`<g class="a-fade a-out" data-at="@+0" data-out="@w:lab">${hubEdges}<circle cx="800" cy="380" r="60" fill="${C.red}"/>${T(800, 392, 'one lab', 30, '#fff')}</g>
        ${mesh}${spokes.map((p, i) => ga(p[0].toFixed(0), p[1].toFixed(0), `<circle r="22" fill="${C.sky}"/>`, 'a-pop', `@+${(i * 0.03).toFixed(2)}`)).join('')}
        <g class="a-rise" data-at="@w:frontier">${['OpenAI', 'Claude', 'Gemini'].map((n, i) => `<rect x="${380 + i * 300}" y="20" width="240" height="70" rx="35" fill="#0f1830" stroke="${C.ink}" stroke-opacity=".4" stroke-width="3"/>${T(500 + i * 300, 67, n, 36, '#fff')}`).join('')}</g>
        ${T(800, 700, 'Centralised  →  Decentralised', 50, '#fff', 'a-rise', '@w:lab')}`);
    }],
    ['We show you different ways', () => {
      const ends = [100, 200, 300, 400, 500, 600];
      const cols = [C.sky, C.green, C.pink, C.violet, C.amber, C.sky];
      return svg(`${ga(240, 350, `<circle r="40" fill="${C.amber}"/>`, 'a-pop', '@+0')}
        ${ends.map((y, i) => `<path class="a-draw" data-at="@+${(0.2 + i * 0.12).toFixed(2)}" data-dur="0.8" pathLength="1" d="M280 350 C 600 350, 800 ${y}, 1260 ${y}" stroke="${cols[i]}" stroke-width="7" fill="none"/>${ga(1300, y, I.check(cols[i]), 'a-pop', `@+${(0.9 + i * 0.12).toFixed(2)}`, 0.45)}`).join('')}
        ${T(800, 700, 'Many ways that work', 54, '#fff', 'a-rise', '@w:ways')}`);
    }],
    ['We believe the future is bright', () => svg(`
        <path d="M200 600 L1400 600" stroke="${C.dim}" stroke-width="4"/>
        <path id="jcurve" class="a-draw" data-at="@+0" data-dur="1.6" pathLength="1" d="M200 420 C 420 560, 620 600, 820 520 S 1180 260, 1400 90" stroke="${C.sky}" stroke-width="10" fill="none" stroke-linecap="round"/>
        <g class="a-pop" data-at="@w:jobs"><circle cx="1400" cy="90" r="22" fill="${C.amber}"/><rect x="1120" y="110" width="250" height="70" rx="14" fill="${C.amber}"/>${T(1245, 158, 'More jobs', 40, '#111', '', '', 900)}</g>
        ${T(200, 660, 'today', 34, C.mute, 'a-fade', '@+0.4', 700, 'start')}
        <g class="a-motion" data-at="@w:delivery" data-path="#jcurve" data-dur="2.2"><g transform="scale(1.2)">${I.plane()}</g></g>
        ${T(560, 220, 'Delivery Pilots', 84, '#fff', 'a-rise', '@w:delivery', 900)}`)],
    ['as AI takes over', () => {
      const widths = [520, 380, 600, 300, 460, 540, 260];
      return svg(`<rect x="300" y="80" width="760" height="500" rx="18" fill="#0b1226" stroke="${C.dim}" stroke-width="4"/>
        ${widths.map((w, i) => `<rect class="a-type" data-at="@+${(0.1 + i * 0.22).toFixed(2)}" x="${340 + (i % 3) * 30}" y="${120 + i * 62}" width="${w}" height="26" rx="8" fill="${[C.sky, C.violet, C.green][i % 3]}" fill-opacity=".75"/>`).join('')}
        ${ga(1270, 330, `<circle r="90" fill="none" stroke="${C.green}" stroke-width="8"/><path d="M-36 4 L-10 30 L40 -26" fill="none" stroke="${C.green}" stroke-width="12" stroke-linecap="round"/>`, 'a-pop', '@w:integration')}
        ${T(1270, 480, 'AI integrates', 44, C.green, 'a-rise', '@w:integration')}`);
    }],
    ['routine admin', () => svg(`
        ${[0, 1, 2].map((i) => `<g transform="translate(${560 + i * 240},140)"><g class="a-pack" data-at="@+${(0.3 + i * 0.3).toFixed(2)}" data-dx="${240 - i * 240}"><rect x="-36" y="-36" width="72" height="72" rx="12" fill="${[C.sky, C.green, C.pink][i]}"/></g></g>`).join('')}
        <g transform="translate(800,430) scale(2.2)">${I.box('lid1')}</g>
        <g class="a-lid" data-at="@w:value" data-target="#lid1"></g>
        ${T(800, 690, 'We deliver value', 60, '#fff', 'a-rise', '@w:delivering')}`)],
    ['pilots who travel', () => svg(`
        <path id="route" d="M120 520 C 500 200, 1100 200, 1480 420" stroke="#fff" stroke-opacity=".25" stroke-width="4" stroke-dasharray="14 14" fill="none"/>
        <g class="a-motion" data-at="@+0" data-path="#route" data-dur="2.8"><g transform="scale(1.6)">${I.plane()}</g><g transform="translate(-10,70) scale(.6)">${I.box()}</g></g>
        ${T(800, 690, 'across vast distances', 54, C.mute, 'a-rise', '@w:vast', 700)}`)],
    ['new resources and create abundance', () => svg(`
        <g transform="translate(800,470) scale(2.2)">${I.box('lid2')}</g>
        <g class="a-lid" data-at="@+0" data-target="#lid2" data-open="1"></g>
        ${[[-260, -150, C.sky], [-120, -260, C.green], [40, -300, C.pink], [200, -240, C.violet], [300, -120, C.amber], [-330, -10, C.sky]].map(([x, y, c], i) => ga(800 + x, 420 + y, I.gem(c), 'a-burst', `@+${(0.25 + i * 0.08).toFixed(2)}`, 1.4)).join('')}
        ${T(800, 700, 'Abundance', 64, C.amber, 'a-rise', '@w:abundance', 900)}`)],
    ['With AI, new jobs', () => svg(`
        ${[300, 800, 1300].map((x, k) => `<g transform="translate(${x},460) scale(1.5)">${I.box(`lid3${k}`)}</g><g class="a-lid" data-at="@+${(k * 0.5).toFixed(2)}" data-target="#lid3${k}" data-open="1"></g>
          ${[[-90, -130], [0, -180], [90, -130]].map(([dx, dy], i) => ga(x + dx, 460 + dy, I.gem([C.green, C.amber, C.pink][(i + k) % 3]), 'a-burst', `@+${(0.25 + k * 0.5 + i * 0.08).toFixed(2)}`, 1.1)).join('')}`).join('')}
        ${T(800, 680, 'New jobs · new resources', 54, '#fff', 'a-rise', '@w:unlock')}`)],
    ['and pilots will find them', () => {
      const cells = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) cells.push([340 + c * 186, 110 + r * 160, r * 6 + c]);
      const reveal = [3, 8, 13, 5, 16];
      return svg(`${cells.map(([x, y, i]) => `<g><rect x="${x - 80}" y="${y - 65}" width="160" height="130" rx="14" fill="#0f1830" stroke="${C.dim}" stroke-width="3"/>${reveal.includes(i) ? '' : T(x, y + 20, '?', 60, '#8592b5')}</g>`).join('')}
        ${reveal.map((i, k) => { const [x, y] = cells[i]; return `<rect class="a-fade" data-at="@+${(0.5 + k * 0.4).toFixed(2)}" x="${x - 80}" y="${y - 65}" width="160" height="130" rx="14" fill="#13213d" stroke="${C.amber}" stroke-width="4"/>${ga(x, y, I.gem([C.sky, C.green, C.pink, C.amber, C.violet][k]), 'a-pop', `@+${(0.6 + k * 0.4).toFixed(2)}`, 1.2)}`; }).join('')}
        ${T(800, 640, 'UNKNOWN  →  KNOWN', 58, '#fff', 'a-rise', '@w:know', 900)}`);
    }],
    ['For the future', () => svg(`
        <rect x="80" y="420" width="1440" height="120" rx="10" fill="#0f1830"/>
        <path d="M120 480 L1480 480" stroke="#fff" stroke-opacity=".35" stroke-width="6" stroke-dasharray="40 30"/>
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => ga(220 + i * 190, 400, I.plane(i === 0 ? C.amber : C.ink), 'a-left', `@+${(0.15 + i * 0.22).toFixed(2)}`, 1.3)).join('')}
        ${T(800, 260, 'More pilots', 96, '#fff', 'a-rise', '@w:people', 900)}`)],
    ['with the courage', () => center(big('Courage', 'a-pop', '@w:courage', '#fff', 200), `<div class="underline a-strike" data-at="@w:courage"></div>`, sub('to become pilots', '@w:pilots'))],
    ["we don't end up", () => {
      const r = rng(5);
      const small = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [800 + Math.cos(a) * (300 + r() * 60), 380 + Math.sin(a) * (220 + r() * 40)]; });
      return svg(`${small.map(([x, y]) => `<path d="M800 380 L${x.toFixed(0)} ${y.toFixed(0)}" stroke="${C.red}" stroke-opacity=".5" stroke-width="3"/>`).join('')}
        ${small.map(([x, y], i) => ga(x.toFixed(0), y.toFixed(0), `<circle r="16" fill="${C.mute}"/>`, 'a-pop', `@+${(i * 0.03).toFixed(2)}`)).join('')}
        ${ga(800, 380, `<circle r="80" fill="${C.red}"/>`, 'a-pop', '@+0')}${ga(800, 270, I.crown(), 'a-drop', '@w:autocratic', 1.3)}
        ${T(800, 700, '⚠ Risk: an autocratic order', 52, C.red, 'a-rise', '@w:autocratic')}`);
    }],
    ['stays meaningful', () => center(big('Meaningful', 'a-pop', '@w:meaningful', C.amber, 170), sub('for all of us', '@w:all'))],
    ["I'm passionate about self-learning", () => svg(`
        <g transform="translate(800,365)">
          <g class="a-pop" data-at="@+0"><circle cx="0" cy="-115" r="230" fill="${C.pink}" fill-opacity=".28"/></g>
          <g class="a-pop" data-at="@w:love"><circle cx="-140" cy="85" r="230" fill="${C.amber}" fill-opacity=".28"/></g>
          <g class="a-pop" data-at="@w:help"><circle cx="140" cy="85" r="230" fill="${C.sky}" fill-opacity=".28"/></g>
          ${T(0, -230, 'What you love', 46, '#fff', 'a-fade', '@+0.2')}${T(-220, 180, 'Good at', 46, '#fff', 'a-fade', '@w:love')}${T(220, 180, 'Paid for', 46, '#fff', 'a-fade', '@w:help')}
          <g class="a-pop" data-at="@w:there"><circle r="72" fill="#fff"/>${T(0, 14, 'ikigai', 40, '#111', '', '', 900)}</g>
        </g>`)],
    ['We share our work', () => svg(`
        ${ga(420, 360, I.person(C.ink), 'a-pop', '@+0', 2)}${ga(1180, 360, I.person(C.ink), 'a-pop', '@+0.1', 2)}
        <path id="arc" d="M480 290 Q800 60 1120 290" fill="none" stroke="${C.dim}" stroke-width="4" stroke-dasharray="10 12"/>
        <g class="a-motion" data-at="@+0.4" data-path="#arc" data-dur="1.2" data-yoyo="3"><circle r="22" fill="${C.amber}"/></g>
        ${T(800, 620, 'Share  →  motivate', 60, '#fff', 'a-rise', '@w:motivated', 900)}`)],
  ],
  S4: [
    ['Maybe you run a one-person company', () => svg(`
        ${ga(420, 320, I.person(C.amber), 'a-pop', '@+0', 2.6)}${T(420, 540, '1-person company', 54, '#fff', 'a-rise', '@w:company')}
        ${T(800, 340, 'or', 60, C.mute, 'a-fade', '@w:or', 700)}
        ${ga(1180, 330, I.building(), 'a-pop', '@w:enterprise', 1.3)}${T(1180, 540, 'Large enterprise', 54, '#fff', 'a-rise', '@w:enterprise')}`)],
    ['Either way', () => center(big('Welcome.', 'a-pop', '@w:welcome', C.amber, 180))],
    ["This isn't only for people", () => center(sub('Not only for business owners', '@+0', 'a-rise', C.mute), big('Freedom', 'a-pop', '@w:freedom', '#fff', 190), sub('and what’s real for you', '@w:real', 'a-rise', '#fff'))],
    ['feels right', () => svg(`
        ${ga(500, 300, I.check(C.green), 'a-pop', '@w:go', 1.8)}${T(500, 500, 'Go for it.', 60, '#fff', 'a-rise', '@w:go')}
        ${ga(1100, 300, `<circle r="56" fill="none" stroke="${C.sky}" stroke-width="8"/><path d="M-26 0 L26 0" stroke="${C.sky}" stroke-width="10" stroke-linecap="round"/>`, 'a-pop', '@w:fine', 1.8)}${T(1100, 500, 'Or not. Fine.', 60, '#fff', 'a-rise', '@w:fine')}`)],
    ['Everyone has a different ikigai', () => {
      const r = rng(9);
      const flowers = Array.from({ length: 14 }, (_, i) => [180 + (i % 7) * 207, 200 + Math.floor(i / 7) * 260 + r() * 40, i]);
      const P = [[0, -120, C.amber, 'What you love', 0, -215], [-130, 0, C.green, 'Good at', -215, 14], [130, 0, C.sky, 'World needs', 215, 14], [0, 120, C.pink, 'Paid for', 0, 240]];
      return svg(`<g class="a-fade a-out" data-at="@+0" data-out="@w:ikigai">${flowers.map(([x, y, i]) => ga(x, y.toFixed(0), I.ikigai(38, 0.25), 'a-pop', `@+${(i * 0.05).toFixed(2)}`)).join('')}</g>
        <g transform="translate(800,360)">
          ${P.map(([x, y, c, t, lx, ly], i) => `<g class="a-pop" data-at="@w:ikigai"><circle cx="${x}" cy="${y}" r="190" fill="${c}" fill-opacity=".3"/></g>${T(lx, ly, t, 44, '#fff', 'a-fade', `@+${(0.6).toFixed(2)}`)}`).join('')}
          <g class="a-pop" data-at="@w:yours"><circle r="70" fill="#fff"/>${T(0, 14, 'yours', 40, '#111', '', '', 900)}</g>
        </g>`);
    }],
  ],
  S5: [
    ['Delivery Pilot is not just', () => {
      const r = rng(3);
      const ppl = Array.from({ length: 16 }, (_, i) => [200 + (i % 8) * 170, 250 + Math.floor(i / 8) * 190 + r() * 20, i]);
      return svg(`${ppl.map(([x, y, i]) => ga(x, y.toFixed(0), I.person([C.sky, C.amber, C.green, C.pink, C.violet][i % 5]), 'a-pop', `@w:anyone`, 1.2)).join('')}
        ${T(800, 120, 'Business owners', 60, C.mute, 'a-fade', '@+0')}
        ${T(800, 680, 'Anyone building with AI', 64, '#fff', 'a-rise', '@w:anyone', 900)}`);
    }],
    ['The bots solving problems', () => svg(`
        ${ga(800, 140, I.bot(), 'a-pop', '@+0', 1.2)}
        ${ga(400, 420, I.shield(), 'a-pop', '@w:secured', 1.3)}${T(400, 560, 'Secure', 56, '#fff', 'a-rise', '@w:secured')}
        ${ga(800, 420, I.refresh(), 'a-pop', '@w:adapted', 1.2)}${T(800, 560, 'Adapt', 56, '#fff', 'a-rise', '@w:adapted')}
        ${ga(1200, 420, I.target(), 'a-pop', '@w:trained', 1.1)}${T(1200, 560, 'Train', 56, '#fff', 'a-rise', '@w:trained')}`)],
    ['We share our wins', () => svg(`${ga(800, 280, I.trophy(), 'a-pop', '@+0', 2.4)}${T(800, 580, 'Share wins · learn together', 60, '#fff', 'a-rise', '@w:learn', 900)}`)],
    ["bots to manage", () => svg(`
        ${[['Manage', '@w:manage', C.sky], ['Market', '@w:market', C.green], ['Sell', '@w:sell', C.amber]].map(([t, at, c], i) => `${ga(400 + i * 400, 300, I.bot(c), 'a-pop', at, 1.5)}${T(400 + i * 400, 480, t, 60, '#fff', 'a-rise', at)}`).join('')}
        ${T(800, 650, 'your way, in a changing world', 44, C.mute, 'a-fade', '@w:changing', 700)}`)],
    ["We won't hand you the secrets", () => svg(`
        ${ga(500, 320, I.lock(), 'a-pop', '@+0', 1.8)}${T(500, 540, 'No handed-over secrets', 44, C.mute, 'a-rise', '@w:secrets', 700)}
        ${ga(1100, 320, I.compass(), 'a-spin', '@w:show', 1.8)}${T(1100, 540, 'Find them yourself', 52, '#fff', 'a-rise', '@w:yourself')}`)],
    ["There's no single way", () => {
      const ends = [130, 260, 390, 520];
      return svg(`${ga(260, 330, `<circle r="36" fill="${C.amber}"/>`, 'a-pop', '@+0')}
        ${ends.map((y, i) => `<path class="a-draw" data-at="@+${(0.15 + i * 0.12).toFixed(2)}" data-dur="0.7" pathLength="1" d="M300 330 C 640 330, 820 ${y}, 1300 ${y}" stroke="${[C.sky, C.green, C.pink, C.violet][i]}" stroke-width="8" fill="none"/>`).join('')}
        ${T(800, 680, 'No single way to solve a problem', 60, '#fff', 'a-rise', '@w:single', 900)}`);
    }],
    ['You can start', () => shot('assets/images/skool-roadmap.png', 'Start: business agent courses', '@+0', true)],
  ],
  S6: [
    ["I've ridden the tech waves", () => svg(`
        ${[0, 1, 2].map((k) => `<path class="a-draw" data-at="@+${(k * 0.2).toFixed(2)}" data-dur="1.4" pathLength="1" d="M60 ${420 + k * 70} Q 260 ${300 + k * 70} 460 ${420 + k * 70} T 860 ${420 + k * 70} T 1260 ${420 + k * 70} T 1660 ${420 + k * 70}" stroke="${[C.sky, C.violet, C.dim][k]}" stroke-width="${10 - k * 2}" fill="none"/>`).join('')}
        ${T(800, 220, 'Tech waves', 96, '#fff', 'a-rise', '@w:waves', 900)}`)],
    ['My LinkedIn network', () => center(`<div class="big a-pop" data-at="@+0" style="font-size:200px"><span class="a-count" data-at="@+0" data-to="30000" data-dur="1.6" data-sep="1">0</span></div>`, sub('people in my LinkedIn network', '@w:people', 'a-rise', '#fff'))],
    ["and I'm one of about 1 percent", () => {
      let dots = '';
      for (let i = 0; i < 100; i++) dots += `<circle class="a-fade" data-at="@+${(i * 0.008).toFixed(3)}" cx="${300 + (i % 20) * 52}" cy="${120 + Math.floor(i / 20) * 52}" r="17" fill="${i === 57 ? C.amber : C.dim}"/>`;
      return svg(`${dots}<g transform="translate(${300 + 17 * 52},${120 + 2 * 52})"><circle class="a-pop" data-at="@w:percent" r="34" fill="none" stroke="${C.amber}" stroke-width="6"/></g>
        ${T(800, 520, 'Top 1% of contractors', 72, '#fff', 'a-rise', '@w:contractors', 900)}
        ${T(800, 620, '40+ contracts delivered', 52, C.amber, 'a-rise', '@w:delivered')}`);
    }],
    ['get recruiter calls', () => svg(`
        ${ga(500, 320, I.phone(), 'a-ring', '@w:recruiter', 2)}${T(500, 560, 'Recruiter calls', 56, '#fff', 'a-rise', '@w:recruiter')}
        <g class="a-fade" data-at="@w:overlay"><path d="M920 140 L920 100 L960 100 M1360 100 L1400 100 L1400 140 M1400 500 L1400 540 L1360 540 M960 540 L920 540 L920 500" stroke="${C.green}" stroke-width="8" fill="none"/>${T(1160, 300, 'LIVE', 44, C.red)}${T(1160, 360, 'overlay', 56, '#fff')}</g>
        ${T(1160, 610, 'Tools to win enterprise customers', 38, C.mute, 'a-fade', '@w:enterprise', 700)}`)],
    ["I've used AI agents", () => svg(`
        ${ga(450, 330, I.person(C.ink), 'a-pop', '@+0', 2.2)}${ga(1150, 330, I.bot(C.sky), 'a-pop', '@w:agents', 1.7)}
        <path class="a-draw" data-at="@w:automations" data-dur="0.6" pathLength="1" d="M560 330 L1040 330" stroke="${C.amber}" stroke-width="8"/>
        ${[0, 1, 2].map((k) => `<circle class="a-pulse" data-at="@+${(1 + k * 0.5).toFixed(2)}" cx="560" cy="330" r="12" fill="${C.amber}"/>`).join('')}
        ${T(800, 560, 'Humans + automations', 60, '#fff', 'a-rise', '@w:automations', 900)}`)],
    ["And there isn't just one role", () => svg(`
        ${[0, 1, 2, 3, 4].map((i) => `<g><rect class="a-fade" data-at="@+${(0.2 + i * 0.15).toFixed(2)}" x="${210 + i * 250}" y="120" width="180" height="300" rx="10" fill="#0f1830" stroke="${C.dim}" stroke-width="4"/><rect class="a-door" data-at="@w:opening" x="${210 + i * 250}" y="120" width="180" height="300" rx="10" fill="${[C.sky, C.green, C.pink, C.violet, C.amber][i]}" fill-opacity=".85"/></g>`).join('')}
        ${T(800, 540, 'Forward Deployed Engineer', 72, C.amber, 'a-rise', '@w:forward', 900)}
        ${T(800, 620, 'and many more new roles', 44, C.mute, 'a-fade', '@w:forward', 700)}`)],
    ['Focus on getting certifications', () => svg(`
        ${ga(800, 170, `<circle r="110" fill="none" stroke="${C.amber}" stroke-width="12"/><circle r="80" fill="${C.amber}" fill-opacity=".2"/>${T(0, 16, 'CERT', 44, '#fff')}`, 'a-pop', '@+0', 1)}
        ${T(800, 360, 'Frontier-lab certifications', 56, '#fff', 'a-rise', '@w:frontier', 900)}
        ${[['Anthropic', '@w:anthropic'], ['OpenAI', '@w:openai'], ['Microsoft', '@w:microsoft'], ['NVIDIA', '@w:nvidia']].map(([n, at], i) => `<g class="a-pop" data-at="${at}"><rect x="${185 + i * 315}" y="420" width="285" height="84" rx="42" fill="#0f1830" stroke="${[C.amber, C.green, C.sky, C.green][i]}" stroke-width="4"/>${T(327 + i * 315, 476, n, 42, '#fff')}</g>`).join('')}
        ${T(800, 640, 'We help you find your path', 56, C.amber, 'a-rise', '@w:path', 900)}`)],
  ],
  S7: [
    ['This is a self-learning journey', () => svg(`
        <path class="a-draw" data-at="@+0" data-dur="1.4" pathLength="1" d="M800 700 C 760 560, 620 520, 700 400 S 860 220, 800 90" stroke="${C.amber}" stroke-width="14" fill="none" stroke-linecap="round"/>
        ${T(800, 380, 'Journey', 110, '#fff', 'a-pop', '@w:journey', 900)}`)],
    ["I can't promise to build you", () => center(strikeWrap('$10,000 / month', '@w:tenthousanddollaramonth', 140, C.mute), sub('Not for everyone, and that’s OK', '@w:everyone'))],
    ["It's a journey", () => svg(`
        <path id="walk" d="M120 520 C 500 420, 1000 620, 1480 400" stroke="${C.dim}" stroke-width="6" fill="none"/>
        <g class="a-motion" data-at="@+0" data-path="#walk" data-dur="4"><circle r="26" fill="${C.amber}"/><circle cx="0" cy="-60" r="26" fill="${C.sky}"/></g>
        ${T(800, 220, 'Long-term friends', 90, '#fff', 'a-rise', '@w:friends', 900)}`)],
    ['Here, we learn from each other', () => svg(`
        ${ga(500, 330, `<circle r="70" fill="${C.sky}"/>`, 'a-pop', '@+0')}${ga(1100, 330, `<circle r="70" fill="${C.green}"/>`, 'a-pop', '@+0.1')}
        <path class="a-draw" data-at="@+0.3" data-dur="0.5" pathLength="1" d="M590 300 L1010 300 M980 280 L1010 300 L980 320" stroke="#fff" stroke-width="7" fill="none"/>
        <path class="a-draw" data-at="@+0.6" data-dur="0.5" pathLength="1" d="M1010 360 L590 360 M620 340 L590 360 L620 380" stroke="#fff" stroke-width="7" fill="none"/>
        ${T(800, 560, 'Learn  >  compete', 72, '#fff', 'a-rise', '@w:compete', 900)}`)],
    ['Come and join us', () => {
      const r = rng(17);
      const pts = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return [800 + Math.cos(a) * 300, 330 + Math.sin(a) * 220, 800 + (r() - 0.5) * 1500, 330 + (r() - 0.5) * 700]; });
      return svg(`${pts.map(([x, y, fx, fy], i) => `<g class="a-gather" data-at="@+${(i * 0.06).toFixed(2)}" data-dx="${(fx - x).toFixed(0)}" data-dy="${(fy - y).toFixed(0)}"><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="22" fill="${[C.sky, C.amber, C.green, C.pink][i % 4]}"/></g>`).join('')}
        ${T(800, 360, 'Join us', 96, '#fff', 'a-pop', '@w:join', 900)}`);
    }],
  ],
  S8: [
    ['These are the building blocks', () => svg(`
        ${T(800, 690, 'for solving problems: job or business', 46, C.amber, 'a-rise', '@w:solving')}
        ${[[640, 560], [800, 560], [960, 560], [720, 440], [880, 440], [800, 320]].map(([x, y], i) => `<g class="a-drop" data-at="@+${(0.1 + i * 0.25).toFixed(2)}"><rect x="${x - 76}" y="${y - 56}" width="152" height="112" rx="10" fill="${[C.sky, C.green, C.pink, C.violet, C.amber, '#fff'][i]}" fill-opacity=".85"/></g>`).join('')}
        ${T(800, 150, 'Building blocks', 96, '#fff', 'a-rise', '@w:blocks', 900)}`)],
    ['The more pilots there are', () => svg(`
        ${[...Array(8)].map((_, i) => ga(260 + (i % 4) * 160, 220 + Math.floor(i / 4) * 150, I.plane(C.amber), 'a-pop', `@+${(0.1 + i * 0.12).toFixed(2)}`, 1)).join('')}
        ${ga(1180, 300, I.crown(), 'a-shrink', '@w:authoritarian', 2)}
        ${T(500, 600, 'More pilots', 56, C.amber, 'a-rise', '@+0.2')}${T(1180, 600, 'Less control', 56, C.mute, 'a-rise', '@w:authoritarian')}`)],
    ['in no-code', () => svg(`
        <g class="a-left" data-at="@w:nocode">${[0, 1, 2].map((i) => `<rect x="${260 + i * 130}" y="${220 + (i % 2) * 40}" width="110" height="110" rx="16" fill="${[C.sky, C.green, C.pink][i]}"/>`).join('')}${T(450, 520, 'No-code', 64, '#fff')}</g>
        <g class="a-right" data-at="@w:coded">${T(1150, 340, '</>', 170, C.amber, '', '', 900)}${T(1150, 520, 'Code', 64, '#fff')}</g>`)],
    ['build business or', () => svg(`
        ${ga(450, 260, I.shop(), 'a-pop', '@w:business', 1.4)}${ga(1150, 260, I.building(), 'a-pop', '@w:enterprise', 1.1)}
        ${T(800, 280, 'or', 60, C.mute, 'a-fade', '@w:enterprise', 700)}
        ${T(800, 530, 'Business or enterprise solutions', 72, '#fff', 'a-rise', '@w:solutions', 900)}
        ${T(800, 620, 'and fix them when problems come up', 46, C.amber, 'a-rise', '@w:fix')}`)],
    ["You won't have to depend", () => svg(`
        ${ga(300, 340, `<circle r="60" fill="${C.amber}"/>`, 'a-pop', '@+0')}
        <path class="a-out" data-at="@+0" data-out="@w:vendor" d="M360 340 L1210 340" stroke="${C.red}" stroke-width="10" stroke-dasharray="40 16"/>
        <g class="a-out" data-at="@+0" data-out="@w:vendor">${ga(1300, 340, `<rect x="-90" y="-60" width="180" height="120" rx="14" fill="#0f1830" stroke="${C.red}" stroke-width="6"/>${T(0, 12, 'one vendor', 30, C.red)}`, 'a-pop', '@+0')}</g>
        ${[120, 240, 440, 560].map((y, i) => `<path class="a-draw" data-at="@w:vendor" data-dur="0.6" pathLength="1" d="M360 340 C 700 340, 900 ${y}, 1180 ${y}" stroke="${[C.sky, C.green, C.pink, C.violet][i]}" stroke-width="6" fill="none"/>${ga(1240, y, `<circle r="28" fill="${[C.sky, C.green, C.pink, C.violet][i]}"/>`, 'a-pop', '@w:vendor')}`).join('')}
        ${T(800, 690, 'No single-vendor dependence', 54, '#fff', 'a-rise', '@w:vendor', 900)}`)],
  ],
  S9: [
    ['Onsite, we meet weekly', () => svg(`
        ${ga(800, 280, `${I.calendar()}${T(0, 50, 'WED', 56, '#fff')}`, 'a-pop', '@+0', 1.8)}
        ${T(800, 580, 'Weekly · mostly Wednesdays', 60, '#fff', 'a-rise', '@w:wednesdays', 900)}`)],
    ['in Cambridge, London', () => {
      // Simplified Great Britain outline (lon, lat), equirectangular with cos(54°) scaling.
      const GB = [[-5.0,58.6],[-3.0,58.65],[-3.1,57.7],[-1.8,57.6],[-2.1,57.1],[-2.5,56.6],[-3.0,56.05],[-2.1,55.9],[-1.6,55.1],[-1.2,54.6],[-0.4,54.3],[0.1,53.6],[0.3,53.1],[1.7,52.7],[1.6,52.0],[0.9,51.55],[1.4,51.2],[0.3,50.8],[-1.0,50.75],[-2.0,50.6],[-3.5,50.3],[-5.0,50.0],[-5.7,50.1],[-4.5,51.0],[-3.2,51.45],[-5.2,51.75],[-4.2,52.3],[-4.7,52.9],[-3.1,53.35],[-3.0,53.85],[-3.4,54.4],[-3.1,54.95],[-4.8,54.75],[-5.1,55.4],[-5.6,55.9],[-5.5,56.5],[-6.2,57.5],[-5.1,58.3]];
      const k = 82, X = (lon) => 330 + (lon + 6.3) * k * 0.588, Y = (lat) => 8 + (58.7 - lat) * k;
      const outline = GB.map(([lo, la], i) => `${i ? 'L' : 'M'}${X(lo).toFixed(0)} ${Y(la).toFixed(0)}`).join(' ') + ' Z';
      const cities = [['Cambridge', 0.12, 52.2, '@w:cambridge', 170], ['London', -0.13, 51.5, '@w:london', 260], ['Reading', -0.97, 51.45, '@w:reading', 350], ['Oxford', -1.26, 51.75, '@w:oxford', 440]];
      const next = [['Birmingham', -1.9, 52.48], ['Manchester', -2.24, 53.48], ['Bristol', -2.59, 51.45], ['Leeds', -1.55, 53.8], ['Edinburgh', -3.19, 55.95]];
      return svg(`<path class="a-draw" data-at="@+0" data-dur="1.2" pathLength="1" d="${outline}" fill="none" stroke="${C.sky}" stroke-width="4"/>
        <path class="a-fade" data-at="@+0.6" d="${outline}" fill="#0f1830"/>
        ${cities.map(([n, lo, la, at, ly]) => `${ga(X(lo).toFixed(0), Y(la).toFixed(0), `<circle r="11" fill="${C.amber}"/>`, 'a-pop', at)}<path class="a-draw" data-at="${at}" data-dur="0.4" pathLength="1" d="M${X(lo).toFixed(0)} ${Y(la).toFixed(0)} L960 ${ly}" stroke="${C.amber}" stroke-opacity=".6" stroke-width="3" fill="none"/>${T(985, ly + 14, n, 48, '#fff', 'a-rise', at, 800, 'start')}`).join('')}
        ${next.map(([n, lo, la], i) => ga(X(lo).toFixed(0), Y(la).toFixed(0), `<circle r="11" fill="none" stroke="${C.green}" stroke-width="4" stroke-dasharray="5 4"/>`, 'a-pop', `@w:more`)).join('')}
        <g class="a-rise" data-at="@w:more"><rect x="950" y="510" width="560" height="120" rx="20" fill="#0f1830" stroke="${C.green}" stroke-width="3"/>${T(1230, 560, 'More cities on the way', 44, C.green, '', '', 900)}${T(1230, 610, 'as the community grows', 40, '#fff', '', '', 700)}</g>`);
    }],
    ['Come along, meet people', () => {
      const r = rng(31);
      const pts = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [800 + Math.cos(a) * 300, 340 + Math.sin(a) * 220, 800 + (r() - 0.5) * 1500, 340 + (r() - 0.5) * 680]; });
      return svg(`${pts.map(([x, y, fx, fy], i) => `<g class="a-gather" data-at="@+${(i * 0.07).toFixed(2)}" data-dx="${(fx - x).toFixed(0)}" data-dy="${(fy - y).toFixed(0)}"><g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) scale(.8)">${I.person([C.sky, C.amber, C.green, C.pink][i % 4])}</g></g>`).join('')}
        ${T(800, 370, 'Meet. Help.', 84, '#fff', 'a-pop', '@w:help', 900)}`);
    }],
    ['The community creates the content', () => svg(`
        ${ga(800, 300, I.flame(), 'a-flame', '@w:fire', 2)}
        ${T(800, 110, 'Community-made content', 60, '#fff', 'a-rise', '@+0', 900)}
        ${T(800, 600, 'Light the fire', 72, C.amber, 'a-rise', '@w:fire', 900)}`)],
    ['We record the onsite meetings', () => center(`<div class="rec a-pop" data-at="@+0"><span class="rec-dot a-blink" data-at="@+0.2"></span>REC</div>`, sub('Recorded and shared in the community', '@w:share', 'a-rise', '#fff'))],
  ],
  S10: [
    ['Our focus is learning', () => center(big('Learn from each other', 'a-pop', '@w:learning', '#fff', 110))],
    ["It's like a real-time strategy game", () => {
      let tiles = '';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) tiles += `<rect x="${260 + c * 120}" y="${80 + r * 100}" width="112" height="92" rx="8" fill="#0f1830" stroke="${C.dim}" stroke-width="2"/>`;
      return svg(`<g class="a-fade" data-at="@+0">${tiles}</g>
        <g class="a-slide" data-at="@+0.4" data-dx="480" data-dy="200"><rect x="276" y="96" width="80" height="60" rx="10" fill="${C.sky}"/></g>
        <g class="a-slide" data-at="@+0.6" data-dx="-360" data-dy="-100"><rect x="1236" y="496" width="80" height="60" rx="10" fill="${C.green}"/></g>
        ${T(800, 650, 'Real-time strategy', 64, '#fff', 'a-rise', '@w:strategy', 900)}`);
    }],
    ["You're not just playing the game", () => svg(`
        ${ga(450, 330, `<rect x="-70" y="-55" width="140" height="110" rx="14" fill="${C.sky}"/>`, 'a-pop', '@+0')}${ga(1150, 330, `<rect x="-70" y="-55" width="140" height="110" rx="14" fill="${C.green}"/>`, 'a-pop', '@+0.1')}
        <path id="trade" d="M540 300 Q800 120 1060 300" fill="none" stroke="${C.dim}" stroke-width="4" stroke-dasharray="10 12"/>
        <g class="a-motion" data-at="@w:trading" data-path="#trade" data-dur="1.1" data-yoyo="3"><g transform="scale(1.2)">${I.gem(C.amber)}</g></g>
        ${T(800, 560, 'Trade knowledge', 80, '#fff', 'a-rise', '@w:trading', 900)}`)],
    ["I'm not here to motivate you", () => center(strikeWrap('Motivation speeches', '@w:motivate', 100, C.mute), big('Learn for yourself.', 'a-rise', '@w:learn', '#fff', 100))],
    ['We record cohorts', () => center(`<div class="rec a-pop" data-at="@+0"><span class="rec-dot a-blink" data-at="@+0.2"></span>REC</div>`, sub('Cohorts recorded · shared openly', '@w:openly', 'a-rise', '#fff'))],
    ['We meet live every Sunday', () => svg(`
        ${ga(800, 240, `${I.calendar()}${T(0, 50, 'SUN', 56, '#fff')}`, 'a-pop', '@+0', 1.6)}
        <g class="a-pop" data-at="@w:live"><rect x="980" y="150" width="200" height="74" rx="37" fill="${C.red}"/>${T(1080, 201, '● LIVE', 40, '#fff')}</g>
        ${T(800, 520, 'Every Sunday', 72, '#fff', 'a-rise', '@w:sunday', 900)}
        <g class="a-pop" data-at="@w:free"><rect x="560" y="570" width="480" height="100" rx="24" fill="${C.amber}"/>${T(800, 640, 'Free courses', 56, '#111', '', '', 900)}</g>`)],
    ['Start with the roadmap', () => `<div class="steps">
        <div class="step a-rise" data-at="@w:roadmap"><b>1</b>Start with the roadmap</div>
        <div class="step a-rise" data-at="@w:phase"><b>2</b>Post your phase</div>
        <div class="step a-rise" data-at="@w:hello"><b>3</b>Say hello</div></div>`],
  ],
  S11: [
        ["This isn't a get-rich-fast offer", () => center(strikeWrap('Get rich fast', '@w:getrichfast', 140))],
    ['We accept the reality', () => svg(`
        <path class="a-draw" data-at="@+0" data-dur="1.2" pathLength="1" d="M100 220 Q 300 120 500 220 T 900 220 T 1300 220 T 1700 220" stroke="${C.sky}" stroke-width="8" fill="none"/>
        ${[...Array(10)].map((_, i) => { const a = (i / 10) * Math.PI * 2; return ga((800 + Math.cos(a) * 260).toFixed(0), (480 + Math.sin(a) * 150).toFixed(0), I.person([C.sky, C.amber, C.green, C.pink][i % 4]), 'a-pop', '@w:together', 0.8); }).join('')}
        ${T(800, 120, 'Change is real', 56, C.mute, 'a-fade', '@w:change', 700)}${T(800, 500, 'Together', 64, '#fff', 'a-pop', '@w:together', 900)}`)],
    ["It's an evolving community", () => {
      const net = network({ seed: 41, n: 30, w: 1500, h: 600, ox: 50, oy: 20, at: '@+0', step: 0.12, colors: [C.sky, C.amber, C.green, C.pink, C.violet], edgeAt: '@+0.3', extraEdges: 1 });
      return svg(`${net.svg}${T(800, 700, 'Built together from your feedback', 52, '#fff', 'a-rise', '@w:feedback', 900)}`);
    }],
    ['Students are always free', () => center(big('Always free', 'a-pop', '@w:free', C.amber, 170), sub('for students', '@+0', 'a-rise', '#fff'))],
    ['Sign up and request access', () => `
      <div class="endcard a-rise" data-at="@+0">
        <div class="ec-left">
          <div class="ec-kicker">Join the community</div>
          <div class="ec-title">Delivery Pilot on Skool</div>
          <div class="ec-url">${SKOOL_URL}</div>
          <div class="ec-free">Students always free · sign up &amp; request access</div>
        </div>
        <div class="ec-qr a-pop" data-at="@+0.4"><img src="assets/images/qr-skool.png" alt="QR code to ${SKOOL_URL}"/><span>Scan to join</span></div>
      </div>`],
  ],
};

// ---------------------------------------------------------------- timing
const loadWords = (id) => JSON.parse(readFileSync(join(AUDIO_DIR, `${id}.words.json`), 'utf8'));
function findPhrase(words, phrase, from) {
  const p = phrase.split(/\s+/).map(norm).filter(Boolean);
  for (let i = from; i < words.length; i++) {
    if (p.every((t, k) => words[i + k] && norm(words[i + k].w) === t)) return i;
  }
  throw new Error(`phrase not found after word ${from}: "${phrase}"`);
}
function findWord(words, token, from) {
  const t = norm(token);
  for (let i = from; i < words.length; i++) if (norm(words[i].w) === t) return i;
  for (let i = from; i < words.length; i++) if (t.length > 3 && norm(words[i].w).startsWith(t)) return i;
  throw new Error(`word not found: "${token}" (from word ${from}: "${words[from]?.w}")`);
}

let t0 = 0;
const scenes = MANIFEST.frames.map((f, si) => {
  const audioDur = Number(probe(join(AUDIO_DIR, `${f.id}.mp3`)).toFixed(2));
  const isLast = si === MANIFEST.frames.length - 1;
  const dur = Number((audioDur + (isLast ? END_HOLD : GAP)).toFixed(2));
  const s = { id: f.id, sid: f.id.toLowerCase(), name: f.name, title: f.title, vo: f.vo, start: Number(t0.toFixed(2)), dur, audioDur, words: loadWords(f.id) };
  t0 += dur;
  return s;
});
const total = Number(t0.toFixed(2));
const abs = (s, sec) => Number((s.start + sec).toFixed(3));

// Beats: resolve phrases to times, then resolve @-placeholders inside each beat.
for (const s of scenes) {
  const defs = SCENES[s.id] || [];
  let cursor = 0;
  s.beats = defs.map(([phrase, fn], bi) => {
    const wi = findPhrase(s.words, phrase, cursor);
    if (bi === 0 && wi !== 0) throw new Error(`${s.id}: first beat must start at the first word`);
    cursor = wi + 1;
    return { wi, fn, phrase };
  });
  s.beats.forEach((b, bi) => {
    b.start = bi === 0 ? s.start : abs(s, Math.max(0, s.words[b.wi].start - 0.12));
    b.end = bi < s.beats.length - 1 ? abs(s, Math.max(0, s.words[s.beats[bi + 1].wi].start - 0.12)) : Number((s.start + s.dur).toFixed(3));
    b.html = b.fn().replace(/data-(at|out|stop|back)="@([^"]+)"/g, (m, attr, spec) => {
      let tt;
      if (spec.startsWith('+')) tt = b.start + Number(spec.slice(1));
      else if (spec.startsWith('w:')) tt = abs(s, s.words[findWord(s.words, spec.slice(2), b.wi)].start);
      else throw new Error(`bad timing spec @${spec}`);
      b.first = Math.min(b.first ?? Infinity, tt);
      if (tt > b.end) console.warn(`  ${s.id} beat "${b.phrase}": @${spec} lands after the beat ends (${tt.toFixed(2)} > ${b.end.toFixed(2)})`);
      tt = Math.min(Math.max(tt, b.start), b.end - 0.2);
      return `data-${attr}="${tt.toFixed(3)}"`;
    });
    if (b.first - b.start > 1.0) console.warn(`  ${s.id} beat "${b.phrase}": stage is empty for ${(b.first - b.start).toFixed(1)}s`);
  });
}

// Captions: real word timings, lines of ≤7 words, breaking after sentence punctuation where possible.
for (const s of scenes) {
  const lines = [];
  let cur = [];
  s.words.forEach((w) => {
    cur.push(w);
    if (cur.length >= 7 || (cur.length >= 3 && /[.!?]['’"]?$/.test(w.w)) || (cur.length >= 5 && /[,:;—]$/.test(w.w))) { lines.push(cur); cur = []; }
  });
  if (cur.length) { if (cur.length <= 2 && lines.length) lines[lines.length - 1].push(...cur); else lines.push(cur); }
  s.lines = lines.map((ws, li) => {
    const start = abs(s, ws[0].start);
    const next = lines[li + 1];
    const end = next ? abs(s, next[0].start) : abs(s, Math.min(s.audioDur + 0.4, s.dur - 0.05));
    return { li, start, end, text: ws.map((w) => w.w).join(' '), words: ws.map((w, k) => ({ w: w.w, at: abs(s, w.start), off: k < ws.length - 1 ? abs(s, ws[k + 1].start) : null })) };
  });
}

// ---------------------------------------------------------------- HTML
const sceneHtml = scenes.map((s, idx) => `      <section id="${s.sid}" class="scene clip" data-start="${s.start}" data-duration="${s.dur}" data-track-index="0" data-track-kind="graphics" style="z-index:${10 + idx}">
        <div class="scene-inner">
          <div class="chapter">${esc(s.name)}</div>
          <div class="aroll" data-layout-allow-occlusion><div class="cam"><img src="assets/images/presenter-1.png" alt="Rifat Erdem Sahin (A-roll placeholder)"/></div></div>
          <div class="stage">
${s.beats.map((b, bi) => `            <div id="${s.sid}-b${bi + 1}" class="beat" data-in="${b.start.toFixed(3)}" data-until="${b.end.toFixed(3)}" data-layout-allow-overlap data-layout-allow-overflow>${b.html}</div>`).join('\n')}
          </div>
          <div class="subtitles-zone">
${s.lines.map((l) => `            <div id="${s.sid}-l${l.li}" class="sub-line" data-in="${l.start}" data-until="${l.end}">${l.words.map((w, k) => `<span id="${s.sid}-l${l.li}-w${k}" class="sub-w" data-at="${w.at}"${w.off ? ` data-off="${w.off}"` : ''}>${esc(w.w)}</span>`).join('')}</div>`).join('\n')}
          </div>
        </div>
      </section>`).join('\n');

const voTags = scenes.map((s) => `      <audio id="aud-${s.sid}" class="clip" data-start="${s.start}" data-duration="${s.audioDur}" data-track-index="1" data-volume="1" src="assets/audio/vo/${s.id}.mp3"></audio>`).join('\n');
const whooshTags = scenes.slice(1).map((s, i) => `      <audio id="whoosh-${i + 2}" class="clip" data-start="${Math.max(0, s.start - 0.2).toFixed(2)}" data-duration="0.6" data-track-index="3" data-volume="0.3" src="assets/audio/whoosh.wav"></audio>`).join('\n');
const musicTag = `      <audio id="music-bed" class="clip" data-start="0" data-duration="${total}" data-track-index="2" data-volume="1" src="assets/audio/music-bed.mp3"></audio>`;

const runtime = readFileSync(join(ROOT, 'tools/hyperframes/keynote-runtime.js'), 'utf8').replaceAll('__AMBER__', C.amber).replaceAll('__TOTAL__', String(total));
const css = readFileSync(join(ROOT, 'tools/hyperframes/keynote.css'), 'utf8');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>Delivery Pilot · Skool Intro Video</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/MotionPathPlugin.min.js"></script>
    <style>
${css}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1920" data-height="1080" data-fps="30">
${sceneHtml}
      <div id="progress" class="clip" data-start="0" data-duration="${total}" data-track-index="5" data-track-kind="graphics"><div id="progress-fill"></div></div>
${voTags}
${musicTag}
${whooshTags}
    </div>
    <script>
${runtime}
    </script>
  </body>
</html>
`;

await writeFile(join(ROOT, 'public/video/index.html'), html);
await writeFile(join(ROOT, 'public/video/scenes.json'), JSON.stringify({
  totalDuration: total,
  scenes: scenes.map((s) => ({
    id: s.sid, start: s.start, label: `${s.id} · ${s.name}`, duration: s.dur, audioDur: s.audioDur, title: s.title, vo: s.vo,
    beats: s.beats.map((b) => ({ start: b.start, end: b.end, phrase: b.phrase })),
    subs: s.lines.map((l) => ({ start: l.start, end: l.end, text: l.text })),
  })),
}, null, 2));
console.log(`Built public/video/index.html v7 keynote (${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.beats.length, 0)} beats, ${total}s)`);
