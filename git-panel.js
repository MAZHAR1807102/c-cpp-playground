// Git panel of the code editor (desktop app only): GitHub sign-in, clone, commit, pull, push, branches, history,
// tags, stashes and remotes. All git work happens in the app (desktop/git.js) through window.desktop.git(op, args);
// this file is only the interface. On the website (no window.desktop) the Git button stays hidden.
(() => {
  'use strict';
  const D = window.desktop;
  if (!D || !D.git) return;
  const $ = PGUtil.$;
  const panel = $('gitPanel'), btn = $('gitBtn'), badge = $('gitBadge'), explorer = $('explorer'), explBtn = $('explBtn');
  if (!panel || !btn) return;
  const pref = PGUtil.store('ccp.');
  let exPref = pref.get('explorer.show') !== '0', exForce = false;   // shown when a folder is open (unless hidden), or when asked for
  const esc = PGUtil.esc;
  const SOURCE = /\.(c|h|cpp|cc|cxx|hpp|hh|hxx|java|py)$/i;
  const BRANCH_ICON = '<svg class="gico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="7" r="2.2"/><path d="M6 7.2v9.6M18 9.2c0 5-12 3.5-12 7.6"/></svg>';
  const KIND = { modified: ['M', 'modified'], added: ['A', 'added'], deleted: ['D', 'deleted'], untracked: ['U', 'new file'] };
  const TABS = [['changes', 'Changes'], ['history', 'History'], ['branches', 'Branches'], ['files', 'Files'], ['settings', 'Settings']];
  const S = { state: null, st: null, tab: 'changes', sel: null, log: null, logSel: null, br: null, files: null, open: new Set(), fsel: null, filter: '', exFilter: '', msg: '', msgKind: '', busy: '', progress: '' };
  let exam = false;

  /* ---------- talking to the app ---------- */
  async function call(op, args, label) {
    if (label) setBusy(label);
    try {
      const r = await D.git(op, args);
      if (!r.ok) { say(r.error, 'err'); return undefined; }
      return r.data === undefined ? true : r.data;
    } catch (e) { say(String(e.message || e), 'err'); return undefined; }
    finally { if (label) setBusy(''); }
  }
  function say(m, kind) { S.msg = m || ''; S.msgKind = kind || ''; drawMsg(); }
  function setBusy(label) { S.busy = label; S.progress = ''; drawMsg(); }
  function drawMsg() {
    for (const el of [$('gitMsg'), $('exMsg')]) {
      if (!el) continue;
      if (S.busy) { el.className = 'gmsg busy'; el.textContent = S.busy + (S.progress ? ' · ' + S.progress : '') + '…'; continue; }
      el.className = 'gmsg ' + S.msgKind; el.textContent = S.msg;
    }
  }

  /* ---------- small dialog helper: ask({ title, text, fields, ok }) -> values or null ---------- */
  function ask({ title, text, fields = [], ok = 'OK', danger }) {
    return new Promise(resolve => {
      const d = document.createElement('dialog');
      d.className = 'gdlg';
      d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3>${text ? `<p>${text}</p>` : ''}${fields.map((f, i) => f.type === 'check'
        ? `<label class="chk"><input type="checkbox" name="f${i}"${f.value ? ' checked' : ''}> ${esc(f.label)}</label>`
        : `<label>${esc(f.label)}<${f.type === 'area' ? 'textarea rows="3"' : `input type="${f.type || 'text'}"`} name="f${i}" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''} value="${esc(f.value || '')}">${f.type === 'area' ? esc(f.value || '') + '</textarea>' : ''}</label>`).join('')}
        <div class="row"><button class="btn" value="cancel" type="button">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${esc(ok)}</button></div></form>`;
      document.body.appendChild(d);
      const done = v => { d.close(); d.remove(); resolve(v); };
      d.querySelector('button[value="cancel"]').onclick = () => done(null);
      d.addEventListener('cancel', e => { e.preventDefault(); done(null); });
      d.querySelector('form').onsubmit = e => {
        e.preventDefault();
        done(fields.map((f, i) => { const el = d.querySelector(`[name="f${i}"]`); return f.type === 'check' ? el.checked : el.value.trim(); }));
      };
      d.showModal();
      const first = d.querySelector('input:not([type=checkbox]),textarea'); if (first) first.focus();
    });
  }

  /* ---------- opening and closing the panel ---------- */
  function openPanel() {
    if (exam) return;
    if (window.Viz && window.Viz.close) window.Viz.close();
    if (window.PG && window.PG.closeSim) window.PG.closeSim();
    if (window.PGTerm) window.PGTerm.close();
    panel.hidden = false; document.body.classList.add('gitopen'); btn.setAttribute('aria-pressed', 'true');
    if (window.PG && window.PG.cm) window.PG.cm.refresh();
    refresh(true);
  }
  function closePanel() {
    panel.hidden = true; document.body.classList.remove('gitopen'); btn.setAttribute('aria-pressed', 'false');
    if (window.PG && window.PG.cm) window.PG.cm.refresh();
  }
  btn.onclick = () => panel.hidden ? openPanel() : closePanel();
  for (const id of ['vizBtn', 'animBtn']) { const b = $(id); if (b) b.addEventListener('click', () => { if (!panel.hidden) closePanel(); }, true); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) closePanel(); });

  /* ---------- data ---------- */
  async function refresh(all) {
    const state = await call('state');
    if (!state) return;
    // the terminal's Folder button follows the folder open here
    if (!S.state || S.state.dir !== state.dir) setTimeout(() => document.dispatchEvent(new CustomEvent('pg-folder-changed')), 0);
    S.state = state;
    S.st = state.dir && !exam ? await call('status') || null : null;
    if (all) { S.log = null; S.br = null; S.files = null; }
    if (S.st && S.tab === 'history' && !S.log) S.log = await call('log', {});
    if (S.st && S.tab === 'branches' && !S.br) S.br = await call('branches');
    if (state.dir && (S.tab === 'files' || exVisible()) && !S.files) S.files = await call('files');
    updateBadge();
    if (!panel.hidden) draw();
    drawExplorer();
  }
  function updateBadge() {
    const st = S.st;
    let t = '';
    if (st) { if (st.behind) t = '↓' + st.behind; else if (st.files.length) t = String(st.files.length); else if (st.ahead) t = '↑' + st.ahead; }
    badge.hidden = !t; badge.textContent = t;
    badge.classList.toggle('warn', !!(st && (st.behind || st.merging)));
  }

  /* ---------- drawing ---------- */
  function draw() {
    const s = S.state, st = S.st;
    const user = s && s.user;
    const head = `<div class="ghead"><b>Git</b>${st ? `<button type="button" class="grepo" data-a="repo-menu" title="${esc(st.dir)}">${esc(st.name)} ▾</button>` : s && s.dir ? `<button type="button" class="grepo" data-a="repo-menu">${esc(s.dir.split(/[\\/]/).pop())} ▾</button>` : ''}
      <span class="grow"></span>
      ${user ? `<button type="button" class="gacct" data-a="tab-settings" title="Signed in to GitHub as ${esc(user.login)}">${esc(user.login)}</button>` : `<button type="button" class="btn" data-a="signin">Sign in to GitHub</button>`}
      <button class="btn" type="button" data-a="close" title="Close (Esc)">Close</button></div>`;
    let body = '';
    if (!s || !s.dir) body = welcome();
    else body = repoView();
    panel.innerHTML = head + body + `<div class="gmsg" id="gitMsg"></div>`;
    drawMsg();
    const ta = panel.querySelector('#gCommitMsg');
    if (ta) { ta.value = draft; ta.oninput = () => { draft = ta.value; }; ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); act('commit'); } }; }
  }
  let draft = '';
  function welcome() {
    const s = S.state, recent = (s && s.settings.recent) || [];
    return `<div class="gwelcome">
      <p>Keep your programs in a Git repository: save versions, go back to an older one, and keep them on GitHub so they are on every computer you use.</p>
      <div class="gbig"><button class="btn primary" type="button" data-a="open">Open a folder…</button><button class="btn" type="button" data-a="clone">Clone from GitHub…</button></div>
      ${recent.length ? `<h4>Recent</h4><ul class="grecent">${recent.map(r => `<li><button type="button" data-a="recent" data-d="${esc(r)}"><b>${esc(r.split(/[\\/]/).pop())}</b><span>${esc(r)}</span></button></li>`).join('')}</ul>` : ''}
      ${s && !s.signedIn ? `<p class="gnote">Sign in to GitHub to clone your private repositories and to pull and push.</p>` : ''}
    </div>`;
  }
  function repoView() {
    const st = S.st;
    if (!st) return '';
    const isRepo = !st.notRepo;
    const sync = st.remote
      ? `<button type="button" class="btn gsync" data-a="sync" title="${st.tracking ? `Pull ${st.behind} and push ${st.ahead} commit(s)` : 'Push this branch to ' + esc(st.remote)}">${st.behind ? '↓' + st.behind + ' ' : ''}${st.ahead || !st.tracking ? '↑' + (st.ahead || '') + ' ' : ''}${!st.behind && !st.ahead && st.tracking ? '✓ In sync' : st.behind ? 'Pull' : 'Push'}</button>`
      : `<button type="button" class="btn" data-a="publish" title="Create a repository on GitHub and push this one to it">Publish to GitHub</button>`;
    const bar = `<div class="gbar"><button type="button" class="gbranch" data-a="tab-branches" title="Current branch">${BRANCH_ICON} ${esc(st.branch || (st.detached ? 'detached HEAD' : 'main'))}</button>${sync}
      ${st.remote ? `<button type="button" class="btn" data-a="pull" title="Pull (Ctrl + Shift + L)">Pull</button><button type="button" class="btn" data-a="push" title="Push (Ctrl + Shift + P)">Push</button><button type="button" class="btn" data-a="fetch" title="Fetch: look for new commits on ${esc(st.remote)}">⟳</button>` : ''}</div>`;
    const merge = st.merging ? `<div class="gwarn"><b>Merge in progress.</b> ${st.conflicts.length ? `Fix the conflicts in ${st.conflicts.map(c => `<a href="#" data-a="openfile" data-p="${esc(c)}">${esc(c)}</a>`).join(', ')}: keep the right lines and remove the <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code> <code>=======</code> <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code> markers, save, then commit.` : 'All conflicts are fixed: commit to finish the merge.'} <button type="button" class="btn" data-a="merge-abort">Abort merge</button></div>` : '';
    const behind = st.behind && st.files.some(f => f.kind !== 'untracked') ? `<div class="gwarn">GitHub has ${st.behind} new commit(s). Commit or stash your changes, then pull.</div>` : '';
    const tabs = `<div class="gtabs" role="tablist">${TABS.map(([id, l]) => `<button type="button" role="tab" data-a="tab-${id}" aria-selected="${S.tab === id}">${l}${id === 'changes' && st.files.length ? ` <i>${st.files.length}</i>` : ''}</button>`).join('')}</div>`;
    let content = '';
    if (!isRepo && S.tab !== 'settings' && S.tab !== 'files') content = `<div class="gwelcome"><p>The folder <b>${esc(st.name)}</b> is not a Git repository yet.</p><div class="gbig"><button class="btn primary" type="button" data-a="init">Make it a repository</button></div></div>`;
    else if (S.tab === 'changes') content = changesView();
    else if (S.tab === 'history') content = historyView();
    else if (S.tab === 'branches') content = branchesView();
    else if (S.tab === 'files') content = filesView();
    else content = settingsView();
    return (isRepo ? bar + merge + behind : '') + tabs + `<div class="gbody">${content}</div>`;
  }
  const fileRow = (f, staged) => {
    const [k, kl] = KIND[f.kind] || ['?', f.kind], conflict = S.st.conflicts.includes(f.path), sel = S.sel && S.sel.path === f.path && S.sel.staged === staged;
    const dirn = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '';
    return `<li class="${sel ? 'sel' : ''}${conflict ? ' conflict' : ''}" data-a="select" data-p="${esc(f.path)}" data-s="${staged ? 1 : 0}" title="${esc(f.path)}: ${kl}${conflict ? ', has conflicts' : ''}">
      <span class="gk k-${f.kind}">${conflict ? '!' : k}</span><span class="gn">${esc(f.path.split('/').pop())}</span><span class="gd">${esc(dirn)}</span>
      <span class="gx">${SOURCE.test(f.path) && f.kind !== 'deleted' ? `<button type="button" data-a="openfile" data-p="${esc(f.path)}" title="Open in the editor">↗</button>` : ''}${staged
        ? `<button type="button" data-a="unstage" data-p="${esc(f.path)}" title="Unstage">−</button>`
        : `<button type="button" data-a="discard" data-p="${esc(f.path)}" title="Discard the changes">↺</button><button type="button" data-a="stage" data-p="${esc(f.path)}" title="Stage">+</button>`}</span></li>`;
  };
  function changesView() {
    const st = S.st, staged = st.files.filter(f => f.staged), unstaged = st.files.filter(f => f.unstaged || f.kind === 'untracked' && !f.staged);
    const none = !st.files.length;
    const commitBox = `<div class="gcommit">
      <textarea id="gCommitMsg" rows="3" placeholder="What did you change? (Ctrl + Enter to commit)" aria-label="Commit message"></textarea>
      <div class="row"><label class="chk"><input type="checkbox" id="gAmend"> Amend the last commit</label><span class="grow"></span>
        <button class="btn primary" type="button" data-a="commit" ${none && !st.merging ? 'disabled' : ''}>${staged.length || st.merging ? 'Commit' : 'Commit all'}</button>
        ${st.remote ? `<button class="btn" type="button" data-a="commit-push" ${none && !st.merging ? 'disabled' : ''} title="Commit, then push to ${esc(st.remote)}">Commit &amp; push</button>` : ''}</div>
      ${!staged.length && st.files.length ? '<p class="gnote">Nothing is staged, so every change below will be committed.</p>' : ''}</div>`;
    const list = (title, files, isStaged, acts) => files.length ? `<div class="gsec"><h4>${title} <i>${files.length}</i><span class="grow"></span>${acts}</h4><ul class="gfiles">${files.map(f => fileRow(f, isStaged)).join('')}</ul></div>` : '';
    return commitBox + (none ? `<p class="gempty">No changes. ${st.ahead ? `${st.ahead} commit(s) are waiting to be pushed.` : 'Everything is committed.'}</p>` : '')
      + list('Staged', staged, true, `<button type="button" data-a="unstage-all" title="Unstage all">− all</button>`)
      + list('Changes', unstaged, false, `<button type="button" data-a="discard-all" title="Discard all changes">↺ all</button><button type="button" data-a="stage-all" title="Stage all">+ all</button>`)
      + `<div id="gDiff" class="gdiffwrap">${S.sel ? '<p class="gempty">Loading the diff…</p>' : '<p class="gempty">Click a file to see what changed.</p>'}</div>`;
  }
  const when = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : s < 86400 * 30 ? Math.round(s / 86400) + ' days ago' : new Date(t).toLocaleDateString(); };
  function historyView() {
    const L = S.log;
    if (!L) return '<p class="gempty">Loading…</p>';
    if (!L.commits.length) return '<p class="gempty">No commits yet.</p>';
    return `<ul class="glog">${L.commits.map(c => {
      const refs = (L.refs[c.oid] || []).map(r => `<span class="gref${r.startsWith('tag: ') ? ' tag' : r.includes('/') && !r.startsWith('feature') ? ' remote' : ''}">${esc(r.replace('tag: ', '🏷 '))}</span>`).join('');
      const open = S.logSel && S.logSel.oid === c.oid;
      return `<li class="${open ? 'open' : ''}"><button type="button" class="gcm" data-a="logsel" data-o="${c.oid}"><span class="gsub">${refs}${esc(c.message.split('\n')[0])}</span><span class="gmeta">${esc(c.author)} · ${when(c.time)} · <code>${c.oid.slice(0, 7)}</code>${c.parents.length > 1 ? ' · merge' : ''}</span></button>
        ${open ? `<div class="gcdetail">${c.message.includes('\n') ? `<pre class="gbodytext">${esc(c.message.split('\n').slice(1).join('\n').trim())}</pre>` : ''}
          <div class="row"><button type="button" class="btn" data-a="branch-here" data-o="${c.oid}">New branch here…</button><button type="button" class="btn" data-a="tag-here" data-o="${c.oid}">Tag…</button><button type="button" class="btn" data-a="copy" data-o="${c.oid}">Copy id</button></div>
          ${S.logSel.files ? `<ul class="gfiles">${S.logSel.files.map(f => `<li class="${S.logSel.path === f.path ? 'sel' : ''}" data-a="logfile" data-p="${esc(f.path)}"><span class="gk k-${f.kind}">${(KIND[f.kind] || ['?'])[0]}</span><span class="gn">${esc(f.path)}</span></li>`).join('')}</ul>` : '<p class="gempty">Loading…</p>'}
          <div id="gLogDiff" class="gdiffwrap"></div></div>` : ''}</li>`;
    }).join('')}</ul>${L.commits.length >= 150 ? '<p class="gnote">The newest 150 commits are shown.</p>' : ''}`;
  }
  function branchesView() {
    const B = S.br;
    if (!B) return '<p class="gempty">Loading…</p>';
    const local = B.local.map(b => `<li class="${b.current ? 'cur' : ''}"><span class="gn">${b.current ? '● ' : ''}${esc(b.name)}</span><span class="gd">${b.tracking ? (b.ahead || b.behind ? `↑${b.ahead} ↓${b.behind}` : 'in sync') : b.remote ? 'not pushed' : ''}</span>
      <span class="gx">${b.current ? '' : `<button type="button" data-a="switch" data-b="${esc(b.name)}" title="Switch to this branch">Switch</button><button type="button" data-a="merge" data-b="${esc(b.name)}" title="Merge into ${esc(B.current)}">Merge</button>`}<button type="button" data-a="rename" data-b="${esc(b.name)}" title="Rename">✎</button>${b.current ? '' : `<button type="button" data-a="delbranch" data-b="${esc(b.name)}" title="Delete">✕</button>`}</span></li>`).join('');
    const remote = B.remote.map(b => `<li><span class="gn">${esc(b.name)}</span><span class="gx"><button type="button" data-a="switch" data-b="${esc(b.name)}" title="Check out as a local branch">Check out</button><button type="button" data-a="merge" data-b="${esc(b.name)}" title="Merge into ${esc(B.current)}">Merge</button><button type="button" data-a="delremote" data-r="${esc(b.remote)}" data-b="${esc(b.branch)}" title="Delete on ${esc(b.remote)}">✕</button></span></li>`).join('');
    const tags = B.tags.map(t => `<li><span class="gn">🏷 ${esc(t)}</span><span class="gx"><button type="button" data-a="pushtag" data-t="${esc(t)}" title="Push this tag">Push</button><button type="button" data-a="deltag" data-t="${esc(t)}" title="Delete">✕</button></span></li>`).join('');
    const stashes = B.stashes.map((s, i) => `<li><span class="gn">${esc(s)}</span><span class="gx"><button type="button" data-a="stash-pop" data-i="${i}" title="Apply and remove">Pop</button><button type="button" data-a="stash-apply" data-i="${i}" title="Apply and keep">Apply</button><button type="button" data-a="stash-drop" data-i="${i}" title="Delete">✕</button></span></li>`).join('');
    const remotes = B.remotes.map(r => `<li><span class="gn">${esc(r.remote)}</span><span class="gd">${esc(r.url)}</span><span class="gx"><button type="button" data-a="delremote-cfg" data-r="${esc(r.remote)}" title="Remove">✕</button></span></li>`).join('');
    return `<div class="gsec"><h4>Branches<span class="grow"></span><button type="button" data-a="newbranch">+ New branch</button></h4><ul class="glist">${local || '<li class="gempty">No branches yet: make the first commit.</li>'}</ul></div>
      ${remote ? `<div class="gsec"><h4>On GitHub (remote branches)</h4><ul class="glist">${remote}</ul></div>` : ''}
      <div class="gsec"><h4>Stashes<span class="grow"></span><button type="button" data-a="stash-push">+ Stash my changes</button></h4><ul class="glist">${stashes || '<li class="gempty">Nothing stashed. A stash puts your uncommitted changes aside, so you can pull or switch branch.</li>'}</ul></div>
      <div class="gsec"><h4>Tags<span class="grow"></span><button type="button" data-a="tag-here">+ New tag</button></h4><ul class="glist">${tags || '<li class="gempty">No tags.</li>'}</ul></div>
      <div class="gsec"><h4>Remotes<span class="grow"></span><button type="button" data-a="addremote">+ Add</button></h4><ul class="glist">${remotes || '<li class="gempty">No remote. Use Publish to GitHub, or add one.</li>'}</ul></div>`;
  }
  /* ---------- Files tab: a small file manager for the open folder ---------- */
  function filesView() {
    const F = S.files;
    if (!F) return '<p class="gempty">Loading…</p>';
    const root = S.state.dir.split(/[\\/]/).pop();
    return `<div class="gftool">
        <button type="button" class="btn" data-a="fs-newfile" title="New file (in the selected folder)">+ File</button>
        <button type="button" class="btn" data-a="fs-newfolder" title="New folder (in the selected folder)">+ Folder</button>
        <button type="button" class="btn" data-a="fs-refresh" title="Refresh the list">⟳</button>
        <button type="button" class="btn" data-a="fs-collapse" title="Collapse all folders">Collapse</button>
        <button type="button" class="btn" data-a="fs-reveal" data-p="" title="Show the folder in ${/Mac/.test(navigator.platform) ? 'Finder' : 'the file manager'}">Show folder</button>
        <input type="search" class="gfilter" id="gFilter" data-f="filter" placeholder="Find a file" aria-label="Find a file" value="${esc(S.filter || '')}">
      </div>
      <ul class="gtree" id="gTree" tabindex="0" aria-label="Files">
        <li class="groot${S.fsel === '' ? ' sel' : ''}" data-a="fs-select" data-p="" data-dir="1" title="${esc(S.state.dir)}"><span class="tw">▾</span>${esc(root)}</li>
        ${treeRows(S.filter)}
      </ul>${F.length >= 4000 ? '<p class="gnote">Only the first 4,000 files are listed.</p>' : ''}
      <p class="gnote">Drag files and folders onto a folder to move them. Right-click for more. F2 renames, Delete moves to the ${/Win/.test(navigator.platform) ? 'Recycle Bin' : 'Trash'}.</p>
      <div id="gPreview"></div>`;
  }
  function treeRows(filter) {
    const F = S.files || [];
    const changed = new Map((S.st ? S.st.files : []).map(f => [f.path, f.kind]));
    const q = (filter || '').trim().toLowerCase();
    const rows = [];
    for (const f of F) {
      const parts = f.path.split('/'), name = parts[parts.length - 1];
      if (q) { if (f.dir || !f.path.toLowerCase().includes(q)) continue; }
      else {
        let shown = true;
        for (let i = 1; i < parts.length; i++) if (!S.open.has(parts.slice(0, i).join('/'))) { shown = false; break; }
        if (!shown) continue;
      }
      const depth = q ? 0 : parts.length;
      const k = changed.get(f.path), sel = S.fsel === f.path ? ' sel' : '';
      const P = esc(f.path);
      if (f.dir) rows.push(`<li class="gdir${sel}${f.skipped ? ' skipped' : ''}" style="--d:${depth}" data-a="toggledir" data-p="${P}" data-dir="1" draggable="true" title="${P}${f.skipped ? ' (not listed: build or package folder)' : ''}"><span class="tw">${f.skipped ? '·' : S.open.has(f.path) ? '▾' : '▸'}</span><span class="gnm">${esc(name)}</span>
        <span class="gx"><button type="button" data-a="fs-newfile" data-p="${P}" title="New file here">+</button><button type="button" data-a="fs-rename" data-p="${P}" title="Rename (F2)">✎</button><button type="button" data-a="fs-delete" data-p="${P}" title="Delete">✕</button></span></li>`);
      else rows.push(`<li class="gfile${SOURCE.test(f.path) ? '' : ' other'}${sel}" style="--d:${depth}" data-a="openfile" data-p="${P}" draggable="true" title="${P}: open in the editor"><span class="tw"></span><span class="gnm">${esc(q ? f.path : name)}</span>${k ? `<span class="gk k-${k}">${KIND[k][0]}</span>` : ''}
        <span class="gx"><button type="button" data-a="fs-rename" data-p="${P}" title="Rename (F2)">✎</button><button type="button" data-a="fs-duplicate" data-p="${P}" title="Duplicate">⧉</button><button type="button" data-a="fs-delete" data-p="${P}" title="Delete">✕</button></span></li>`);
    }
    if (!rows.length) rows.push(`<li class="gempty">${q ? 'No file matches.' : 'The folder is empty.'}</li>`);
    return rows.join('');
  }
  const isDirPath = p => p === '' || (S.files || []).some(f => f.dir && f.path === p);
  const parentOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  // where a new file goes: the folder given, else the selected folder, else the folder of the selected file
  const targetDir = p => p != null && p !== undefined && isDirPath(p) ? p : S.fsel != null && isDirPath(S.fsel) ? S.fsel : S.fsel ? parentOf(S.fsel) : '';
  const fullOf = rel => { const d = S.state.dir, sep = d.includes('\\') ? '\\' : '/'; return rel ? d + sep + rel.split('/').join(sep) : d; };
  function starter(name) {
    const m = /^([A-Za-z_]\w*)\.java$/.exec(name);
    if (m) return `public class ${m[1]} {\n}\n`;
    if (/\.(h|hpp)$/i.test(name)) return '#pragma once\n\n';
    return '';
  }
  async function fsAction(a, p) {
    if (a === 'fs-newfile' || a === 'fs-newfolder') {
      const folder = a === 'fs-newfolder', parent = targetDir(p);
      const v = await ask({ title: folder ? 'New folder' : 'New file', text: `In <b>${esc(parent || S.state.dir.split(/[\\/]/).pop())}</b>.`, fields: [{ label: 'Name', placeholder: folder ? 'e.g. src' : 'e.g. sort.cpp, Main.java, notes.md' }], ok: 'Create' });
      if (!v || !v[0]) return;
      const r = await call('fs-create', { parent, name: v[0], folder, content: folder ? undefined : starter(v[0]) });
      if (!r) return;
      if (parent) S.open.add(parent);
      S.fsel = r.path; S.files = null;
      await refresh();
      if (!folder) { await openFile(r.path); say('Created ' + r.path + '. Saving (Ctrl + S) writes it in the folder.', 'ok'); }
      else say('Folder ' + r.path + ' created.', 'ok');
      return;
    }
    if (a === 'fs-rename') {
      const name = p.split('/').pop();
      const v = await ask({ title: 'Rename ' + name, fields: [{ label: 'New name', value: name }], ok: 'Rename' });
      if (!v || !v[0] || v[0] === name) return;
      const r = await call('fs-rename', { path: p, name: v[0] });
      if (!r) return;
      moved(p, r);
      return;
    }
    if (a === 'fs-duplicate') {
      const r = await call('fs-duplicate', { path: p });
      if (r) { S.fsel = r.path; S.files = null; say('Made ' + r.path + '.', 'ok'); refresh(); }
      return;
    }
    if (a === 'fs-delete') {
      const isDir = isDirPath(p), n = isDir ? (S.files || []).filter(f => !f.dir && f.path.startsWith(p + '/')).length : 0;
      const bin = /Win/.test(navigator.platform) ? 'Recycle Bin' : 'Trash';
      if (!(await ask({ title: `Delete ${p.split('/').pop()}?`, text: isDir ? `The folder and the ${n} file(s) in it go to the ${bin}.` : `The file goes to the ${bin}.`, ok: 'Delete', danger: true }))) return;
      const r = await call('fs-delete', { paths: [p] });
      if (!r) return;
      if (window.PGDoc) window.PGDoc.removed(fullOf(p));
      if (S.fsel === p || (S.fsel || '').startsWith(p + '/')) S.fsel = parentOf(p);
      S.files = null; S.sel = null;
      say(r.trashed ? `Moved to the ${bin}.` : 'Deleted.', 'ok');
      refresh();
      return;
    }
    if (a === 'fs-reveal') return call('fs-reveal', { path: p || '' });
    if (a === 'fs-copy' || a === 'fs-copyrel') {
      const text = a === 'fs-copy' ? fullOf(p) : p;
      try { await (D.copy ? D.copy(text) : navigator.clipboard.writeText(text)); say('Copied ' + text, 'ok'); } catch (err) { say('Could not copy: ' + (err.message || err), 'err'); }
    }
  }
  // after a rename or a move: the list, the selection, the open folders and the editor follow
  function moved(oldRel, r) {
    if (window.PGDoc) window.PGDoc.moved(r.from, r.to);
    const swap = x => x === oldRel ? r.path : x.startsWith(oldRel + '/') ? r.path + x.slice(oldRel.length) : x;
    S.open = new Set([...S.open].map(swap));
    if (S.fsel != null) S.fsel = swap(S.fsel);
    S.files = null; S.sel = null;
    say(`${oldRel} → ${r.path}`, 'ok');
    refresh();
  }
  function ctxMenu(x, y, p, isDir) {
    const old = document.querySelector('.gmenu'); if (old) old.remove();
    const m = document.createElement('div');
    m.className = 'gmenu';
    const P = esc(p), root = p === '';
    m.innerHTML = (isDir ? '' : `<button type="button" data-a="openfile" data-p="${P}">Open in the editor</button><hr>`)
      + (isDir ? `<button type="button" data-a="fs-newfile" data-p="${P}">New file here…</button><button type="button" data-a="fs-newfolder" data-p="${P}">New folder here…</button><hr>` : '')
      + (root ? '' : `<button type="button" data-a="fs-rename" data-p="${P}" class="kb">Rename…<kbd>F2</kbd></button><button type="button" data-a="fs-duplicate" data-p="${P}">Duplicate</button><button type="button" data-a="fs-delete" data-p="${P}" class="kb">Delete<kbd>Del</kbd></button><hr>`)
      + `<button type="button" data-a="fs-copy" data-p="${P}">Copy path</button>${root ? '' : `<button type="button" data-a="fs-copyrel" data-p="${P}">Copy relative path</button>`}<button type="button" data-a="fs-reveal" data-p="${P}">Show in folder</button>`;
    m.classList.add('fixed');
    document.body.appendChild(m);
    m.style.left = Math.max(4, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px';
    m.style.top = Math.max(4, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
    m.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el) return; e.preventDefault(); e.stopPropagation(); m.remove(); act(el.dataset.a, el); });
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
  }
  // drag and drop, right-click, the filter and the keys of the file tree, in the Git panel and in the Explorer
  function bindTree(host) {
  host.addEventListener('dragstart', e => { const li = e.target.closest && e.target.closest('.gtree li[draggable]'); if (!li) return; e.dataTransfer.setData('text/x-gpath', li.dataset.p); e.dataTransfer.effectAllowed = 'move'; });
  const dropTarget = e => { const li = e.target.closest && e.target.closest('.gtree li'); return li && (li.dataset.dir === '1' && !li.classList.contains('skipped') ? li : li.closest('.gtree') && li.dataset.p != null && !li.dataset.dir ? li.closest('.gtree').querySelector(`.gtree li[data-p="${CSS.escape(parentOf(li.dataset.p))}"][data-dir]`) : null); };
  host.addEventListener('dragover', e => {
    if (!e.dataTransfer.types.includes('text/x-gpath')) return;
    const t = dropTarget(e);
    host.querySelectorAll('.gtree li.drop').forEach(x => x !== t && x.classList.remove('drop'));
    if (t) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; t.classList.add('drop'); }
  });
  host.addEventListener('dragleave', e => { if (!host.contains(e.relatedTarget)) host.querySelectorAll('.gtree li.drop').forEach(x => x.classList.remove('drop')); });
  host.addEventListener('drop', async e => {
    const from = e.dataTransfer.getData('text/x-gpath'), t = dropTarget(e);
    host.querySelectorAll('.gtree li.drop').forEach(x => x.classList.remove('drop'));
    if (from == null || !t) return;
    e.preventDefault();
    const to = t.dataset.p;
    if (to === parentOf(from) || to === from) return;
    const r = await call('fs-move', { path: from, to });
    if (r) { if (to) S.open.add(to); moved(from, r); }
  });
  host.addEventListener('contextmenu', e => {
    const li = e.target.closest('.gtree li[data-p]');
    if (!li) return;
    e.preventDefault();
    S.fsel = li.dataset.p;
    document.querySelectorAll('.gtree li.sel').forEach(x => x.classList.remove('sel')); li.classList.add('sel');
    ctxMenu(e.clientX, e.clientY, li.dataset.p, li.dataset.dir === '1');
  });
  host.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.f; if (k) { S[k] = e.target.value; const t = host.querySelector('.gtree'); if (t) t.innerHTML = t.firstElementChild.outerHTML + treeRows(S[k]); } });
  host.addEventListener('keydown', e => {
    if (!e.target.closest || !e.target.closest('.gtree') || S.fsel == null || document.querySelector('dialog[open]')) return;
    if (e.key === 'F2' && S.fsel !== '') { e.preventDefault(); fsAction('fs-rename', S.fsel); }
    else if ((e.key === 'Delete' || (e.key === 'Backspace' && e.metaKey)) && S.fsel !== '') { e.preventDefault(); fsAction('fs-delete', S.fsel); }
    else if (e.key === 'Enter') { e.preventDefault(); if (isDirPath(S.fsel)) act('toggledir', { dataset: { p: S.fsel }, closest: s => e.target.closest(s) }); else openFile(S.fsel); }
  });
  host.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el || !host.contains(el)) return;
    e.preventDefault(); e.stopPropagation();
    const m = document.querySelector('.gmenu'); if (m && el.closest('.gmenu')) m.remove();
    act(el.dataset.a, el);
  });
  }
  function settingsView() {
    const s = S.state, g = s.settings, u = s.user;
    return `<div class="gsec"><h4>GitHub account</h4>${u
      ? `<p class="gacctrow"><span><b>${esc(u.name)}</b> (${esc(u.login)})<br><small>${esc(u.email)}</small></span><span class="grow"></span><button class="btn" type="button" data-a="signout">Sign out</button></p>`
      : `<p>Not signed in. <button class="btn primary" type="button" data-a="signin">Sign in to GitHub</button></p>`}
      ${!s.encrypted && u ? '<p class="gnote">This computer has no system key store, so the sign-in is saved in a file only your user account can read.</p>' : ''}</div>
      <div class="gsec"><h4>Your name on commits</h4>
        <label>Name <input type="text" id="gsName" value="${esc(g.name)}" placeholder="${esc(u ? u.name : 'Your name')}"></label>
        <label>Email <input type="email" id="gsEmail" value="${esc(g.email)}" placeholder="${esc(u ? u.email : 'you@example.com')}"></label>
        <p class="gnote">Leave empty to use your GitHub name and email.</p></div>
      <div class="gsec"><h4>Automatic pull and push</h4>
        <label class="chk"><input type="checkbox" id="gsPull"${g.autoPull ? ' checked' : ''}> Pull new commits from GitHub when the app starts and every <input type="number" id="gsEvery" min="1" max="120" value="${g.pullEvery}" class="gnum"> minutes (only when you have no uncommitted changes)</label>
        <label class="chk"><input type="checkbox" id="gsPush"${g.autoPush ? ' checked' : ''}> Push after every commit</label>
        <label class="chk"><input type="checkbox" id="gsSave"${g.commitOnSave ? ' checked' : ''}> Commit (and push) a file every time it is saved (not on auto-save)</label>
        <label class="chk"><input type="checkbox" id="gsReopen"${g.reopenLast ? ' checked' : ''}> Open the last folder again when the app starts</label>
        <div class="row"><span class="grow"></span><button class="btn primary" type="button" data-a="save-settings">Save settings</button></div></div>
      ${s.dir ? `<div class="gsec"><h4>This repository</h4><p class="gd">${esc(s.dir)}</p><div class="row"><button class="btn" type="button" data-a="reveal">Show in folder</button>${S.st && S.st.remote ? '<button class="btn" type="button" data-a="open-github">Open on GitHub ↗</button>' : '<button class="btn" type="button" data-a="publish">Publish to GitHub…</button>'}<button class="btn" type="button" data-a="close-repo">Close repository</button></div></div>` : ''}`;
  }

  /* ---------- diff ---------- */
  function myers(A, B) {
    const N = A.length, M = B.length, max = N + M;
    if (!max) return [];
    const off = max, v = new Int32Array(2 * max + 2), trace = [];
    for (let d = 0; d <= max; d++) {
      if (d > 2500) return null;
      trace.push(v.slice(off - d, off + d + 1));
      for (let k = -d; k <= d; k += 2) {
        let x = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < N && y < M && A[x] === B[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= N && y >= M) {
          let X = N, Y = M; const ops = [];
          for (let e = trace.length - 1; e >= 0; e--) {
            const t = trace[e], g = kk => t[kk + e], kk = X - Y;
            const pk = e === 0 ? 0 : (kk === -e || (kk !== e && g(kk - 1) < g(kk + 1))) ? kk + 1 : kk - 1;
            const px = e === 0 ? 0 : g(pk), py = px - pk;
            while (X > px && Y > py) { ops.push(['=', X - 1, Y - 1]); X--; Y--; }
            if (e > 0) { if (X === px) ops.push(['+', null, Y - 1]); else ops.push(['-', X - 1, null]); }
            X = px; Y = py;
          }
          return ops.reverse();
        }
      }
    }
    return null;
  }
  function diffLines(a, b) {
    const A = a.split('\n'), B = b.split('\n');
    let pre = 0; while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
    let suf = 0; while (suf < A.length - pre && suf < B.length - pre && A[A.length - 1 - suf] === B[B.length - 1 - suf]) suf++;
    const mid = myers(A.slice(pre, A.length - suf), B.slice(pre, B.length - suf));
    if (!mid) return null;
    const ops = [];
    for (let i = 0; i < pre; i++) ops.push(['=', i, i]);
    for (const [t, x, y] of mid) ops.push([t, x == null ? null : x + pre, y == null ? null : y + pre]);
    for (let i = 0; i < suf; i++) ops.push(['=', A.length - suf + i, B.length - suf + i]);
    return { ops, A, B };
  }
  function diffHTML(d, title) {
    if (!d) return '';
    if (d.binary) return `<div class="gdiff"><div class="gdh">${esc(title)}</div><p class="gempty">Binary file (or larger than 2 MB): no text diff.</p></div>`;
    const r = diffLines(d.old || '', d.new || '');
    if (!r) return `<div class="gdiff"><div class="gdh">${esc(title)}</div><p class="gempty">The change is too large to show here.</p></div>`;
    const { ops, A, B } = r, CTX = 3, keep = new Uint8Array(ops.length);
    ops.forEach((o, i) => { if (o[0] !== '=') for (let j = Math.max(0, i - CTX); j <= Math.min(ops.length - 1, i + CTX); j++) keep[j] = 1; });
    let html = '', gap = false, shown = 0, add = 0, del = 0;
    ops.forEach(o => { if (o[0] === '+') add++; else if (o[0] === '-') del++; });
    for (let i = 0; i < ops.length; i++) {
      if (!keep[i]) { if (!gap) { html += '<tr class="gap"><td></td><td></td><td>⋯</td></tr>'; gap = true; } continue; }
      gap = false;
      if (++shown > 3000) { html += '<tr class="gap"><td></td><td></td><td>… the rest is not shown</td></tr>'; break; }
      const [t, x, y] = ops[i];
      const text = t === '+' ? B[y] : A[x];
      html += `<tr class="${t === '+' ? 'add' : t === '-' ? 'del' : ''}"><td>${x == null ? '' : x + 1}</td><td>${y == null ? '' : y + 1}</td><td><span>${t === '=' ? ' ' : t}</span>${esc(text)}</td></tr>`;
    }
    return `<div class="gdiff"><div class="gdh">${esc(title)} <span class="add">+${add}</span> <span class="del">−${del}</span></div>${add || del ? `<div class="gdscroll"><table>${html}</table></div>` : '<p class="gempty">No changes in the text (only the file mode or line endings).</p>'}</div>`;
  }
  async function showDiff() {
    const el = $('gDiff'); if (!el || !S.sel) return;
    const d = await call('diff', { path: S.sel.path, staged: S.sel.staged });
    if ($('gDiff') && d) $('gDiff').innerHTML = diffHTML(d, S.sel.path + (S.sel.staged ? ' (staged)' : ''));
  }

  /* ---------- actions ---------- */
  async function act(a, el) {
    const ds = el ? el.dataset : {};
    const st = S.st;
    switch (a) {
      case 'close': closePanel(); return;
      case 'signin': return signIn();
      case 'signout': if (await ask({ title: 'Sign out of GitHub?', text: 'You can still commit, but not pull or push until you sign in again.', ok: 'Sign out' })) { await call('logout'); say('Signed out.'); refresh(); } return;
      case 'open': { const r = await call('open-folder', null, 'Opening'); if (r) { S.tab = r.isRepo ? 'changes' : 'files'; S.fsel = null; S.open.clear(); setExplorer(true, true); say(''); refresh(true); } return; }
      case 'recent': { const r = await call('open-dir', { dir: ds.d }); if (r) { S.tab = r.isRepo ? 'changes' : 'files'; S.fsel = null; S.open.clear(); setExplorer(true, true); refresh(true); } return; }
      case 'clone': return cloneDlg();
      case 'init': if (await call('init', null, 'Creating the repository')) { say('The folder is now a Git repository. Commit your files to save the first version.', 'ok'); refresh(true); } return;
      case 'close-repo': await call('close'); S.fsel = null; S.open.clear(); exForce = false; refresh(true); return;
      case 'repo-menu': return repoMenu(el);
      case 'publish': return publishDlg();
      case 'tab-changes': case 'tab-history': case 'tab-branches': case 'tab-files': case 'tab-settings':
        S.tab = a.slice(4); if (panel.hidden) openPanel(); else refresh(); return;
      case 'select': S.sel = { path: ds.p, staged: ds.s === '1' }; draw(); showDiff(); return;
      case 'stage': await call('stage', { paths: [ds.p] }); return refresh();
      case 'unstage': await call('unstage', { paths: [ds.p] }); return refresh();
      case 'stage-all': await call('stage', { paths: st.files.filter(f => f.unstaged || f.kind === 'untracked').map(f => f.path) }); return refresh();
      case 'unstage-all': await call('unstage', { paths: st.files.filter(f => f.staged).map(f => f.path) }); return refresh();
      case 'discard': case 'discard-all': {
        const paths = a === 'discard' ? [ds.p] : st.files.filter(f => f.unstaged || f.kind === 'untracked').map(f => f.path);
        const nNew = st.files.filter(f => paths.includes(f.path) && f.kind === 'untracked').length;
        if (!(await ask({ title: `Discard ${paths.length === 1 ? 'the changes in ' + paths[0] : 'all ' + paths.length + ' changes'}?`, text: `This cannot be undone.${nNew ? ` ${nNew} new file(s) will be deleted.` : ''}`, ok: 'Discard', danger: true }))) return;
        await call('discard', { paths }); S.sel = null;
        await reloadOpen(paths); return refresh();
      }
      case 'commit': case 'commit-push': {
        const ta = $('gCommitMsg'), msg = (ta ? ta.value : draft).trim();
        if (!msg) { say('Write a commit message first.', 'err'); if (ta) ta.focus(); return; }
        if (window.PGDoc && window.PGDoc.dirty() && window.PGDoc.path() && st.dir && window.PGDoc.path().startsWith(st.dir)) say('Note: the file in the editor has unsaved changes; they are not part of this commit.', '');
        const amend = $('gAmend') && $('gAmend').checked;
        const staged = st.files.some(f => f.staged);
        const r = await call('commit', { message: msg, amend, all: !staged }, 'Committing');
        if (!r) return;
        draft = ''; S.sel = null; S.log = null;
        say(`Committed ${r.oid.slice(0, 7)}.`, 'ok');
        if (st.remote && (a === 'commit-push' || S.state.settings.autoPush)) await doPush();
        return refresh();
      }
      case 'pull': return doPull();
      case 'push': return doPush();
      case 'fetch': if (await call('fetch', null, 'Fetching')) say('Up to date with ' + (st.remote || 'the remote') + '.', 'ok'); S.log = null; S.br = null; return refresh();
      case 'sync': if (st.behind) { if (!(await doPull())) return; } if (S.st.ahead || !S.st.tracking) await doPush(); return;
      case 'merge-abort': if (await ask({ title: 'Abort the merge?', text: 'Your files go back to how they were before the merge.', ok: 'Abort merge', danger: true })) { await call('merge-abort'); await reloadOpen(st.files.map(f => f.path)); refresh(true); } return;
      case 'openfile': if (el && el.closest && el.closest('.gtree')) { S.fsel = ds.p; markSel(el); } return openFile(ds.p);
      case 'fs-select': S.fsel = ds.p; markSel(el); return;
      case 'fs-newfile': case 'fs-newfolder': case 'fs-rename': case 'fs-duplicate': case 'fs-delete': case 'fs-reveal': case 'fs-copy': case 'fs-copyrel':
        return fsAction(a, ds.p);
      case 'fs-refresh': S.files = null; return refresh();
      case 'fs-collapse': S.open.clear(); if (!panel.hidden) draw(); return drawExplorer();
      case 'ex-hide': return setExplorer(false);
      case 'ex-menu': return explorerMenu(el);
      case 'git-panel': return openPanel();
      case 'logsel': {
        if (S.logSel && S.logSel.oid === ds.o) { S.logSel = null; return draw(); }
        S.logSel = { oid: ds.o, files: null, path: null }; draw();
        const r = await call('commit-files', { oid: ds.o });
        if (r && S.logSel && S.logSel.oid === ds.o) { S.logSel.files = r.files; draw(); }
        return;
      }
      case 'logfile': {
        S.logSel.path = ds.p; draw();
        const d = await call('commit-diff', { oid: S.logSel.oid, path: ds.p });
        if (d && $('gLogDiff')) $('gLogDiff').innerHTML = diffHTML(d, ds.p);
        return;
      }
      case 'copy': try { await (D.copy ? D.copy(ds.o) : navigator.clipboard.writeText(ds.o)); say('Copied ' + ds.o.slice(0, 7) + '.', 'ok'); } catch (err) { say('Could not copy: ' + (err.message || err), 'err'); } return;
      case 'newbranch': case 'branch-here': {
        const v = await ask({ title: a === 'branch-here' ? 'New branch at ' + ds.o.slice(0, 7) : 'New branch', text: a === 'newbranch' ? `It starts from the current branch (${esc(S.br ? S.br.current : st.branch)}).` : '', fields: [{ label: 'Name', placeholder: 'e.g. feature/sorting' }, { type: 'check', label: 'Switch to it', value: true }], ok: 'Create' });
        if (!v || !v[0]) return;
        if (await call('branch-create', { name: v[0], from: ds.o || undefined, checkout: v[1] })) { say(`Branch ${v[0]} created.`, 'ok'); S.br = null; S.log = null; refresh(); }
        return;
      }
      case 'switch': if (await call('checkout', { ref: ds.b }, 'Switching branch')) { say('Switched to ' + ds.b.replace(/^[\w.-]+\//, '') + '.', 'ok'); await reloadOpen(null); refresh(true); } return;
      case 'merge': {
        if (!(await ask({ title: `Merge ${ds.b} into ${S.br.current}?`, ok: 'Merge' }))) return;
        const r = await call('merge', { theirs: ds.b }, 'Merging');
        if (r) { if (r.conflicts) say(`Conflicts in ${r.conflicts.join(', ')}. Fix them in the editor, then commit.`, 'err'); else say(r.already ? 'Already merged.' : r.fastForward ? 'Fast-forwarded.' : 'Merged.', 'ok'); await reloadOpen(null); S.tab = 'changes'; refresh(true); }
        return;
      }
      case 'rename': { const v = await ask({ title: 'Rename branch ' + ds.b, fields: [{ label: 'New name', value: ds.b }], ok: 'Rename' }); if (v && v[0] && v[0] !== ds.b && await call('branch-rename', { from: ds.b, to: v[0] })) { S.br = null; refresh(); } return; }
      case 'delbranch': if (await ask({ title: 'Delete the branch ' + ds.b + '?', text: 'Commits that are only on this branch will be lost.', ok: 'Delete', danger: true }) && await call('branch-delete', { name: ds.b })) { S.br = null; refresh(); } return;
      case 'delremote': if (await ask({ title: `Delete ${ds.b} on ${ds.r}?`, text: 'The branch is removed from GitHub for everyone.', ok: 'Delete', danger: true }) && await call('remote-branch-delete', { remote: ds.r, branch: ds.b }, 'Deleting')) { await call('fetch'); S.br = null; refresh(); } return;
      case 'tag-here': {
        const v = await ask({ title: ds.o ? 'Tag ' + ds.o.slice(0, 7) : 'New tag on the current commit', fields: [{ label: 'Name', placeholder: 'e.g. v1.0' }, { label: 'Message (optional, makes an annotated tag)' }, { type: 'check', label: 'Push it to GitHub', value: !!st.remote }], ok: 'Create tag' });
        if (!v || !v[0]) return;
        if (await call('tag-create', { name: v[0], message: v[1], oid: ds.o || undefined })) { if (v[2]) await call('tag-push', { name: v[0] }, 'Pushing the tag'); say('Tag ' + v[0] + ' created.', 'ok'); S.br = null; S.log = null; refresh(); }
        return;
      }
      case 'pushtag': if (await call('tag-push', { name: ds.t }, 'Pushing the tag')) say('Tag pushed.', 'ok'); return;
      case 'deltag': if (await ask({ title: 'Delete the tag ' + ds.t + '?', text: 'Only on this computer.', ok: 'Delete', danger: true }) && await call('tag-delete', { name: ds.t })) { S.br = null; refresh(); } return;
      case 'stash-push': { const v = await ask({ title: 'Stash your changes', text: 'Your uncommitted changes are put aside and the files go back to the last commit. Pop the stash to get them back.', fields: [{ label: 'Note (optional)' }], ok: 'Stash' }); if (v && await call('stash', { op: 'push', message: v[0] }, 'Stashing')) { await reloadOpen(null); S.br = null; refresh(); } return; }
      case 'stash-pop': case 'stash-apply': case 'stash-drop':
        if (a === 'stash-drop' && !(await ask({ title: 'Delete this stash?', ok: 'Delete', danger: true }))) return;
        if (await call('stash', { op: a.slice(6), index: +ds.i }, 'Applying')) { await reloadOpen(null); S.br = null; refresh(); }
        return;
      case 'addremote': { const v = await ask({ title: 'Add a remote', fields: [{ label: 'Name', value: st.remote ? 'upstream' : 'origin' }, { label: 'Address', placeholder: 'https://github.com/user/project.git' }], ok: 'Add' }); if (v && v[0] && v[1] && await call('remote-add', { name: v[0], url: v[1] })) { S.br = null; refresh(); } return; }
      case 'delremote-cfg': if (await ask({ title: 'Remove the remote ' + ds.r + '?', text: 'Only the link is removed; nothing on GitHub changes.', ok: 'Remove', danger: true }) && await call('remote-remove', { name: ds.r })) { S.br = null; refresh(); } return;
      case 'toggledir': {
        S.fsel = ds.p;
        if (el && el.classList && el.classList.contains('skipped')) { markSel(el); return; }
        if (S.open.has(ds.p)) S.open.delete(ds.p); else S.open.add(ds.p);
        const inEx = !!(el && el.closest && el.closest('.explorer'));
        if (!panel.hidden) draw();
        drawExplorer();
        const t = inEx ? $('exTree') : $('gTree'); if (t) t.focus();
        return;
      }
      case 'save-settings': {
        const r = await call('settings', { name: $('gsName').value, email: $('gsEmail').value, autoPull: $('gsPull').checked, pullEvery: +$('gsEvery').value, autoPush: $('gsPush').checked, commitOnSave: $('gsSave').checked, reopenLast: $('gsReopen').checked });
        if (r) { S.state.settings = r; say('Settings saved.', 'ok'); }
        return;
      }
      case 'reveal': return call('reveal');
      case 'open-github': return call('open-github');
    }
  }
  async function doPull() {
    const r = await call('pull', null, 'Pulling');
    if (!r) return false;
    if (r.conflicts) say(`Conflicts in ${r.conflicts.join(', ')}. Fix them, save, then commit to finish the merge.`, 'err');
    else say(r.pulled ? `Pulled ${r.pulled} commit(s).` : 'Already up to date.', 'ok');
    await reloadOpen(r.changed || null);
    S.log = null; S.br = null; S.files = null;
    await refresh();
    return !r.conflicts;
  }
  async function doPush() {
    const r = await call('push', {}, 'Pushing');
    if (r) say('Pushed to ' + (S.st.remote || 'the remote') + '.', 'ok');
    S.log = null; S.br = null;
    await refresh();
    return !!r;
  }
  // after a pull, a discard or a branch switch, reload the file in the editor if it changed on disk
  async function reloadOpen(paths) {
    const P = window.PGDoc; if (!P || !P.path() || !S.st) return;
    const cur = P.path(), dir = S.st.dir;
    if (!cur.startsWith(dir)) return;
    const rel = cur.slice(dir.length + 1).split(/[\\/]/).join('/');
    if (paths && !paths.some(p => p === cur || p === rel || p.endsWith(rel))) return;
    const r = await D.git('read', { path: rel });
    if (!r.ok || r.data.text == null) return;
    const res = P.reload(cur, r.data.text);
    if (res === 'dirty') say(`${rel} changed on disk, but the editor has unsaved changes, so it was not reloaded.`, 'err');
  }
  function markSel(el) { document.querySelectorAll('.gtree li').forEach(li => li.classList.toggle('sel', li.dataset.p === S.fsel)); const t = el && el.closest && el.closest('.gtree'); if (t) t.focus(); }
  async function openFile(rel) {
    const r = await call('read', { path: rel });
    if (!r) return;
    if (r.text == null) { say('This is a binary file, so it cannot be shown.', 'err'); return; }
    if (window.PGDoc) { if (await window.PGDoc.open(r.path, r.text)) say('Opened ' + rel + '.', ''); return; }
    const pv = $('gPreview') || $('gDiff');
    if (pv) pv.innerHTML = `<div class="gdiff"><div class="gdh">${esc(rel)}</div><pre class="gpre">${esc(r.text.slice(0, 200000))}</pre></div>`;
  }
  function repoMenu(anchor) {
    const old = document.querySelector('.gmenu'); if (old) { old.remove(); return; }
    const m = document.createElement('div');
    m.className = 'gmenu';
    const recent = (S.state.settings.recent || []).filter(r => r !== S.state.dir);
    m.innerHTML = `<button type="button" data-a="open">Open a folder…</button><button type="button" data-a="clone">Clone from GitHub…</button>${S.st && !S.st.remote ? '<button type="button" data-a="publish">Publish to GitHub…</button>' : ''}<button type="button" data-a="reveal">Show in folder</button><button type="button" data-a="close-repo">Close repository</button>${recent.length ? '<hr>' + recent.map(r => `<button type="button" data-a="recent" data-d="${esc(r)}">${esc(r.split(/[\\/]/).pop())}<small>${esc(r)}</small></button>`).join('') : ''}`;
    const r = anchor.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    m.style.left = (r.left - pr.left) + 'px'; m.style.top = (r.bottom - pr.top + 4) + 'px';
    panel.appendChild(m);
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
  }

  /* ---------- sign-in, clone, publish ---------- */
  async function signIn() {
    const s = S.state || await call('state');
    const d = document.createElement('dialog');
    d.className = 'gdlg';
    d.innerHTML = `<h3>Sign in to GitHub</h3>
      ${s && s.deviceFlow ? `<div class="gopt"><b>With your browser</b><p>GitHub opens in your browser; type the code shown here.</p><div class="gcode" id="gDevCode"></div><button class="btn primary" type="button" id="gDev">Sign in with the browser</button></div><hr>` : ''}
      <div class="gopt"><b>With a personal access token</b><p>1. <a href="#" id="gTokPage">Create a token on GitHub</a> (the page opens with the right permissions: <code>repo</code>, <code>read:user</code>, <code>user:email</code>).<br>2. Copy it and paste it here.</p>
        <input type="password" id="gTok" placeholder="ghp_… or github_pat_…" autocomplete="off" spellcheck="false"><div class="row"><span class="err" id="gTokErr"></span><span class="grow"></span><button class="btn" type="button" id="gCancel">Cancel</button><button class="btn primary" type="button" id="gTokGo">Sign in</button></div></div>
      <p class="gnote">The sign-in is kept on this computer, encrypted by the system, and sent only to github.com.</p>`;
    document.body.appendChild(d);
    let polling = false;
    const done = async () => { if (polling) await D.git('login-device-cancel'); d.close(); d.remove(); refresh(); };
    d.addEventListener('cancel', e => { e.preventDefault(); done(); });
    d.querySelector('#gCancel').onclick = done;
    d.querySelector('#gTokPage').onclick = e => { e.preventDefault(); D.git('token-page'); };
    d.querySelector('#gTokGo').onclick = async () => {
      const err = d.querySelector('#gTokErr'); err.textContent = 'Checking…';
      const r = await D.git('login-token', { token: d.querySelector('#gTok').value });
      if (!r.ok) { err.textContent = r.error; return; }
      say(`Signed in as ${r.data.login}.`, 'ok'); done();
    };
    d.querySelector('#gTok').onkeydown = e => { if (e.key === 'Enter') d.querySelector('#gTokGo').click(); };
    const dev = d.querySelector('#gDev');
    if (dev) dev.onclick = async () => {
      dev.disabled = true;
      const r = await D.git('login-device-start');
      if (!r.ok) { d.querySelector('#gDevCode').textContent = r.error; dev.disabled = false; return; }
      d.querySelector('#gDevCode').innerHTML = `<span>${esc(r.data.user_code)}</span><small>Waiting for you to approve in the browser…</small>`;
      if (D.copy) D.copy(r.data.user_code);
      polling = true;
      const w = await D.git('login-device-wait', { d: r.data._d });
      polling = false;
      if (!w.ok) { d.querySelector('#gDevCode').textContent = w.error; dev.disabled = false; return; }
      say(`Signed in as ${w.data.login}.`, 'ok'); done();
    };
    d.showModal();
    setTimeout(() => (dev || d.querySelector('#gTok')).focus(), 0);
  }
  async function cloneDlg() {
    S.state = (await call('state')) || S.state;   // the sign-in may have changed since the panel last looked
    const d = document.createElement('dialog');
    d.className = 'gdlg wide';
    d.innerHTML = `<h3>Clone a repository</h3>
      <label>Address <input type="text" id="gUrl" placeholder="https://github.com/user/project.git" spellcheck="false"></label>
      <div id="gRepos">${S.state && S.state.signedIn ? '<p class="gempty">Loading your repositories…</p>' : '<p class="gnote">Sign in to GitHub to choose from your own repositories, including private ones.</p>'}</div>
      <div class="row"><span class="err" id="gCloneErr"></span><span class="grow"></span><button class="btn" type="button" id="gCancel">Cancel</button><button class="btn primary" type="button" id="gGo">Clone…</button></div>`;
    document.body.appendChild(d);
    const done = () => { d.close(); d.remove(); };
    d.addEventListener('cancel', e => { e.preventDefault(); done(); });
    d.querySelector('#gCancel').onclick = done;
    d.querySelector('#gGo').onclick = async () => {
      const url = d.querySelector('#gUrl').value.trim();
      if (!url) return;
      d.querySelector('#gCloneErr').textContent = 'Choose where to put it…';
      const r = await D.git('clone', { url });
      if (!r.ok) { d.querySelector('#gCloneErr').textContent = r.error; return; }
      if (!r.data) { d.querySelector('#gCloneErr').textContent = ''; return; }
      done(); S.tab = 'files'; say('Cloned into ' + r.data.dir + '.', 'ok'); if (panel.hidden) openPanel(); else refresh(true);
    };
    d.showModal(); d.querySelector('#gUrl').focus();
    if (S.state && S.state.signedIn) {
      const r = await D.git('repos');
      const box = d.querySelector('#gRepos');
      if (!box) return;
      if (!r.ok) { box.innerHTML = `<p class="err">${esc(r.error)}</p>`; return; }
      box.innerHTML = `<input type="search" id="gFind" placeholder="Search your repositories" aria-label="Search"><ul class="grepos">${r.data.map(x => `<li><button type="button" data-u="${esc(x.url)}"><b>${esc(x.full)}</b>${x.private ? ' <i>private</i>' : ''}<small>${esc(x.description)}</small></button></li>`).join('')}</ul>`;
      box.querySelector('ul').onclick = e => { const b = e.target.closest('button[data-u]'); if (b) { d.querySelector('#gUrl').value = b.dataset.u; box.querySelectorAll('button.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } };
      box.querySelector('ul').ondblclick = e => { if (e.target.closest('button[data-u]')) d.querySelector('#gGo').click(); };
      box.querySelector('#gFind').oninput = e => { const q = e.target.value.toLowerCase(); box.querySelectorAll('li').forEach(li => { li.hidden = !li.textContent.toLowerCase().includes(q); }); };
    }
  }
  async function publishDlg() {
    if (!S.state.signedIn) { say('Sign in to GitHub first.', 'err'); return signIn(); }
    const name = (S.st ? S.st.name : 'project').replace(/[^\w.-]+/g, '-');
    const v = await ask({ title: 'Publish to GitHub', text: 'Creates a new repository on your GitHub account and pushes this one to it.', fields: [{ label: 'Repository name', value: name }, { label: 'Description (optional)' }, { type: 'check', label: 'Private (only you and people you invite can see it)', value: true }], ok: 'Publish' });
    if (!v || !v[0]) return;
    const r = await call('create-github', { name: v[0], description: v[1], private: v[2] }, 'Publishing');
    if (r) { say(r.pushed ? 'Published: ' + r.url : r.error ? `Created ${r.url}, but the first push failed: ${r.error}` : 'Created ' + r.url + '. Commit your files, then push.', r.error ? 'err' : 'ok'); refresh(true); }
  }

  /* ---------- events from the panel, the menu and the app ---------- */
  /* ---------- the Explorer: the open folder beside the code, for working in it directly ---------- */
  const ICON = d => `<svg class="gico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    file: ICON('<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>'),
    folder: ICON('<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.2h8.5A1.5 1.5 0 0 1 21 8.7V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/><path d="M12 10.5v6M9 13.5h6"/>'),
    refresh: ICON('<path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/>'),
    collapse: ICON('<path d="M7 14l5-5 5 5M7 19l5-5 5 5" opacity=".5"/>'),
    more: ICON('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
    close: ICON('<path d="M6 6l12 12M18 6L6 18"/>')
  };
  const exVisible = () => !!explorer && (S.state && S.state.dir ? exPref : exForce);
  function setExplorer(on) {
    if (!explorer) return;
    if (S.state && S.state.dir) { exPref = !!on; pref.set('explorer.show', on ? '1' : '0'); }
    exForce = !!on;
    if (on && S.state && S.state.dir && !S.files) { refresh(); return; }
    drawExplorer();
  }
  function drawExplorer() {
    if (!explorer) return;
    const show = exVisible();
    if (explBtn) { explBtn.hidden = false; explBtn.setAttribute('aria-pressed', show); }
    if (explorer.hidden === show) { explorer.hidden = !show; if (window.PG && window.PG.cm) setTimeout(() => window.PG.cm.refresh(), 0); }
    if (!show) return;
    const s = S.state, old = $('exTree'), scroll = old ? old.scrollTop : 0;
    if (!s || !s.dir) {
      const recent = (s && s.settings.recent) || [];
      explorer.innerHTML = `<div class="exhead"><b>Explorer</b><span class="grow"></span><button type="button" class="exib" data-a="ex-hide" title="Hide the Explorer">${IC.close}</button></div>
        <div class="exempty"><p>No folder is open.</p><button class="btn primary" type="button" data-a="open">Open a folder…</button>
        ${recent.length ? `<h4>Recent</h4>${recent.map(r => `<button type="button" class="exrecent" data-a="recent" data-d="${esc(r)}" title="${esc(r)}">${IC.folder.replace('<path d="M12 10.5v6M9 13.5h6"/>', '')}<span>${esc(r.split(/[\\/]/).pop())}</span></button>`).join('')}` : ''}
        <p class="gnote">Work directly in a folder on your computer: create files, edit them here and save them in place (Ctrl + S).</p></div>
        <div class="gmsg" id="exMsg"></div>`;
      drawMsg();
      return;
    }
    const name = s.dir.split(/[\\/]/).pop();
    const auto = window.PGDoc && window.PGDoc.autoSave ? window.PGDoc.autoSave() : false;
    const git = S.st && !S.st.notRepo && !exam ? `<button type="button" class="exgit" data-a="git-panel" title="Open the Git panel">${BRANCH_ICON} ${esc(S.st.branch || 'Git')}${S.st.files.length ? ` <i>${S.st.files.length}</i>` : ''}</button>` : '';
    explorer.innerHTML = `<div class="exhead"><b title="${esc(s.dir)}">${esc(name)}</b><span class="grow"></span>
        <button type="button" class="exib" data-a="fs-newfile" title="New file (Ctrl + Alt + N)">${IC.file}</button>
        <button type="button" class="exib" data-a="fs-newfolder" title="New folder">${IC.folder}</button>
        <button type="button" class="exib" data-a="fs-refresh" title="Refresh">${IC.refresh}</button>
        <button type="button" class="exib" data-a="fs-collapse" title="Collapse all folders">${IC.collapse}</button>
        <button type="button" class="exib" data-a="ex-menu" title="Folder: open another, recent folders, show in folder, close">${IC.more}</button>
        <button type="button" class="exib" data-a="ex-hide" title="Hide the Explorer (Ctrl + Shift + E)">${IC.close}</button></div>
      <input type="search" class="gfilter exfilter" data-f="exFilter" placeholder="Find a file" aria-label="Find a file" value="${esc(S.exFilter || '')}">
      <ul class="gtree" id="exTree" tabindex="0" aria-label="Files of ${esc(name)}">
        <li class="groot${S.fsel === '' ? ' sel' : ''}" data-a="fs-select" data-p="" data-dir="1" title="${esc(s.dir)}"><span class="tw">▾</span>${esc(name)}</li>
        ${S.files ? treeRows(S.exFilter) : '<li class="gempty">Loading…</li>'}
      </ul>
      <div class="exfoot"><label class="chk" title="Save the open file a moment after you stop typing"><input type="checkbox" id="exAuto"${auto ? ' checked' : ''}> Auto-save</label><span class="grow"></span>${git}</div>
      <div class="gmsg" id="exMsg"></div>`;
    const t = $('exTree'); if (t) t.scrollTop = scroll;
    drawMsg();
  }
  function explorerMenu(anchor) {
    const old = document.querySelector('.gmenu'); if (old) { old.remove(); return; }
    const m = document.createElement('div');
    m.className = 'gmenu fixed';
    const recent = (S.state.settings.recent || []).filter(r => r !== S.state.dir);
    m.innerHTML = `<button type="button" data-a="open">Open another folder…</button><button type="button" data-a="fs-reveal" data-p="">Show in ${/Mac/.test(navigator.platform) ? 'Finder' : 'Explorer'}</button>${exam ? '' : '<button type="button" data-a="git-panel">Git panel</button>'}<button type="button" data-a="close-repo">Close the folder</button>${recent.length ? '<hr>' + recent.map(r => `<button type="button" data-a="recent" data-d="${esc(r)}">${esc(r.split(/[\\/]/).pop())}<small>${esc(r)}</small></button>`).join('') : ''}`;
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.left = Math.max(4, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
    m.style.top = (r.bottom + 4) + 'px';
    m.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el) return; e.preventDefault(); e.stopPropagation(); m.remove(); act(el.dataset.a, el); });
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
  }
  if (explBtn) explBtn.onclick = () => setExplorer(!exVisible());

  bindTree(panel);
  if (explorer) bindTree(explorer);
  if (explorer) explorer.addEventListener('change', e => { if (e.target.id === 'exAuto' && window.PGDoc) { window.PGDoc.autoSave(e.target.checked); say(e.target.checked ? 'Auto-save is on: files are saved a moment after you stop typing.' : 'Auto-save is off.', 'ok'); } });
  D.onMenu(a => {
    if (a.startsWith('folder:')) {
      const w = a.slice(7);
      if (w === 'open') return act('open');
      if (w === 'close') return act('close-repo');
      if (w === 'explorer') return setExplorer(!exVisible());
      if (w === 'newfile') { setExplorer(true); return (S.files ? Promise.resolve() : refresh()).then(() => fsAction('fs-newfile', null)); }
      return;
    }
    if (!a.startsWith('git:')) return;
    const what = a.slice(4);
    if (what === 'panel') return panel.hidden ? openPanel() : closePanel();
    if (panel.hidden) openPanel();
    const go = { commit: () => { S.tab = 'changes'; refresh().then(() => { const t = $('gCommitMsg'); if (t) t.focus(); }); }, pull: () => doPull(), push: () => doPush(), fetch: () => act('fetch'),
      open: () => act('open'), clone: () => cloneDlg(), publish: () => publishDlg(), signin: () => signIn(), settings: () => act('tab-settings') }[what];
    if (go) setTimeout(go, 50);
  });
  D.onGit(async ev => {
    if (ev.type === 'progress') { if (S.busy) { S.progress = ev.total ? `${ev.phase} ${Math.round(ev.loaded / ev.total * 100)}%` : ev.phase; drawMsg(); } return; }
    if (ev.type === 'pulled') { say(`Pulled ${ev.n} new commit(s) from GitHub.`, 'ok'); await reloadOpen(ev.changed); S.log = null; S.files = null; }
    if (ev.type === 'behind') say(`GitHub has ${ev.n} new commit(s). Commit or stash your changes, then pull.`, '');
    if (ev.type === 'conflict') say(`Pulling found conflicts in ${ev.files.join(', ')}.`, 'err');
    refresh();
  });
  if (window.PGDoc) {
    // a file opened from a repository folder: the panel follows that repository
    // a file opened in the editor is shown (folders opened, row selected) in the Explorer
    const reveal = p => {
      const d = S.state && S.state.dir;
      if (!d || !(p.length > d.length && p.startsWith(d) && /[\\/]/.test(p[d.length]))) return;
      const rel = p.slice(d.length + 1).split(/[\\/]/).join('/'), parts = rel.split('/');
      for (let i = 1; i < parts.length; i++) S.open.add(parts.slice(0, i).join('/'));
      S.fsel = rel;
    };
    window.PGDoc.onOpened(async p => {
      const r = await D.git('detect', { file: p });
      if (r.ok && r.data && (!S.state || S.state.dir !== r.data.dir)) await refresh(true);
      reveal(p);
      if (S.files) drawExplorer(); else refresh();
    });
    window.PGDoc.onSaved(async (p, how) => {
      const s = S.state || await call('state');
      if (!s || !s.dir) return;
      if (!(how && how.auto)) S.files = null;   // a file saved into the folder for the first time appears in the list
      if (s.settings.commitOnSave && !(how && how.auto) && !exam) {
        const r = await D.git('quick-commit', { file: p });
        if (r.ok && r.data && r.data.oid) say(`Committed ${p.split(/[\\/]/).pop()}${r.data.pushed ? ' and pushed it' : ''}.${r.data.error ? ' Push failed: ' + r.data.error : ''}`, r.data.error ? 'err' : 'ok');
        else if (!r.ok) say(r.error, 'err');
      }
      refresh();
    });
  }
  D.onExam(on => { exam = on; if (on) closePanel(); refresh(); });
  // a command in the terminal changed the open folder: show the new state
  document.addEventListener('pg-term-ran', () => { S.log = null; S.br = null; S.files = null; refresh(); });
  // start: in exam mode only the Explorer works; the last folder opens again if the setting is on
  D.examState().then(async on => {
    exam = on;
    await refresh();
    const s = S.state;
    if (s && !s.dir && s.settings.reopenLast && s.settings.recent && s.settings.recent[0]) {
      const r = await D.git('open-dir', { dir: s.settings.recent[0] });
      if (r.ok) {
        S.tab = r.data.isRepo ? 'changes' : 'files';
        await refresh(true);
        // and the file that was open in it, if it is still there
        const last = pref.get('lastfile'), d = r.data.dir;
        if (last && last.length > d.length && last.startsWith(d) && /[\\/]/.test(last[d.length])) {
          const rel = last.slice(d.length + 1).split(/[\\/]/).join('/');
          const f = await D.git('read', { path: rel });
          if (f.ok && f.data.text != null && window.PGDoc) await window.PGDoc.open(f.data.path, f.data.text);
        }
      }
    }
  });
})();
