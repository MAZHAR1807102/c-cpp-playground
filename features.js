// Free and paid features, shared by every page.
//
// Free everywhere: the code editor (write, run, input, errors, examples), Practice and the C++ STL guide.
// Paid: Visualize, the algorithm animations, the Python notebook, Verilog and Git. The website does not have them (they are in the desktop app);
// the desktop app has them free for 30 days, then they need a token (desktop/license.js checks it).
//
// PGFeatures.allowed(name) says whether a paid feature can be used here; PGFeatures.ask(name) explains and, in the
// app, unlocks. Buttons of paid features are checked before their own click handlers run.
(function () {
  'use strict';
  // ---- what Mazhar fills in: prices and how to pay (shown on the unlock screen) ----
  const PAYMENT = {
    prices: [['1 month', '৳100'], ['1 year', '৳1,000']],
    bkash: '01910545241',
    whatsapp: '01628070522',          // also the "Send on WhatsApp" button (wa.me, with the country code 880)
    whatsappIntl: '8801628070522'
  };
  const DOWNLOAD = 'download.html';
  const NAMES = {
    visualize: 'Visualize (flowcharts and step-by-step runs)',
    algorithms: 'Algorithm animations',
    notebook: 'Python notebook',
    verilog: 'Verilog and circuit designer',
    git: 'Git panel and Git practice terminal'
  };
  const SHORT = { visualize: 'Visualize', algorithms: 'Algorithm animations', notebook: 'Python notebook', verilog: 'Verilog', git: 'Git' };
  const PAGE_FEATURE = { notebook: 'notebook', verilog: 'verilog', algorithms: 'algorithms' };

  // locked.html stands in for a paid page (notebook.html, verilog.html): it takes that page's name for the tabs
  if (document.body && document.body.dataset.page === 'locked') {
    const m = /([a-z]+)\.html$/.exec(location.pathname);
    if (m && PAGE_FEATURE[m[1]]) document.body.dataset.page = m[1];
  }
  const D = window.desktop;
  let lic = null;
  function state() {
    if (!D || !D.licence) return { status: 'web', entitled: false };
    try { lic = D.licence(); } catch (_) { lic = { status: 'trial', entitled: true }; }
    return lic;
  }
  const waLink = device => 'https://wa.me/' + PAYMENT.whatsappIntl + '?text=' + encodeURIComponent(
    `Playground token request\nComputer code: ${device || ''}\nPlan (1 month or 1 year): \nbKash transaction ID: `);
  const allowed = name => !NAMES[name] || state().entitled;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

  /* ---------- the explanation and the unlock form ---------- */
  function content(name, inline, title) {
    const s = state(), f = NAMES[name];
    if (s.status === 'web') {
      // the website says what the app has, in a few words (prices and the trial are explained in the app)
      const d = osDownload();
      return `<h2>${f ? esc(SHORT[name] || f) + ' is in the app' : 'Get the Playground app'}</h2>
        <p>Get Playground for your computer. It works without internet.</p>
        <div class="pgf-actions"><a class="btn primary pgf-big" href="${d.os ? d.href : DOWNLOAD}">${DL_ICON}${d.name ? 'Download for ' + d.name : 'Download the app'}</a>${inline ? `<a class="btn" href="${DOWNLOAD}">Other computers</a>` : '<button class="btn" type="button" data-pgf-close>Close</button>'}</div>`;
    }
    let head;
    if (s.status === 'licensed') head = `<p class="pgf-ok">Unlocked ${s.until ? 'until ' + esc(fmtDate(s.until)) : 'for life'}. Thank you!</p>`;
    else if (s.status === 'trial') head = `<p>Your free trial ends in <b>${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'}</b>. Unlock now to keep every feature.</p>`;
    else if (s.status === 'clock') head = `<p class="pgf-warn">This computer's date seems to have been set back. Set the correct date and time, then open Playground again.</p>`;
    else head = `<p>${s.ended ? 'Your token ended on ' + esc(fmtDate(s.ended)) + '.' : 'Your 30-day free trial has ended.'} The code editor, Practice and the STL guide stay free.</p>`;
    const prices = PAYMENT.prices.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('');
    return `<h2>${title ? esc(title) : f && !s.entitled ? esc(f) + ' needs a token' : 'Unlock all features'}</h2>${head}
      <p class="pgf-small">Includes ${Object.values(SHORT).map(esc).join(' · ')}.</p>
      <div class="pgf-grid">
        <div><h3>1. Get a token</h3><ul class="pgf-prices">${prices}</ul>
          <p class="pgf-small">Pay by <b>bKash</b> to <b>${esc(PAYMENT.bkash)}</b>. Then send the bKash transaction ID and this computer's code on <b>WhatsApp</b> to <b>${esc(PAYMENT.whatsapp)}</b>. You get a token back, usually the same day.</p>
          <p class="pgf-dev">This computer's code <code>${esc(s.device || '')}</code> <button class="btn" type="button" data-pgf-copy>Copy</button></p>
          <p class="pgf-dev"><a class="btn" href="${waLink(s.device)}" target="_blank" rel="noopener">Send on WhatsApp</a></p></div>
        <div><h3>2. Paste it here</h3><textarea class="pgf-token" rows="4" spellcheck="false" autocomplete="off" placeholder="Paste your token" aria-label="Token"></textarea>
          <p class="pgf-msg" role="status"></p>
          <div class="pgf-actions"><button class="btn primary" type="button" data-pgf-activate>Unlock</button>${inline ? '' : '<button class="btn" type="button" data-pgf-close>Close</button>'}</div></div>
      </div>`;
  }
  function wire(box) {
    box.addEventListener('click', async e => {
      const t = e.target.closest('[data-pgf-copy],[data-pgf-activate],[data-pgf-close]');
      if (!t) return;
      if (t.hasAttribute('data-pgf-close')) return close();
      if (t.hasAttribute('data-pgf-copy')) {
        const code = state().device || '';
        try { await (D && D.copy ? D.copy(code) : navigator.clipboard.writeText(code)); t.textContent = 'Copied'; setTimeout(() => { t.textContent = 'Copy'; }, 1500); } catch (_) {}
        return;
      }
      const ta = box.querySelector('.pgf-token'), msg = box.querySelector('.pgf-msg');
      const token = ta.value.trim();
      if (!token) { msg.className = 'pgf-msg bad'; msg.textContent = 'Paste the token first.'; ta.focus(); return; }
      t.disabled = true; msg.className = 'pgf-msg'; msg.textContent = 'Checking…';
      const r = await D.activate(token).catch(err => ({ ok: false, error: String(err && err.message || err) }));
      t.disabled = false;
      if (!r.ok) { msg.className = 'pgf-msg bad'; msg.textContent = r.error; return; }
      msg.className = 'pgf-msg good';
      msg.textContent = `Unlocked ${r.state.until ? 'until ' + fmtDate(r.state.until) : 'for life'}. Opening…`;
      setTimeout(() => location.reload(), 1200);
    });
  }

  let dlg = null, lastFocus = null;
  function close() {
    if (!dlg) return;
    dlg.remove(); dlg = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function show(html, label) {
    close();
    lastFocus = document.activeElement;
    dlg = document.createElement('div');
    dlg.className = 'pgf-back';
    dlg.innerHTML = `<div class="pgf-dlg" role="dialog" aria-modal="true" aria-label="${label}">${html}</div>`;
    document.body.appendChild(dlg);
    wire(dlg);
  }
  function ask(name) {
    show(content(name, false), 'Unlock');
    dlg.addEventListener('pointerdown', e => { if (e.target === dlg) close(); });
    const first = dlg.querySelector('.pgf-token, .btn.primary'); if (first) first.focus();
  }
  addEventListener('keydown', e => { if (dlg && e.key === 'Escape') { e.preventDefault(); close(); } }, true);

  // the buttons of paid features: checked before their own handlers
  const GATES = { vizBtn: 'visualize', vizStepBtn: 'visualize', animBtn: 'algorithms', gitBtn: 'git', termBtn: 'git' };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[id]');
    const f = b && GATES[b.id];
    if (f && !allowed(f)) { e.preventDefault(); e.stopImmediatePropagation(); ask(f); }
  }, true);
  if (D && D.onMenu) D.onMenu(a => { if (a === 'unlock' || a.startsWith('unlock:')) ask(a.split(':')[1] || ''); });

  // the page that stands in for a paid page (locked.html: in the app after the trial, and on the website)
  function fillLockedPage() {
    const host = document.getElementById('pgfPage');
    if (!host) return;
    const name = PAGE_FEATURE[document.body.dataset.page] || new URLSearchParams(location.search).get('f') || '';
    host.innerHTML = `<div class="pgf-dlg pgf-inline">${content(name, true)}</div>`;
    wire(host);
  }
  // the last 7 days of the trial: the payment window, once a day
  function reminder() {
    const s = state();
    if (s.status !== 'trial' || s.daysLeft > 7) return;
    const k = 'pg.trialNote', today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(k) === today) return; localStorage.setItem(k, today); } catch (_) {}
    setTimeout(() => { if (!dlg) show(content('', false, 'Keep enjoying the advanced features'), 'Unlock'); }, 2000);
  }
  /* ---------- the website: the app's download, offered in the header and once per visit ---------- */
  const REL = 'https://github.com/MAZHAR1807102/c-cpp-playground/releases/latest/download/';
  const ua = navigator.userAgent, plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/.test(plat) && navigator.maxTouchPoints > 1);
  // the installer for this computer: { os, name, href } (href: the download page when the computer is not known)
  function osDownload() {
    const os = mobile ? null : /Win/i.test(plat + ua) ? 'win' : /Mac/i.test(plat + ua) ? 'mac' : /Linux|X11/i.test(plat + ua) && !/CrOS/.test(ua) ? 'linux' : null;
    const file = { win: 'Playground-Windows-Setup.exe', mac: 'Playground-Mac.dmg', linux: 'Playground-Linux-amd64.deb' }[os];
    return { os, name: { win: 'Windows', mac: 'Mac', linux: 'Linux' }[os] || '', href: file ? REL + file : DOWNLOAD };
  }
  const DL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>';
  const onDownloadPage = () => /download\.html$/.test(location.pathname);
  function headerButton() {
    const box = document.querySelector('header .hright');
    if (D || mobile || !box || onDownloadPage() || box.querySelector('.pgf-get')) return;
    const a = document.createElement('a');
    a.className = 'pgf-get'; a.href = DOWNLOAD;
    a.title = 'Playground for your computer: works without internet';
    a.innerHTML = DL_ICON + '<span>Download app</span>';
    box.prepend(a);
  }
  function offerApp() {
    if (D || mobile || onDownloadPage() || document.getElementById('pgfPage')) return;
    try { if (sessionStorage.getItem('pg.appOffer')) return; sessionStorage.setItem('pg.appOffer', '1'); } catch (_) { return; }
    setTimeout(() => {
      if (dlg) return;   // another dialog is open: not now
      const d = osDownload();
      show(`<h2>Get the Playground app</h2>
        <ul class="pgf-list"><li>Works without internet</li>
          <li>Flowcharts and step-by-step runs</li>
          <li>Algorithm animations, Python notebook, Verilog and Git</li></ul>
        <div class="pgf-actions"><a class="btn primary pgf-big" href="${d.href}" data-pgf-dl>${DL_ICON}${d.name ? 'Download for ' + d.name : 'Download the app'}</a>
          <a class="btn" href="${DOWNLOAD}">Other computers</a><button class="btn" type="button" data-pgf-close>Not now</button></div>`, 'Get the app');
      const big = dlg.querySelector('[data-pgf-dl]');
      if (d.os) big.addEventListener('click', () => setTimeout(() => {
        close();
        const n = document.createElement('div');
        n.className = 'pgf-toast';
        n.innerHTML = 'Downloading Playground… <a class="btn" href="' + DOWNLOAD + '">How to install</a><button class="pgf-x" type="button" aria-label="Close">×</button>';
        n.querySelector('.pgf-x').onclick = () => n.remove();
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 20000);
      }, 300));
    }, 1500);
  }

  /* ---------- the app: a newer version (desktop/updates.js) ---------- */
  function updateBar(st) {
    const old = document.querySelector('.pgf-update');
    if (old) old.remove();
    if (!st || !st.version) return;
    try { if (sessionStorage.getItem('pg.updLater') === st.version + (st.ready ? 'r' : '')) return; } catch (_) {}
    const n = document.createElement('div');
    n.className = 'pgf-toast pgf-update';
    n.setAttribute('role', 'status');
    n.innerHTML = st.ready
      ? `<span><b>Playground ${esc(st.version)}</b> is ready. It installs when you close the app.</span><button class="btn primary" type="button" data-u="go">Restart now</button><button class="btn" type="button" data-u="later">Later</button>`
      : `<span><b>Playground ${esc(st.version)}</b> is available.</span><button class="btn primary" type="button" data-u="go">Download</button><button class="btn" type="button" data-u="later">Later</button>`;
    n.addEventListener('click', async e => {
      const b = e.target.closest('[data-u]');
      if (!b) return;
      if (b.dataset.u === 'later') { try { sessionStorage.setItem('pg.updLater', st.version + (st.ready ? 'r' : '')); } catch (_) {} n.remove(); return; }
      const r = await D.installUpdate();
      if (r && !r.ok) { n.querySelector('span').textContent = r.error; }
    });
    document.body.appendChild(n);
  }

  function start() {
    fillLockedPage(); reminder(); headerButton(); offerApp();
    if (D && D.updateState) { try { updateBar(D.updateState()); } catch (_) {} D.onUpdate(updateBar); }
    for (const a of document.querySelectorAll('a[data-report]')) a.href = reportLink();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // a problem report on WhatsApp, with the details Mazhar needs already filled in
  function reportLink() {
    const lines = ['Playground problem report'];
    if (D && D.appInfo) {
      let i = {}; try { i = D.appInfo() || {}; } catch (_) {}
      const s = state();
      lines.push(`App: Playground ${i.version || '?'} (desktop)`, `Computer: ${i.os || '?'}`,
        `Page: ${document.body.dataset.page || location.pathname.split('/').pop()}`,
        `Licence: ${s.status}${s.daysLeft != null ? ' (' + s.daysLeft + ' days left)' : ''}${s.until ? ' until ' + s.until : ''}`, `Computer code: ${s.device || '?'}`);
    } else {
      const ua = navigator.userAgent;
      const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Linux/.test(ua) ? 'Linux' : 'unknown';
      const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
      lines.push('Where: the website', `Computer: ${os}, ${br}`, `Page: ${location.pathname.split('/').pop() || 'index.html'}`);
    }
    lines.push('', 'What happened:', '', 'What I expected:', '', '(Please attach a screenshot.)');
    return 'https://wa.me/' + PAYMENT.whatsappIntl + '?text=' + encodeURIComponent(lines.join('\n'));
  }
  if (D && D.onMenu) D.onMenu(a => { if (a === 'report') window.open(reportLink(), '_blank'); });

  window.PGFeatures = { allowed, ask, state: () => state(), NAMES, paidPage: id => PAGE_FEATURE[id] || null, PAYMENT, reportLink, osDownload };
})();
