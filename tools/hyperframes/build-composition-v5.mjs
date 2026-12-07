#!/usr/bin/env node
// Build public/video/index.html (HyperFrames composition) from public/previs/manifest.json.
// v5 (Rec v1 fixes): spaced amber karaoke captions, presenter push-ins with alternating crops,
// hook punch-in, larger centred cards, capture zoom moments, chapter label + progress bar instead
// of internal S-chips, tighter scene gaps with a swipe + whoosh, music bed, full-frame CTA end card.
// Run tools/hyperframes/build-audio.mjs afterwards to (re)make the normalized VO, music bed and whoosh.
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const MANIFEST = JSON.parse(await readFile(join(ROOT, 'public/previs/manifest.json'), 'utf8'));

const GAP = 0.25;          // silence between scenes (was 0.6)
const END_HOLD = 2.5;      // end card holds after the last word
const AMBER = '#f59e0b';
const SKOOL_URL = 'skool.com/delivery-pilot-8938';

const IMAGE_MAP = {
  S1: 'assets/images/S1.png',
  S2: 'assets/images/S2.png',
  S3: 'assets/images/S3.png',
  S4: 'assets/images/S4.png',
  S5: 'assets/images/S5.png',
  S6: 'assets/images/S6.png',
  S7: 'assets/images/S7.png',
  S8: 'assets/images/S8-classroom.jpg',
  S9: 'assets/images/S9.png',
  S10: 'assets/images/S10-sunday.jpg',
  S11: 'assets/images/S11-app.jpg',
};

// Presenter framing per scene: one still, three crops, each with a slow push (R02).
const CROPS = {
  wide:     { from: 1.0,  to: 1.07, x: 0 },
  close:    { from: 1.55, to: 1.65, x: 0 },
  shoulder: { from: 1.25, to: 1.32, x: -4 },
};
const CROP_CYCLE = ['wide', 'close', 'shoulder'];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function probeDuration(mp3Path) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', mp3Path], { encoding: 'utf8' }).trim();
  return Number.parseFloat(out) || 10;
}

