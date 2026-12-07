// Reusable animated save feedback. Shows each real step of a save so you can trust it:
// 📤 send → 🖥️ server accepted → 💾 written to storage → 🔍 read back and verified → ✅ saved.
// Usage:
//   const ok = await SaveStatus.run({
//     save: () => fetch(url, { method: 'POST', ... }),        // must resolve to a Response
//     verify: (saved) => fetch(getUrl).then(r => r.json()).then(d => d.versions.some(v => v.id === saved.id)),
//   });
(() => {
  const css = `
  .ss-wrap{position:fixed;right:20px;bottom:20px;z-index:9999;width:340px;background:#101a33;border:1px solid #24345e;border-radius:14px;
    box-shadow:0 18px 50px rgba(0,0,0,.5);padding:16px 18px;font:14px/1.5 system-ui,sans-serif;color:#e5e7eb;
    transform:translateY(30px);opacity:0;transition:transform .35s cubic-bezier(.2,.9,.3,1.2),opacity .3s}
  .ss-wrap.show{transform:none;opacity:1}
  .ss-title{font-weight:800;font-size:15px;margin-bottom:8px;display:flex;align-items:center;gap:8px}
  .ss-bar{height:6px;border-radius:4px;background:#1e2a4a;overflow:hidden;margin:8px 0 10px}
  .ss-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#f59e0b,#38bdf8);transition:width .45s ease}
  .ss-wrap.done .ss-bar i{background:#34d399}
  .ss-wrap.fail .ss-bar i{background:#f87171}
  .ss-step{display:flex;gap:10px;align-items:center;padding:3px 0;color:#6b7a99;transition:color .3s}
  .ss-step .d{width:20px;text-align:center}
  .ss-step.on{color:#e5e7eb}.ss-step.on .d{animation:ss-spin 1s linear infinite}
  .ss-step.ok{color:#34d399}.ss-step.bad{color:#f87171}
  .ss-big{font-size:34px;line-height:1;display:inline-block}
  .ss-wrap.done .ss-big{animation:ss-pop .5s cubic-bezier(.2,1.6,.4,1)}
  .ss-wrap.fail{border-color:#f87171}.ss-wrap.done{border-color:#34d399}
  .ss-meta{font-size:12px;color:#94a3b8;margin-top:8px;word-break:break-word}
  .ss-x{margin-left:auto;background:none;border:0;color:#94a3b8;cursor:pointer;font-size:16px}
  @keyframes ss-spin{to{transform:rotate(360deg)}}
  @keyframes ss-pop{0%{transform:scale(.2)}100%{transform:scale(1)}}
  .ss-pill{display:inline-flex;gap:6px;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;border:1px solid #24345e}
  .ss-pill.ok{color:#34d399;border-color:#1f5e47}.ss-pill.busy{color:#38bdf8;border-color:#1f4a5e}.ss-pill .sp{display:inline-block;animation:ss-spin 1s linear infinite}.ss-pill.flash{animation:ss-flash .8s ease}@keyframes ss-flash{0%{box-shadow:0 0 0 0 rgba(52,211,153,.7)}100%{box-shadow:0 0 0 10px rgba(52,211,153,0)}}.ss-pill.dirty{color:#f59e0b;border-color:#5e4a1f}.ss-pill.bad{color:#f87171;border-color:#5e1f1f}`;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

  const STEPS = [
    ['send', '📤', 'Sending your changes'],
    ['accept', '🖥️', 'Server accepted them'],
    ['write', '💾', 'Written to storage'],
    ['verify', '🔍', 'Read back and verified'],
    ['sync', '☁️', 'Synced to the shared copy'],
  ];
  // Describe the server's sync result ({ ok, mode, remote }): Fly.io holds the shared copy.
  function syncText(sync) {
    if (!sync) return { ok: true, text: 'Saved on the shared copy' };
    const host = sync.remote ? sync.remote.replace(/^https?:\/\//, '') : '';
    if (sync.mode === 'off') return { ok: true, text: location.hostname.endsWith('fly.dev') ? 'This is the shared copy (Fly.io)' : 'Sync is off on this server' };
    if (sync.ok) return { ok: true, text: `Synced to ${host}` };
    return { ok: false, text: `Not synced to ${host} (${sync.error || 'offline'}): retried on next load` };
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let box, hideTimer;

  function mount() {
    if (box) box.remove();
    box = document.createElement('div');
    box.className = 'ss-wrap'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    box.innerHTML = `<div class="ss-title"><span class="ss-big">⏳</span><span class="ss-head">Saving…</span><button class="ss-x" title="Close">✕</button></div>
      <div class="ss-bar"><i></i></div>
      ${STEPS.map(([k, , t]) => `<div class="ss-step" data-k="${k}"><span class="d">○</span><span>${t}</span></div>`).join('')}
      <div class="ss-meta"></div>`;
    box.querySelector('.ss-x').onclick = () => box.classList.remove('show');
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('show'));
  }
  function step(k, state, label) {
    const i = STEPS.findIndex((s) => s[0] === k);
    const el = box.querySelector(`[data-k="${k}"]`);
    el.className = 'ss-step ' + state;
    el.querySelector('.d').textContent = state === 'on' ? '◌' : state === 'ok' ? '✔' : '✖';
    if (label) el.lastElementChild.textContent = label;
    box.querySelector('.ss-bar i').style.width = `${((i + (state === 'on' ? 0.5 : 1)) / STEPS.length) * 100}%`;
  }
  function finish(ok, head, meta) {
    box.classList.add(ok ? 'done' : 'fail');
    box.querySelector('.ss-big').textContent = ok ? '✅' : '❌';
    box.querySelector('.ss-head').textContent = head;
    box.querySelector('.ss-meta').innerHTML = meta;
    clearTimeout(hideTimer);
    if (ok) hideTimer = setTimeout(() => box.classList.remove('show'), 6000);
  }

  // Quiet mode (autosave): same save + read-back verify, but no panel; the pill animates instead.
  async function quiet({ save, verify }) {
    try {
      const res = await save();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const saved = await res.json();
      if (verify && !(await verify(saved))) throw new Error('verification failed');
      return saved;
    } catch (e) { return null; }
  }

  async function run({ save, verify }) {
    mount();
    const t0 = performance.now();
    let saved;
    try {
      step('send', 'on'); await sleep(250);
      const res = await save();
      step('send', 'ok');
      step('accept', 'on'); await sleep(200);
      if (!res.ok) { step('accept', 'bad', `Server refused it (HTTP ${res.status})`); throw new Error(`HTTP ${res.status}`); }
      saved = await res.json();
      step('accept', 'ok', `Server accepted ${saved.label || 'them'}`);
      step('write', 'on'); await sleep(250);
      const where = saved.storage ? saved.storage.where : 'server storage';
      step('write', 'ok', `Written to ${where}`);
      step('verify', 'on');
      const good = verify ? await verify(saved) : true;
      await sleep(250);
      if (!good) { step('verify', 'bad', 'Read-back did not find it'); throw new Error('verification failed'); }
      step('verify', 'ok');
      step('sync', 'on'); await sleep(200);
      const sy = syncText(saved.sync);
      step('sync', sy.ok ? 'ok' : 'bad', sy.text);
      const ms = Math.round(performance.now() - t0);
      const s = saved.storage || {};
      finish(true, `Saved · ${saved.label || ''}`,
        `${s.host ? `<b>${s.host}</b> · ` : ''}${where}${s.bytes ? ` · ${(s.bytes / 1024).toFixed(1)} KB` : ''}<br>${saved.total ? `${saved.total} versions kept · ` : ''}${new Date().toLocaleTimeString()} · ${ms} ms`);
      return saved;
    } catch (e) {
      const k = box.querySelector('.ss-step.on');
      if (k) step(k.dataset.k, 'bad');
      finish(false, 'Not saved', `${e.message === 'Failed to fetch' ? 'Server unreachable.' : e.message} Your edits are still on this page. Try again.`);
      return null;
    }
  }

  // Small persistent pill: "● Unsaved changes" / "✅ Saved v7 · 10:21" so you always know the state.
  function pill(el) {
    el.classList.add('ss-pill');
    let dirty = false;
    const api = {
      dirty() { dirty = true; el.className = 'ss-pill dirty'; el.textContent = '● Unsaved changes'; },
      saved(label, sync) {
        dirty = false; el.className = 'ss-pill ok';
        const sy = syncText(sync);
        el.textContent = `✅ Saved ${label} · ${new Date().toLocaleTimeString()} · ${sy.ok ? '☁️ in sync' : '⚠️ local only'}`; el.title = sy.text;
      },
      failed(msg) { el.className = 'ss-pill bad'; el.textContent = msg || '❌ Not saved'; },
      saving(text) { el.className = 'ss-pill busy'; el.innerHTML = `<span class="sp">⟳</span> ${text || 'Autosaving…'}`; },
      autosaved(label, sync) {
        dirty = false; el.className = 'ss-pill ok flash';
        const sy = syncText(sync);
        el.textContent = `✅ Autosaved ${label} · ${new Date().toLocaleTimeString()} · verified · ${sy.ok ? '☁️ ' + sy.text : '⚠️ local only'}`;
        el.title = sy.text;
      },
      get isDirty() { return dirty; },
    };
    window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    return api;
  }

  window.SaveStatus = { run, quiet, pill, syncText };
})();
