// Shared top menu with logical groups. Every page has <div id="nav"></div> and this fills it in.
(function () {
  const groups = [
    {
      id: 'plan',
      label: '✍️ Plan & Script',
      items: [
        { href: '/', label: '🏠 About', key: 'index' },
        { href: '/okr', label: '🎯 OKRs', key: 'okr' },
        { href: '/inspiration', label: '💡 Script inspiration', key: 'inspiration' },
        { href: '/script', label: '✍️ Script', key: 'script' },
        { href: '/script?view=play', label: '🎞️ Screenplay', key: 'screenplay' },
        { href: '/design', label: '🎨 Design', key: 'design' },
        { href: '/shotlist', label: '🎥 Shotlist', key: 'shotlist' },
        { href: '/competitor', label: '🆚 Competitor', key: 'competitor' },
      ],
    },
    {
      id: 'previs',
      label: '🎬 Previs & B-roll',
      items: [
        { href: '/storyboard', label: '🎞️ Storyboard', key: 'storyboard' },
        { href: '/format', label: '🖼️ Format', key: 'format' },
        { href: '/broll', label: '🎞️ B-roll', key: 'broll' },
        { href: '/previs', label: '🎬 Previs', key: 'previs' },
        { href: '/avatar', label: '🧑‍🎤 Avatar', key: 'avatar' },
      ],
    },
    {
      id: 'video',
      label: '▶️ Video & Review',
      items: [
        { href: '/player', label: '▶️ Player', key: 'player' },
        { href: '/review', label: '📝 Review', key: 'review' },
        { href: '/critic', label: '🎭 Critic & EDL', key: 'critic' },
        { href: '/frames', label: '🖼️ Frames', key: 'frames' },
        { href: '/recommendations', label: '💡 Recommendations', key: 'recommendations' },
        { href: '/ai-studio-feedback', label: '🤖 AI Studio', key: 'ai-studio-feedback' },
        { href: '/videos', label: '🎬 Videos', key: 'videos' },
      ],
    },
    {
      id: 'spec',
      label: '📐 Spec & Ops',
      items: [
        { href: '/sanity', label: '🩺 Sanity', key: 'sanity' },
        { href: '/cost', label: '💸 Cost', key: 'cost' },
        { href: '/workflow', label: '🔄 Workflow', key: 'workflow' },
        { href: '/spec', label: '📐 Master spec', key: 'spec' },
        { href: '/prerequisites', label: '✅ Prerequisites', key: 'prerequisites' },
        { href: '/kokoro', label: '🔊 Kokoro guide & alerts', key: 'kokoro' },
        { href: '/tools', label: '🧰 Tools', key: 'tools' },
        { href: '/skills', label: '🧩 Skills', key: 'skills' },
        { href: 'https://github.com/rifaterdemsahin/local-ai-versus-apo', label: '🐙 GitHub Repo ↗', key: 'github', external: true },
      ],
    },
  ];

  let page = document.body.dataset.page || 'index';
  if (page === 'script' && new URLSearchParams(location.search).get('view') === 'play') {
    page = 'screenplay';
  }
  const nav = document.getElementById('nav');
  if (!nav) return;

  const groupHtml = groups.map((g) => {
    const isActiveGroup = g.items.some((i) => i.key === page);
    const itemsHtml = g.items
      .map((l) => `<a href="${l.href}" class="${l.key === page ? 'active' : ''}"${l.external ? ' target="_blank" rel="noopener"' : ''}>${l.label}</a>`)
      .join('');
    return `
      <div class="nav-group" data-group="${g.id}">
        <button type="button" class="nav-drop-btn ${isActiveGroup ? 'active' : ''}" aria-expanded="false">${g.label} ▾</button>
        <div class="nav-menu">${itemsHtml}</div>
      </div>`;
  }).join('');

  nav.innerHTML = `
    <header class="nav"><div class="nav-inner">
      <a class="brand" href="/">🧠 Local AI vs API · video workspace</a>
      ${groupHtml}
      <a class="link" id="whereNowPill" href="/review" title="Jump to the marked current workflow page" style="border-color:var(--ok);color:var(--ok);font-size:12px">📍 Here: …</a>
      <button type="button" class="nav-drop-btn" id="markHereBtn" title="Mark this page as your current workflow step" style="border-color:var(--line);font-size:12px">📌 Mark current</button>
      <a class="link" href="https://www.skool.com/delivery-pilot-8938" target="_blank" rel="noopener">Skool ↗</a>
    </div></header>`;

  const allItems = groups.flatMap((g) => g.items);
  const currentMeta = allItems.find((i) => i.key === page) || { href: location.pathname, label: document.title.split('·')[0].trim() };

  function applyCurrentPageUI(cp) {
    if (!cp || !cp.path) return;
    const pillEl = document.getElementById('whereNowPill');
    const markBtn = document.getElementById('markHereBtn');
    const herePath = location.pathname + (location.search === '?view=play' ? '?view=play' : '');
    const isHere = cp.path === herePath || (cp.path === location.pathname && !location.search);
    if (pillEl) {
      pillEl.href = cp.path;
      pillEl.textContent = `📍 Here: ${cp.label}`;
      pillEl.title = cp.note ? `${cp.label} — ${cp.note}` : `Current workflow page: ${cp.path}`;
    }
    if (markBtn) {
      markBtn.textContent = isHere ? '📍 Current step ✓' : '📌 Mark current';
      markBtn.style.borderColor = isHere ? 'var(--ok)' : 'var(--line)';
      markBtn.style.color = isHere ? 'var(--ok)' : 'var(--muted)';
    }
    nav.querySelectorAll('.nav-menu a').forEach((a) => {
      const href = a.getAttribute('href');
      a.dataset.orig = a.dataset.orig || a.textContent;
      a.textContent = href === cp.path ? `${a.dataset.orig} 📍` : a.dataset.orig;
    });
  }

  fetch('/api/current-page').then((r) => r.json()).then(applyCurrentPageUI).catch(() => {});

  document.getElementById('markHereBtn')?.addEventListener('click', async () => {
    const herePath = location.pathname + (location.search === '?view=play' ? '?view=play' : '');
    const payload = { path: herePath, label: currentMeta.label };
    try {
      const res = await fetch('/api/current-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) applyCurrentPageUI(await res.json());
    } catch {}
  });

  nav.querySelectorAll('.nav-drop-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wrap = btn.closest('.nav-group');
      const wasOpen = wrap.classList.contains('open');
      nav.querySelectorAll('.nav-group.open').forEach((el) => el.classList.remove('open'));
      if (!wasOpen) wrap.classList.add('open');
    });
  });
  document.addEventListener('click', () => {
    nav.querySelectorAll('.nav-group.open').forEach((el) => el.classList.remove('open'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') nav.querySelectorAll('.nav-group.open').forEach((el) => el.classList.remove('open'));
  });

  // Feedback badge on the OKRs menu item: count of items with collected feedback.
  window.refreshNavBadge = function () {
    const link = nav.querySelector('a[href="/okr"]');
    if (!link) return;
    let notes = {};
    try { notes = JSON.parse(localStorage.getItem('dp-okr-notes-v2') || '{}'); } catch (e) {}
    const items = Object.values(notes.items || {}).filter((v) => v && v.trim()).length;
    const general = notes.general && notes.general.trim() ? 1 : 0;
    const total = items + general;
    link.innerHTML = '🎯 OKRs' + (total ? ` <span style="background:#22c55e;color:#06210f;border-radius:999px;padding:0 7px;font-size:12px;font-weight:800">✓ ${total}</span>` : '');
  };
  window.refreshNavBadge();

  const pill = (text, title) => `<span title="${title}" style="margin-left:6px;background:var(--brand);color:#111;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:800;white-space:nowrap">${text}</span>`;
  fetch('/api/scripts?doc=ours').then((r) => r.json()).then((s) => {
    const latest = (s.versions || []).slice(-1)[0];
    const b = nav.querySelector('.brand');
    if (b && latest) b.insertAdjacentHTML('beforeend', pill('Script ' + latest.label.split(' ')[0], latest.label));
  }).catch(() => {});
  fetch('/healthz').then((r) => r.json()).then((d) => {
    const b = nav.querySelector('.brand');
    if (b && d.version) b.insertAdjacentHTML('beforeend', pill('App v' + d.version, 'App version'));
    window.APP_VERSION = d.version;
    document.querySelectorAll('[data-app-version]').forEach((el) => { el.textContent = 'v' + d.version; });
  }).catch(() => {});

  if (!document.querySelector('script[src*="/assets/bell.js"]')) {
    const bs = document.createElement('script');
    bs.src = '/assets/bell.js?v=' + (document.querySelector('meta[name="app-version"]')?.content || '');
    document.body.appendChild(bs);
  }

  if (!document.querySelector('script[src*="/assets/critic.js"]')) {
    const cs = document.createElement('script');
    cs.src = '/assets/critic.js';
    document.body.appendChild(cs);
  }
})();