// Split VO text into timed subtitle chunks with per-word timing (evenly spread across the VO).
function buildSubtitles(vo, start, audioDur) {
  const words = String(vo || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const chunks = [];
  const size = 8;
  for (let i = 0; i < words.length; i += size) chunks.push(words.slice(i, i + size));
  // A 1–2 word tail flashes by too fast to read: fold it into the previous line.
  if (chunks.length > 1 && chunks[chunks.length - 1].length <= 2) chunks[chunks.length - 2].push(...chunks.pop());
  const totalWords = words.length;
  let cur = start;
  return chunks.map((wordList, idx) => {
    const wc = wordList.length;
    const dur = Math.max(0.8, Number(((wc / totalWords) * audioDur).toFixed(2)));
    const wDur = dur / wc;
    const timedWords = wordList.map((w, wi) => ({
      wi, word: w,
      at: Number((cur + wi * wDur).toFixed(2)),
      wDur: Number(Math.max(0.12, wDur).toFixed(2)),
    }));
    const item = { idx, words: timedWords, start: Number(cur.toFixed(2)), dur, text: wordList.join(' ') };
    cur += dur;
    return item;
  });
}

// Full-frame zoom of a real capture (R11). `at` is relative to the scene start.
const capZoom = (id, src, label, at, portrait = false) =>
  `<div id="${id}" class="cap-zoom${portrait ? ' portrait' : ''}" data-layout-allow-occlusion data-layout-allow-overlap data-at="${at}"><img src="${src}" alt="${esc(label)}"/><div class="cap-label">${esc(label)}</div></div>`;

// Scene-specific overlays. .timed-el children fade in at data-at (relative to scene start).
// Card copy is kept to ≤8 words per line (R07).
function sceneOverlayHTML(s) {
  switch (s.id) {
    case 'S1':
      return `
        <div class="card-stack">
          <div class="timed-el step-pill" data-at="0.5">💰 Make money with AI</div>
          <div class="timed-el step-pill" data-at="0.8">🛟 Save money &amp; time</div>
          <div class="timed-el step-pill" data-at="1.1">👥 Build a customer base</div>
          <div class="timed-el step-pill" data-at="1.4">🏆 Get recognised for AI skills</div>
        </div>`;
    case 'S2':
      return `
        <div class="lower-third timed-el" data-at="0.8">
          <div class="lt-name">👨‍💻 Rifat Erdem Sahin</div>
          <div class="lt-sub">Founder · 📍 Cambridge, UK</div>
        </div>
        <div class="card-stack">
          <div class="timed-el thumb-card" data-at="4.0">
            <img src="assets/images/skool-main.png" alt="Delivery Pilot Skool"/>
            <div><b>🏫 Delivery Pilot on Skool</b><span>Live classroom &amp; digital board</span></div>
          </div>
          <div class="timed-el bfa-row" data-at="8.5">
            <span class="bfa-box">🔨 BUILD</span><span class="bfa-arr">→</span>
            <span class="bfa-box">🔧 FIX</span><span class="bfa-arr">→</span>
            <span class="bfa-box">🔄 ADAPT</span>
          </div>
          <div class="timed-el logos-row" data-at="17.5">
            <span class="logo-chip">Microsoft</span><span class="logo-chip">IBM</span><span class="logo-chip">Accenture</span><span class="logo-chip">Capgemini</span><span class="logo-chip">Goldman Sachs</span>
          </div>
          <div class="timed-el thumb-card" data-at="23.0">
            <img src="assets/images/github-profile.png" alt="GitHub 600+ Repos"/>
            <div><b>🐙 600+ GitHub repos</b><span>Real-world AI systems</span></div>
          </div>
          <div class="timed-el info-card" data-at="29.0"><b>🌉 Skills gap → transformation</b><span>Newcomers → confident AI builders</span></div>
        </div>`;
    case 'S3':
      return `
        <div class="lower-third timed-el" data-at="4.0">
          <div class="lt-name">✈️ DELIVERY PILOT</div>
          <div class="lt-sub">AI integrates · pilots deliver value</div>
        </div>
        <div class="card-stack">
          <div class="timed-el svg-card" data-at="1.5">
            <div class="mini-title">📈 More jobs · the AI J-curve</div>
            <svg viewBox="0 0 360 95" class="jcurve">
              <path d="M 15 58 Q 75 88 135 72 T 340 14" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/>
              <circle cx="340" cy="14" r="7" fill="#f59e0b"/>
            </svg>
          </div>
          <div class="timed-el formula-box" data-at="7.5">UNKNOWN <span>&gt;</span> KNOWN <small>Pilots bring back new resources</small></div>
          <div class="timed-el two-col" data-at="12.5">
            <div class="col-box"><b>👑 Autocratic order</b><span>Central control, fewer choices</span></div>
            <div class="col-box accent"><b>✈️ Pilots create freedom</b><span>More pilots, shared abundance</span></div>
          </div>
          <div class="timed-el info-card" data-at="16.5"><b>🧠 Self-learning → 🤝 helping others</b><span>We share our work to stay motivated</span></div>
        </div>`;
    case 'S4':
      return `
        <div class="lower-third timed-el" data-at="6.0">
          <div class="lt-name">🎯 IKIGAI</div>
          <div class="lt-sub">Love × skill × need × pay</div>
        </div>
        <div class="card-stack">
          <div class="timed-el two-col" data-at="1.0">
            <div class="col-box"><b>👔 Employee</b><span>One customer: your employer</span></div>
            <div class="col-box accent"><b>🏢 1-person company</b><span>Many customers, same roadmap</span></div>
          </div>
          <div class="timed-el svg-card" data-at="7.0" style="display:flex;align-items:center;gap:22px">
            <svg viewBox="0 0 120 120" width="120" height="120">
              <circle cx="60" cy="36" r="24" fill="rgba(245,158,11,0.32)" stroke="#f59e0b" stroke-width="2"/>
              <circle cx="60" cy="84" r="24" fill="rgba(56,189,248,0.32)" stroke="#38bdf8" stroke-width="2"/>
              <circle cx="36" cy="60" r="24" fill="rgba(52,211,153,0.32)" stroke="#34d399" stroke-width="2"/>
              <circle cx="84" cy="60" r="24" fill="rgba(248,113,113,0.32)" stroke="#f87171" stroke-width="2"/>
            </svg>
            <div><b class="svg-b">✨ AI makes ikigai easier to reach</b><div class="muted-sm">Find your path without pressure</div></div>
          </div>
          <div class="timed-el step-pill" data-at="12.0">🙌 Business or not, you're welcome</div>
        </div>`;
    case 'S5':
      return `
        <div class="card-stack">
          <div class="timed-el step-pill" data-at="1.0">🛡️ Secure · 🔄 Adapt · 🎯 Train your bots</div>
          <div class="timed-el info-card" data-at="7.5"><b>🧭 Different pilots, different ways</b><span>For every AI builder, not just owners</span></div>
          <div class="timed-el thumb-card" data-at="14.0">
            <img src="assets/images/skool-roadmap.png" alt="Skool Roadmap &amp; Business Agent Courses"/>
            <div><b>🎓 Roadmap &amp; business agent courses</b><span>Manage, market &amp; sell modules</span></div>
          </div>
        </div>`;
    case 'S6':
      return `
        <div class="lower-third timed-el" data-at="5.0">
          <div class="lt-name">🚀 FORWARD DEPLOYED ENGINEER</div>
          <div class="lt-sub">Embedded AI builder for enterprises</div>
        </div>
        <div class="card-stack">
          <div class="timed-el stat-row" data-at="1.5">
            <div class="stat-box"><b>30k</b><span>LinkedIn network</span></div>
            <div class="stat-box"><b>Top 1%</b><span>of contractors</span></div>
            <div class="stat-box"><b>40+</b><span>contracts delivered</span></div>
          </div>
          <div class="timed-el two-col" data-at="8.0">
            <div class="col-box"><b>📞 Recruiter calls</b><span>Enterprise interview pipeline</span></div>
            <div class="col-box accent"><b>🥽 Live overlay HUD</b><span>Practise interviews live</span></div>
          </div>
          <div class="timed-el thumb-card" data-at="15.0">
            <img src="assets/images/gateway-home.png" alt="gateway.deliverypilot.net"/>
            <div><b>🌐 gateway.deliverypilot.net</b><span>Humans + agents enterprise gateway</span></div>
          </div>
        </div>`;
    case 'S7':
      return `
        <div class="card-stack">
          <div class="timed-el thumb-card big" data-at="1.0">
            <img src="assets/images/S10-community.jpg" alt="Delivery Pilot Community"/>
            <div><b>🤝 Real community, zero hype</b><span>Long-term friends growing together</span></div>
          </div>
          <div class="timed-el step-pill" data-at="4.5">📝 No hard sales · no $10k/month promise</div>
          <div class="timed-el step-pill" data-at="11.5">🫱🏽‍🫲🏻 Learn from each other, don't compete</div>
        </div>`;
    case 'S8':
      return `
        <div class="card-stack">
          <div class="timed-el two-col" data-at="1.0">
            <div class="col-box"><b>🧩 No-code basics</b><span>Fast automation foundations</span></div>
            <div class="col-box accent"><b>💻 Coded versions</b><span>Own &amp; fix your stack</span></div>
          </div>
          <div class="timed-el step-pill" data-at="4.5">🔓 No single-vendor dependence</div>
        </div>`;
    case 'S9':
      return `
        <div class="card-stack">
          <div class="timed-el step-pill" data-at="1.0">📍 Cambridge · London · Reading · Oxford</div>
          <div class="timed-el thumb-card big" data-at="5.0">
            <img src="assets/images/S10-community.jpg" alt="Onsite and Sunday Cohorts"/>
            <div><b>🔴 Onsite meetups, recorded</b><span>Watch anytime in the community</span></div>
          </div>
          <div class="timed-el info-card" data-at="9.5"><b>📝 Active community feed</b><span>Do assignments, comment, show your work</span></div>
        </div>`;
    case 'S10':
      return `
        <div class="card-stack">
          <div class="timed-el step-pill" data-at="1.0">🎮 Real-time strategy · trade knowledge</div>
          <div class="timed-el step-pill" data-at="4.5">📅 Sunday live cohorts (recorded)</div>
          <div class="timed-el step-pill" data-at="8.0">🎓 Free courses for all students</div>
        </div>`;
    case 'S11':
      return `
        <div class="card-stack">
          <div class="timed-el step-pill" data-at="1.0">📝 Not a get-rich-fast offer</div>
          <div class="timed-el info-card" data-at="6.0"><b>🌊 We accept the change</b><span>And grow together, at the same pace</span></div>
        </div>`;
    default:
      return '';
  }
}

// Elements placed on the full scene (outside the overlay column): capture zooms, CTA tease, end card.
function sceneFullFrameHTML(s) {
  switch (s.id) {
    case 'S2':
      return capZoom('s2-zoom-skool', 'assets/images/skool-main.png', 'skool.com/delivery-pilot-8938', 4.6)
        + capZoom('s2-zoom-gh', 'assets/images/github-profile.png', 'github.com/rifaterdemsahin · 600+ repos', 23.6);
    case 'S5':
      return capZoom('s5-zoom-roadmap', 'assets/images/skool-roadmap.png', 'Skool roadmap & business agent courses', 14.6, true);
    case 'S6':
      return `<div id="s6-tease" class="cta-tease" data-layout-allow-overlap>🎓 Students always free · <b>${SKOOL_URL}</b></div>`
        + capZoom('s6-zoom-gw', 'assets/images/gateway-home.png', 'gateway.deliverypilot.net', 15.6);
    case 'S11':
      return `
          <div id="endcard" class="endcard" data-layout-allow-occlusion data-layout-allow-overlap data-at="14.0">
            <div class="ec-left">
              <div class="ec-kicker">Join the community</div>
              <div class="ec-title">Delivery Pilot on Skool</div>
              <div class="ec-url">${SKOOL_URL}</div>
              <div class="ec-free">🎓 Students always free · sign up &amp; request access</div>
            </div>
            <div class="ec-qr"><img src="assets/images/qr-skool.png" alt="QR code to ${SKOOL_URL}"/><span>Scan to join</span></div>
          </div>`;
    default:
      return '';
  }
}

let t = 0;
const timelineScenes = [];
MANIFEST.frames.forEach((f, i) => {
  const audioFile = join(ROOT, 'public/video/assets/audio', `${f.id}.mp3`);
  const audioDur = Number(probeDuration(audioFile).toFixed(2));
  const isLast = i === MANIFEST.frames.length - 1;
  const dur = Number((audioDur + (isLast ? END_HOLD : GAP)).toFixed(2));
  const subs = buildSubtitles(f.vo, t, audioDur);
  timelineScenes.push({
    id: f.id, sid: f.id.toLowerCase(), name: f.name,
    title: f.title || f.name, vo: f.vo || '', framing: f.framing || '',
    img: IMAGE_MAP[f.id] || 'assets/images/S1.png',
    audio: `assets/audio/vo/${f.id}.mp3`,
    start: Number(t.toFixed(2)), audioDur, dur, subs,
    crop: CROP_CYCLE[i % CROP_CYCLE.length],
  });
  t = Number((t + dur).toFixed(2));
});
const totalDuration = Number(t.toFixed(2));
const boundaries = timelineScenes.slice(1).map((s) => s.start);

const sceneSections = timelineScenes.map((s, idx) => {
  const showPresenter = !/end card/i.test(s.framing) || s.id === 'S11';
  const presenterHtml = showPresenter
    ? `<div class="presenter"><div class="cam"><img src="assets/images/presenter-1.png" alt="Presenter" /></div></div>`
    : '';
  const subsHtml = s.subs.map((sub) => {
    const wordsHtml = sub.words.map((w) => `<span id="${s.sid}-sub-${sub.idx}-w-${w.wi}" class="sub-w">${esc(w.word)}</span>`).join('');
    return `<div id="${s.sid}-sub-${sub.idx}" class="sub-line">${wordsHtml}</div>`;
  }).join('\n            ');
  return `      <section id="${s.sid}" class="scene clip" data-start="${s.start}" data-duration="${s.dur}" data-track-index="0" data-track-kind="graphics" style="z-index:${10 + idx}">
        <div class="scene-inner">
          <div class="bg-wrap"><img class="bg-img" src="${esc(s.img)}" alt="${esc(s.id)}" /><div class="bg-scrim"></div></div>
          <div class="chapter">${esc(s.name)}</div>
          <div class="headline"><h2${s.title.length > 64 ? ' class="long"' : ''}>${esc(s.title)}</h2></div>
          ${presenterHtml}
          <div class="overlay-zone">
            ${sceneOverlayHTML(s)}
          </div>
          ${sceneFullFrameHTML(s)}
          <div class="subtitles-zone">
            ${subsHtml}
          </div>
        </div>
      </section>`;
}).join('\n');

const voTags = timelineScenes.map((s) =>
  `      <audio id="aud-${s.sid}" class="clip" data-start="${s.start}" data-duration="${s.audioDur}" data-track-index="1" data-volume="1" src="${esc(s.audio)}"></audio>`
).join('\n');
const whooshTags = boundaries.map((b, i) =>
  `      <audio id="whoosh-${i + 2}" class="clip" data-start="${Math.max(0, b - 0.22).toFixed(2)}" data-duration="0.6" data-track-index="3" data-volume="0.5" src="assets/audio/whoosh.wav"></audio>`
).join('\n');
const musicTag = `      <audio id="music-bed" class="clip" data-start="0" data-duration="${totalDuration}" data-track-index="2" data-volume="1" src="assets/audio/music-bed.mp3"></audio>`;

const tweenLines = timelineScenes.map((s, idx) => {
  const c = CROPS[s.crop];
  const isFirst = idx === 0;
  const isLast = idx === timelineScenes.length - 1;
  const subTweens = s.subs.map((sub) => {
    const wordTweens = sub.words.map((w, wi) => {
      const on = `        tl.to("#${s.sid}-sub-${sub.idx}-w-${w.wi}", { color: "${AMBER}", duration: 0.08, ease: "power1.out" }, ${w.at});`;
      if (wi === sub.words.length - 1) return on; // the line fades out with its last word lit
      const offAt = w.at + w.wDur;
      const off = `        tl.to("#${s.sid}-sub-${sub.idx}-w-${w.wi}", { color: "#ffffff", duration: 0.08, ease: "power1.in" }, ${offAt.toFixed(2)});`;
      return on + '\n' + off;
    }).join('\n');
    return `
        tl.fromTo("#${s.sid}-sub-${sub.idx}", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.18, ease: "power2.out" }, ${sub.start});
${wordTweens}
        tl.to("#${s.sid}-sub-${sub.idx}", { opacity: 0, y: -6, duration: 0.16, ease: "power2.in" }, ${(sub.start + sub.dur - 0.16).toFixed(2)});`;
  }).join('');

  const intro = isFirst
    // Frame 0 is the thumbnail: scene, headline and presenter are fully visible, then punch in (R05, R15).
    ? `        tl.set("#${s.sid} .scene-inner", { opacity: 1 }, 0);
        tl.fromTo("#${s.sid} .presenter", { scale: 1 }, { scale: 1.06, duration: 0.22, ease: "back.out(3)" }, 0.25);
        tl.to("#${s.sid} .presenter", { scale: 1, duration: 0.5, ease: "power2.out" }, 0.5);
        tl.fromTo("#${s.sid} .presenter .cam", { scale: 1, transformOrigin: "51% 31%" }, { scale: 1.3, duration: 0.25, ease: "power3.out" }, 0.25);
        tl.to("#${s.sid} .presenter .cam", { scale: 1.38, duration: ${(s.dur - 0.5).toFixed(2)}, ease: "none" }, 0.5);
        tl.fromTo("#${s.sid} .headline h2", { scale: 1 }, { scale: 1.03, duration: 0.2, ease: "power2.out", transformOrigin: "0% 50%" }, 0.25);
        tl.to("#${s.sid} .headline h2", { scale: 1, duration: 0.4, ease: "power2.out" }, 0.45);`
    : `        tl.fromTo("#${s.sid} .scene-inner", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, ${s.start});
        tl.fromTo("#${s.sid} .headline", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out" }, ${(s.start + 0.1).toFixed(2)});
        tl.fromTo("#${s.sid} .presenter .cam", { scale: ${c.from}, xPercent: ${c.x}, transformOrigin: "51% 31%" }, { scale: ${c.to}, xPercent: 0, duration: ${s.dur}, ease: "none" }, ${s.start});`;

  const extras = [];
  if (s.id === 'S6') {
    extras.push(`        tl.fromTo("#s6-tease", { x: 520, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" }, ${(s.start + 0.6).toFixed(2)});`);
    extras.push(`        tl.to("#s6-tease", { x: 520, opacity: 0, duration: 0.4, ease: "power2.in" }, ${(s.start + 5.0).toFixed(2)});`);
  }
  const outro = isLast ? '' : `
        tl.to("#${s.sid} .scene-inner", { opacity: 0, duration: 0.25, ease: "power2.in" }, ${(s.start + s.dur - 0.25).toFixed(2)});`;

  return `
        // ${s.id}: ${s.start}s -> ${(s.start + s.dur).toFixed(2)}s (${s.crop} crop)
${intro}
        tl.fromTo("#${s.sid} .bg-img", { scale: 1.0 }, { scale: 1.08, duration: ${s.dur}, ease: "none" }, ${s.start});
        document.querySelectorAll("#${s.sid} .timed-el").forEach((el) => {
          const at = ${s.start} + parseFloat(el.dataset.at || "0.4");
          tl.fromTo(el, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: "power3.out" }, at);
        });
        document.querySelectorAll("#${s.sid} .cap-zoom").forEach((el) => {
          const at = ${s.start} + parseFloat(el.dataset.at);
          tl.fromTo(el, { scale: 0.35, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "power3.out" }, at);
          tl.to(el, { scale: 0.92, opacity: 0, duration: 0.35, ease: "power2.in" }, at + 2.7);
        });
        document.querySelectorAll("#${s.sid} .endcard").forEach((el) => {
          const at = ${s.start} + parseFloat(el.dataset.at);
          tl.fromTo(el, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, at);
          tl.fromTo("#${s.sid} .ec-qr", { scale: 0.8 }, { scale: 1, duration: 0.5, ease: "back.out(2)" }, at + 0.3);
        });
${extras.join('\n')}${subTweens}${outro}`;
}).join('\n');

// Swipe across each scene boundary (R13): a skewed panel crosses the frame in 0.45 s.
const wipeTweens = boundaries.map((b) =>
  `        tl.fromTo("#wipe-panel", { x: -2600 }, { x: 2600, duration: 0.45, ease: "power2.inOut" }, ${(b - 0.22).toFixed(2)});`
).join('\n');

const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>Delivery Pilot · Skool Intro Video</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root {
        --bg: #0b1020; --panel: #101a33; --line: #22304f;
        --ink: #e7ecf7; --muted: #9aa6c4; --brand: #f59e0b; --accent: #38bdf8;
      }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1080px; overflow: hidden; background: var(--bg); color: var(--ink); font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
      #root { position: relative; width: 1920px; height: 1080px; overflow: hidden; background: var(--bg); }
      .scene { position: absolute; inset: 0; width: 1920px; height: 1080px; }
      .scene-inner { position: relative; width: 100%; height: 100%; }
      .bg-wrap { position: absolute; inset: 0; overflow: hidden; }
      .bg-img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .bg-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(11,16,32,0.84) 0%, rgba(11,16,32,0.62) 50%, rgba(11,16,32,0.9) 100%); }
      .chapter { position: absolute; left: 96px; top: 40px; font-size: 28px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--brand); }
      .headline { position: absolute; left: 96px; right: 96px; top: 82px; height: 96px; display: flex; align-items: center; }
      .headline h2 { font-size: 52px; line-height: 1.1; font-weight: 800; color: #fff; text-shadow: 0 4px 18px rgba(0,0,0,0.6); }
      .headline h2.long { font-size: 40px; }
      .presenter {
        position: absolute; left: 96px; top: 206px; width: 390px; height: 520px;
        border-radius: 20px; overflow: hidden; border: 3px solid var(--brand);
        background: #0d1426; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
      }
      .presenter .cam { width: 100%; height: 100%; }
      .presenter img { width: 100%; height: 100%; object-fit: cover; object-position: 51% 30%; display: block; }
      .overlay-zone { position: absolute; left: 530px; right: 96px; top: 206px; bottom: 186px; display: flex; flex-direction: column; justify-content: center; gap: 14px; }
      .card-stack { display: flex; flex-direction: column; gap: 14px; }
      .step-pill {
        background: rgba(16, 26, 51, 0.94); border: 1px solid var(--accent); border-left: 8px solid var(--brand);
        border-radius: 16px; padding: 16px 26px; font-size: 34px; font-weight: 800; color: #fff;
        box-shadow: 0 12px 30px rgba(0,0,0,0.4);
      }
      .info-card { background: rgba(16, 26, 51, 0.94); border: 1px solid var(--line); border-radius: 16px; padding: 14px 24px; display: flex; flex-direction: column; gap: 4px; }
      .info-card b { font-size: 34px; color: var(--brand); }
      .info-card span { font-size: 28px; color: var(--ink); }
      .bfa-row { display: flex; align-items: center; gap: 12px; }
      .bfa-box { flex: 1; text-align: center; background: rgba(16, 26, 51, 0.94); border: 2px solid var(--accent); border-radius: 14px; padding: 12px; font-size: 32px; font-weight: 800; }
      .bfa-arr { font-size: 32px; color: var(--brand); font-weight: 800; }
      .logos-row { display: flex; gap: 10px; flex-wrap: wrap; }
      .logo-chip { background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.25); border-radius: 12px; padding: 8px 16px; font-size: 28px; font-weight: 800; color: #fff; }
      .svg-card { background: rgba(16, 26, 51, 0.94); border: 1px solid var(--line); border-radius: 16px; padding: 14px 24px; }
      .svg-b { font-size: 34px; color: var(--brand); }
      .mini-title { font-size: 32px; font-weight: 800; color: var(--accent); margin-bottom: 4px; }
      .jcurve { width: 100%; height: 96px; }
      .formula-box {
        background: rgba(16, 26, 51, 0.96); border: 2px solid var(--brand);
        border-radius: 16px; padding: 16px 26px; font-size: 44px; font-weight: 800; color: #fff;
        display: flex; align-items: center; gap: 16px;
      }
      .formula-box span { color: var(--brand); }
      .formula-box small { margin-left: auto; font-size: 28px; color: var(--accent); font-weight: 700; }
      .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
      .col-box { background: rgba(16, 26, 51, 0.94); border: 1px solid var(--line); border-radius: 16px; padding: 16px 22px; display: flex; flex-direction: column; gap: 6px; }
      .col-box.accent { border-color: var(--accent); }
      .col-box b { font-size: 32px; color: var(--brand); }
      .col-box span { font-size: 28px; color: var(--ink); }
      .muted-sm { font-size: 28px; color: var(--muted); margin-top: 4px; }
      .stat-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
      .stat-box { background: rgba(16, 26, 51, 0.94); border: 2px solid var(--brand); border-radius: 16px; padding: 16px 20px; text-align: center; }
      .stat-box b { display: block; font-size: 64px; line-height: 1; color: var(--brand); }
      .stat-box span { font-size: 28px; color: var(--ink); }
      .thumb-card { display: flex; align-items: center; gap: 20px; background: rgba(16, 26, 51, 0.94); border: 1px solid var(--line); border-radius: 16px; padding: 12px 20px 12px 12px; }
      .thumb-card img { width: 220px; height: 124px; object-fit: cover; object-position: top; border-radius: 10px; flex: none; }
      .thumb-card.big img { width: 320px; height: 180px; }
      .thumb-card b { display: block; font-size: 32px; color: var(--brand); }
      .thumb-card span { font-size: 28px; color: var(--ink); }
      .lower-third {
        position: absolute; left: -434px; top: 410px; width: 390px;
        background: rgba(11, 18, 36, 0.96); border: 1px solid var(--line); border-left: 8px solid var(--brand);
        border-radius: 12px; padding: 12px 16px; z-index: 20;
      }
      .lt-name { font-size: 30px; font-weight: 800; color: #fff; line-height: 1.2; }
      .lt-sub { font-size: 28px; color: var(--accent); margin-top: 4px; line-height: 1.25; }
      .cap-zoom {
        position: absolute; left: 240px; top: 130px; width: 1440px; height: 760px; z-index: 25; opacity: 0;
        border-radius: 18px; overflow: hidden; border: 3px solid var(--brand); background: #0d1426;
        box-shadow: 0 30px 80px rgba(0,0,0,0.75);
      }
      .cap-zoom.portrait { left: 675px; width: 570px; }
      .cap-zoom img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
      .cap-label { position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 22px; background: rgba(11,16,32,0.9); font-size: 28px; font-weight: 800; color: var(--brand); }
      .cta-tease {
        position: absolute; right: 96px; top: 30px; z-index: 26; opacity: 0;
        background: var(--brand); color: #111; border-radius: 999px; padding: 12px 26px; font-size: 28px; font-weight: 700;
        box-shadow: 0 12px 30px rgba(0,0,0,0.5);
      }
      .endcard {
        position: absolute; inset: 0; z-index: 25; opacity: 0;
        display: flex; align-items: center; justify-content: space-between; gap: 60px; padding: 0 160px 150px;
        background: radial-gradient(ellipse at 30% 40%, #16224a 0%, #0b1020 70%);
      }
      .ec-kicker { font-size: 34px; font-weight: 800; color: var(--accent); text-transform: uppercase; letter-spacing: 0.08em; }
      .ec-title { font-size: 92px; font-weight: 900; color: #fff; line-height: 1.05; margin-top: 10px; }
      .ec-url { display: inline-block; margin-top: 28px; background: var(--brand); color: #111; font-size: 58px; font-weight: 900; padding: 14px 30px; border-radius: 18px; }
      .ec-free { margin-top: 28px; font-size: 36px; font-weight: 700; color: var(--ink); }
      .ec-qr { display: flex; flex-direction: column; align-items: center; gap: 14px; flex: none; }
      .ec-qr img { width: 360px; height: 360px; border-radius: 18px; border: 8px solid #fff; background: #fff; }
      .ec-qr span { font-size: 30px; font-weight: 800; color: var(--brand); }
      .subtitles-zone {
        position: absolute; left: 140px; right: 140px; bottom: 44px; height: 110px;
        display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 30;
      }
      .sub-line {
        position: absolute; opacity: 0;
        background: rgba(5, 8, 18, 0.82); border-radius: 12px; padding: 12px 28px;
        font-size: 40px; font-weight: 800; color: #ffffff; text-align: center; white-space: nowrap;
        text-shadow: 0 3px 12px rgba(0, 0, 0, 0.95), 0 0 22px rgba(0, 0, 0, 0.85);
        box-shadow: 0 10px 28px rgba(0,0,0,0.65);
      }
      .sub-w { display: inline-block; color: #ffffff; margin: 0 0.14em; }
      #progress { position: absolute; left: 0; right: 0; top: 0; height: 8px; z-index: 95; background: rgba(255,255,255,0.08); }
      #progress-fill { width: 100%; height: 100%; background: var(--brand); transform-origin: 0 50%; }
      #wipe { position: absolute; inset: 0; z-index: 90; pointer-events: none; overflow: hidden; }
      #wipe-panel { position: absolute; top: -200px; left: 0; width: 900px; height: 1480px; background: linear-gradient(90deg, rgba(16,26,51,0) 0%, #101a33 30%, #101a33 82%, #f59e0b 82%, #f59e0b 88%, rgba(245,158,11,0) 100%); }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${totalDuration}"
      data-width="1920"
      data-height="1080"
      data-fps="30"
    >
${sceneSections}
      <div id="wipe" class="clip" data-layout-allow-overflow data-layout-allow-overlap data-start="0" data-duration="${totalDuration}" data-track-index="4" data-track-kind="graphics"><div id="wipe-panel"></div></div>
      <div id="progress" class="clip" data-start="0" data-duration="${totalDuration}" data-track-index="5" data-track-kind="graphics"><div id="progress-fill"></div></div>
${voTags}
${musicTag}
${whooshTags}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#progress-fill", { scaleX: 0 }, { scaleX: 1, duration: ${totalDuration}, ease: "none" }, 0);
      tl.set("#wipe-panel", { x: -2600, skewX: -14 }, 0);
${wipeTweens}
${tweenLines}
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`;

await writeFile(join(ROOT, 'public/video/index.html'), indexHtml);
await writeFile(
  join(ROOT, 'public/video/scenes.json'),
  JSON.stringify({
    totalDuration,
    scenes: timelineScenes.map((s) => ({
      id: s.sid, start: s.start, label: `${s.id} · ${s.name}`,
      duration: s.dur, audioDur: s.audioDur, title: s.title, vo: s.vo,
      subs: s.subs.map((u) => ({ start: u.start, end: Number((u.start + u.dur).toFixed(2)), text: u.text })),
    })),
  }, null, 2)
);
// One background family (R14): the same cool, desaturated grade on every scene background,
// applied through the canonical HyperFrames media-treatment command.
const GRADE = { adjust: { saturation: -0.55, temperature: -0.3, tint: 0.04, exposure: -0.12, contrast: 0.05 }, details: { vignette: 0.3 } };
execFileSync('npx', ['--yes', 'hyperframes@0.10.15', 'media-treatment', '--project', join(ROOT, 'public/video'), '--selector', '.bg-img', '--grading', JSON.stringify(GRADE), '--apply', '--json'], { stdio: ['ignore', 'pipe', 'inherit'] });
console.log(`Built public/video/index.html v5 (${timelineScenes.length} scenes, totalDuration=${totalDuration}s)`);
