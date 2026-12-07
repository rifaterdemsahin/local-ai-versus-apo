// 🔔 Workflow bell: on every page (loaded by nav.js). Reads /api/workflow and reminds you
// where you are, what to do next, and which live checks are failing.
// - badge: tasks left in the current stage (red if a live check fails)
// - panel: current stage, next action, failing checks, note, "after every change" reminder
// - toast: once per browser session on first page load
// - desktop notifications: optional, every N minutes (shared across tabs via localStorage)
(() => {
  const inner = document.querySelector('#nav .nav-inner');
  if (!inner || document.getElementById('bellBtn')) return;

  const css = `
  .bell{position:relative}
  .bell-btn{position:relative;background:none;border:1px solid var(--line);color:var(--text);border-radius:999px;padding:4px 10px;cursor:pointer;font-size:15px}
  .bell-btn.ring{animation:bell-ring 1s ease 2}
  .bell-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:999px;background:var(--brand);color:#111;font:800 11px/18px system-ui;text-align:center;padding:0 4px}
  .bell-badge.bad{background:var(--bad);color:#fff}
  .bell-panel{display:none;position:absolute;right:0;top:calc(100% + 8px);width:360px;max-height:70vh;overflow:auto;z-index:1000;background:#101a33;border:1px solid #24345e;border-radius:12px;box-shadow:0 18px 50px rgba(0,0,0,.5);padding:14px;font-size:14px;line-height:1.5;text-align:left}
  .bell.open .bell-panel{display:block}
  .bell-panel h4{margin:0 0 6px;font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
  .bell-item{padding:8px 10px;border-radius:8px;background:#0d1426;margin-bottom:8px}
  .bell-item.now{border-left:3px solid var(--brand)}.bell-item.bad{border-left:3px solid var(--bad)}.bell-item.tip{border-left:3px solid var(--accent)}
  .bell-panel a{color:var(--accent)}
  .bell-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--muted)}
  .bell-toast{position:fixed;left:20px;bottom:20px;z-index:9998;max-width:380px;background:#101a33;border:1px solid var(--brand);border-radius:12px;padding:12px 14px;box-shadow:0 18px 50px rgba(0,0,0,.5);font-size:14px;transform:translateY(30px);opacity:0;transition:all .35s cubic-bezier(.2,.9,.3,1.2)}
  .bell-toast.show{transform:none;opacity:1}
  @keyframes bell-ring{0%,100%{transform:rotate(0)}20%{transform:rotate(18deg)}40%{transform:rotate(-14deg)}60%{transform:rotate(8deg)}80%{transform:rotate(-4deg)}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const wrap = document.createElement('div');
  wrap.className = 'bell';
  wrap.innerHTML = `<button type="button" class="bell-btn" id="bellBtn" title="Workflow reminders">🔔<span class="bell-badge" id="bellBadge" style="display:none"></span></button><div class="bell-panel" id="bellPanel">loading…</div>`;
  const anchor = inner.querySelector('#markHereBtn');
  anchor ? anchor.after(wrap) : inner.appendChild(wrap);
  wrap.querySelector('.bell-btn').addEventListener('click', (e) => { e.stopPropagation(); wrap.classList.toggle('open'); });
  wrap.querySelector('.bell-panel').addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => wrap.classList.remove('open'));

  const PREF = 'dp-bell-prefs', LAST = 'dp-bell-last-notified';
  const prefs = () => Object.assign({ notify: false, every: 30 }, JSON.parse(localStorage.getItem(PREF) || '{}'));
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let wf = null;

  function summary(d) {
    const cur = d.stages.find((s) => s.id === d.current);
    const idx = d.stages.indexOf(cur);
    const failing = cur.tasks.filter((t) => t.auto && !t.done);
    return { cur, idx, failing, left: cur.tasks.length - cur.progress };
  }

  function render(d) {
    const { cur, idx, failing, left } = summary(d);
    const badge = document.getElementById('bellBadge');
    badge.style.display = left ? '' : 'none';
    badge.textContent = left;
    badge.className = 'bell-badge' + (failing.length ? ' bad' : '');
    const n = d.next;
    const p = prefs();
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    document.getElementById('bellPanel').innerHTML = `
      <h4>📍 Where we are</h4>
      <div class="bell-item now"><b>${cur.emoji} Stage ${idx + 1}/${d.stages.length}: ${esc(cur.name)}</b> · ${cur.progress}/${cur.tasks.length} done
        <div class="stat">${esc(cur.goal)}</div></div>
      <h4>👉 Do next</h4>
      <div class="bell-item ${n && n.auto ? 'bad' : 'now'}">${n ? `${esc(n.t)}${n.detail ? `<div class="stat">${esc(n.detail)}</div>` : ''}${n.cmd ? `<div><code>${esc(n.cmd)}</code></div>` : ''}${n.page ? `<div><a href="${esc(n.page)}">Go to ${esc(n.page)} →</a></div>` : ''}`
        : `Stage complete. <a href="/workflow">Move to the next stage →</a>`}</div>
      ${failing.filter((t) => !n || t.id !== n.id).map((t) => `<div class="bell-item bad">❌ ${esc(t.t)}<div class="stat">${esc(t.detail)}</div></div>`).join('')}
      ${d.note ? `<h4>📝 Note</h4><div class="bell-item tip">${esc(d.note)}</div>` : ''}
      <h4>🧭 After every change</h4>
      <div class="bell-item tip stat">${d.afterEveryChange.map(esc).join(' · ')}</div>
      <div class="bell-row" style="margin-top:6px">
        <a href="/workflow">🔄 Open workflow →</a>
        <label><input type="checkbox" id="bellNotify" ${p.notify && perm === 'granted' ? 'checked' : ''}> desktop reminders every</label>
        <select id="bellEvery">${[15, 30, 60].map((m) => `<option value="${m}" ${p.every === m ? 'selected' : ''}>${m} min</option>`).join('')}</select>
        ${perm === 'denied' ? '<span>(blocked in Chrome settings)</span>' : ''}
      </div>`;
    document.getElementById('bellNotify').onchange = async (e) => {
      if (e.target.checked && 'Notification' in window && Notification.permission !== 'granted') await Notification.requestPermission();
      const on = e.target.checked && 'Notification' in window && Notification.permission === 'granted';
      localStorage.setItem(PREF, JSON.stringify({ ...prefs(), notify: on }));
      if (on) { localStorage.setItem(LAST, '0'); maybeNotify(d); }
      render(d);
    };
    document.getElementById('bellEvery').onchange = (e) => localStorage.setItem(PREF, JSON.stringify({ ...prefs(), every: +e.target.value }));
  }

  function maybeNotify(d) {
    const p = prefs();
    if (!p.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const last = +localStorage.getItem(LAST) || 0;
    if (Date.now() - last < p.every * 60000) return;
    localStorage.setItem(LAST, String(Date.now()));
    const { cur, idx } = summary(d);
    const n = d.next;
    const note = new Notification(`📍 ${cur.emoji} ${cur.name} (stage ${idx + 1}/${d.stages.length})`, {
      body: n ? `Next: ${n.t}${n.detail ? ' — ' + n.detail : ''}` : 'Stage complete: move to the next one on /workflow',
      tag: 'dp-workflow',
    });
    note.onclick = () => { window.focus(); location.href = (n && n.page) || '/workflow'; };
  }

  function toastOnce(d) {
    if (sessionStorage.getItem('dp-bell-toast')) return;
    sessionStorage.setItem('dp-bell-toast', '1');
    const { cur, idx } = summary(d);
    const n = d.next;
    const t = document.createElement('div');
    t.className = 'bell-toast';
    t.innerHTML = `<b>📍 Now: ${cur.emoji} ${esc(cur.name)}</b> <span class="stat">(stage ${idx + 1}/${d.stages.length})</span><br>👉 ${n ? esc(n.t) + (n.detail ? ` <span class="stat">· ${esc(n.detail)}</span>` : '') : 'Stage complete'}<br><a href="/workflow" style="color:var(--accent)">Open workflow →</a>`;
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    document.getElementById('bellBtn').classList.add('ring');
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 8000);
  }

  async function refresh() {
    try {
      wf = await fetch('/api/workflow', { cache: 'no-store' }).then((r) => r.json());
      render(wf); toastOnce(wf); maybeNotify(wf);
      window.dispatchEvent(new CustomEvent('workflow:update', { detail: wf }));
    } catch { document.getElementById('bellPanel').textContent = 'Workflow unavailable.'; }
  }
  window.refreshWorkflowBell = refresh;
  refresh();
  setInterval(refresh, 60000);
})();
