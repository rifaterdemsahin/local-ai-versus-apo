// Shared Page Readiness & Critic Score Registry + per-page Critic Slideshow Strip.
// Automatically mounts on every page via nav.js and powers /critic.
(function () {
  const PAGES = [
    { key: 'index', href: '/', title: '🏠 About', score: 95, readiness: 'Ready', strengths: 'Premise (me vs Apo), stages and honesty rules.', gaps: [], next: 'Keep synced with the script.' },
    { key: 'inspiration', href: '/inspiration', title: '💡 Script inspiration', score: 80, readiness: 'In Review', strengths: 'Original vs mine, side by side, editable, versioned.', gaps: ['Script feedback round 1'], next: 'Give feedback, save v2.' },
    { key: 'okr', href: '/okr', title: '🎯 OKRs', score: 90, readiness: 'Ready', strengths: 'Measurable objectives with local feedback badge.', gaps: [], next: 'Confirm final launch targets.' },
    { key: 'script', href: '/script', title: '✍️ Script', score: 92, readiness: 'Ready', strengths: 'Comedy script v1 from your draft, 11 scenes.', gaps: ['7 [CONFIRM]/[PROOF] gaps', 'Apo consent'], next: 'Iterate on /inspiration.' },
    { key: 'design', href: '/design', title: '🎨 Design', score: 95, readiness: 'Ready', strengths: 'Dark-cockpit palette, 1920x1080 zones, GSAP motion & subtitle rules documented.', gaps: [], next: 'Keep aligned with final edit.' },
    { key: 'competitor', href: '/competitor', title: '🆚 Competitor', score: 94, readiness: 'Ready', strengths: 'Beat sheet & structure benchmarked cleanly.', gaps: [], next: 'Reference only.' },
    { key: 'storyboard', href: '/storyboard', title: '🎞️ Storyboard', score: 88, readiness: 'Ready', strengths: 'Reference frames mapped from existing samples.', gaps: [], next: 'Match camera framing during shoot.' },
    { key: 'format', href: '/format', title: '🖼️ Format', score: 96, readiness: 'Ready', strengths: '1920x1080 zones locked (stage, title, visual, presenter).', gaps: [], next: 'Use as final edit template.' },
    { key: 'broll', href: '/broll', title: '🎞️ B-roll', score: 74, readiness: 'Needs Shoot', strengths: '11/11 previs visuals ready (8 Flux + 3 footage).', gaps: ['S2 GitHub/Skool capture', 'S5 Roadmap capture', 'S6 Udemy/LinkedIn/Gateway/HUD', 'S11 Dramatic change footage'], next: 'Capture real screens & B-roll clips.' },
    { key: 'previs', href: '/previs', title: '🎬 Previs', score: 94, readiness: 'Ready', strengths: 'All 11 frames + Kokoro bm_daniel VO autoplay + PDF export.', gaps: ['Replace Kokoro VO with real voice in final'], next: 'Use for pacing sign-off.' },
    { key: 'player', href: '/player', title: '▶️ Player', score: 92, readiness: 'Ready', strengths: 'HyperFrames seekable player with v3 MP4 download.', gaps: [], next: 'Review v3 cut end-to-end.' },
    { key: 'review', href: '/review', title: '📝 Review', score: 90, readiness: 'In Review', strengths: 'Versioned review notes, red gap callouts, Clear/Download/Implement.', gaps: ['Own VO needed (11/11)', 'Face-cam A-Roll needed (10/11)'], next: 'Watch v3 and log any final notes.' },
    { key: 'critic', href: '/critic', title: '🎭 Critic & EDL', score: 94, readiness: 'Ready', strengths: '3-stage EDL (Pre-Prod, Prod, Post-Prod), red gaps, page slideshow.', gaps: [], next: 'Work down the red Production gaps.' },
    { key: 'ai-studio-feedback', href: '/ai-studio-feedback', title: '🤖 AI Studio', score: 92, readiness: 'Ready', strengths: 'Kit page kept from the spec (Skool notes).', gaps: ['Not yet adapted'], next: 'Log script-stage feedback here. Pick final title.' },
    { key: 'videos', href: '/videos', title: '🎬 Videos', score: 85, readiness: 'Ready', strengths: 'Reference embed + render v1.', gaps: ['Render v2 from comedy script'], next: 'Render after script sign-off.' },
    { key: 'sanity', href: '/sanity', title: '🩺 Sanity', score: 95, readiness: 'Ready', strengths: 'Live 200 OK checks for images, Kokoro MP3s & WPM pacing.', gaps: [], next: 'Re-run after swapping real footage.' },
    { key: 'cost', href: '/cost', title: '💸 Cost', score: 96, readiness: 'Ready', strengths: 'Full ledger: $0.06 DeepInfra + $0 local Kokoro/mflux/HyperFrames.', gaps: [], next: 'Update if paid stock/music is added.' },
    { key: 'workflow', href: '/workflow', title: '🔄 Workflow', score: 95, readiness: 'Ready', strengths: 'UML Activity, Sequence & Component diagrams + live step tracker.', gaps: [], next: 'Keep current step updated.' },
    { key: 'spec', href: '/spec', title: '📐 Master spec', score: 96, readiness: 'Ready', strengths: 'Reusable spec/MASTER_SPEC.md reflecting v3.26.0.', gaps: [], next: 'Copy spec/ for future videos.' },
    { key: 'prerequisites', href: '/prerequisites', title: '✅ Prerequisites', score: 94, readiness: 'Ready', strengths: 'macOS, Linux, Kokoro+Docker, Ollama/mflux, DeepInfra & Fly.io.', gaps: [], next: 'Check off before new machine setup.' },
    { key: 'kokoro', href: '/kokoro', title: '🔊 Kokoro guide & alerts', score: 90, readiness: 'Ready', strengths: 'Live Docker/container/API/voice stages, what-to-do-next reminder, browser notifications, try-it TTS.', gaps: [], next: 'Enable notifications before a VO session.' },
    { key: 'tools', href: '/tools', title: '🧰 Tools', score: 92, readiness: 'Ready', strengths: 'Kokoro Docker + Samsung drive scripts documented.', gaps: [], next: 'Run start.sh when re-voicing.' },
    { key: 'skills', href: '/skills', title: '🧩 Skills', score: 92, readiness: 'Ready', strengths: 'Spec kit skill folder reused as-is.', gaps: [], next: 'Reuse in future projects.' },
  ];

  window.DP_CRITIC_PAGES = PAGES;

  function mountStrip() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('criticPageStrip')) return;
    const pageKey = document.body.dataset.page || 'index';
    let idx = Math.max(0, PAGES.findIndex((p) => p.key === pageKey));

    const strip = document.createElement('details');
    strip.id = 'criticPageStrip';
    strip.open = localStorage.getItem('dp-critic-strip-open') === '1';
    strip.style.cssText = 'margin-bottom:16px;background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:14px;padding:10px 16px;';
    strip.addEventListener('toggle', () => {
      localStorage.setItem('dp-critic-strip-open', strip.open ? '1' : '0');
    });
    main.prepend(strip);

    function render() {
      const p = PAGES[idx];
      const hasGaps = p.gaps.length > 0;
      const color = p.score >= 90 ? 'var(--ok)' : p.score >= 80 ? 'var(--brand)' : 'var(--bad)';
      const gapsHtml = hasGaps
        ? `<div style="margin-top:6px;color:var(--bad);font-size:13px"><b>🔴 Gaps:</b> ${p.gaps.join(' · ')}</div>`
        : `<div style="margin-top:6px;color:var(--ok);font-size:13px"><b>✓ No blocking gaps</b></div>`;

      strip.innerHTML = `
        <summary style="list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="font-weight:800;font-size:13px">🎭 Readiness (${idx + 1}/${PAGES.length}):</span>
            <a href="${p.href}" style="font-weight:700;text-decoration:none;font-size:13px">${p.title}</a>
            <span style="background:${color};color:#111;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:800">${p.score}/100 · ${p.readiness}</span>
            ${hasGaps ? `<span style="background:rgba(248,113,113,0.18);color:var(--bad);border:1px solid rgba(248,113,113,0.5);border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800">🔴 ${p.gaps.length} gap(s)</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="btn" id="csPrev" style="padding:3px 9px;font-size:12px">◀</button>
            <button type="button" class="btn" id="csNext" style="padding:3px 9px;font-size:12px">▶</button>
            <a class="btn primary" href="/critic" style="padding:3px 9px;font-size:12px;text-decoration:none">Critic &amp; EDL</a>
            <span class="stat" style="font-size:12px">▾</span>
          </div>
        </summary>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
          <div class="stat" style="font-size:13px">${p.strengths} <b>Next:</b> ${p.next}</div>
          ${gapsHtml}
        </div>
      `;
      strip.querySelector('#csPrev').onclick = (e) => { e.preventDefault(); e.stopPropagation(); idx = (idx - 1 + PAGES.length) % PAGES.length; render(); };
      strip.querySelector('#csNext').onclick = (e) => { e.preventDefault(); e.stopPropagation(); idx = (idx + 1) % PAGES.length; render(); };
    }
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountStrip);
  else mountStrip();
})();
