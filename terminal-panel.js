// Git practice terminal of the code editor (desktop app only): a terminal where students type real git commands
// and get git's own answers, plus guided lessons that check each step. The commands run in the app
// (desktop/terminal.js) through window.desktop.term(op, args); this file is only the interface.
// On the website (no window.desktop) the Terminal button stays hidden.
(() => {
  'use strict';
  const D = window.desktop;
  if (!D || !D.term) return;
  const $ = PGUtil.$;
  const panel = $('termPanel'), btn = $('termBtn');
  if (!panel || !btn) return;
  btn.hidden = false;
  const pref = PGUtil.store('ccp.term.');
  const esc = PGUtil.esc;
  // `code` in lesson text
  const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  const ICON = {
    term: '<svg class="tico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9l3 3-3 3M12.5 15H17"/></svg>',
    clear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  btn.innerHTML = ICON.term + ' Terminal';

  const S = { prompt: null, lessons: [], lesson: null, busy: false, exam: false, started: false, hist: [], hi: -1, draft: '', hintOpen: false, queue: [] };
  try { S.hist = JSON.parse(pref.get('history') || '[]'); } catch (_) { S.hist = []; }
  const done = () => { try { return new Set(JSON.parse(pref.get('done') || '[]')); } catch (_) { return new Set(); } };
  const markDone = id => { const d = done(); d.add(id); pref.set('done', JSON.stringify([...d])); };

  panel.innerHTML = `
    <div class="thead">
      <b>Terminal</b>
      <span class="twhere" role="group" aria-label="Where the terminal works">
        <button type="button" data-where="practice" title="A practice folder kept by the app: experiment freely">Practice</button>
        <button type="button" data-where="folder" id="tFolderBtn" title="The folder open in the Explorer">Folder</button>
      </span>
      <span class="grow"></span>
      <button class="btn" type="button" id="tLessonsBtn" title="Guided lessons that check each step">Lessons</button>
      <button class="ticon" type="button" id="tClear" title="Clear the screen (Ctrl + L)" aria-label="Clear the screen">${ICON.clear}</button>
      <button class="ticon" type="button" id="tClose" title="Close (Esc)" aria-label="Close the terminal">${ICON.close}</button>
    </div>
    <section class="tlesson" id="tLesson" hidden aria-live="polite"></section>
    <div class="tbody">
      <div class="tlist" id="tList" hidden></div>
      <div class="tscreen" id="tScreen">
        <div class="tout" id="tOut" role="log" aria-label="Terminal output"></div>
        <div class="tline" id="tLine"><span class="tprompt" id="tPrompt"></span><input class="tin" id="tIn" type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command"></div>
      </div>
    </div>`;
  const out = $('tOut'), screen = $('tScreen'), input = $('tIn'), lessonEl = $('tLesson'), listEl = $('tList');

  /* ---------- ANSI colours to HTML ---------- */
  function ansi(text) {
    let html = '', open = 0;
    const re = /\x1b\[([0-9;]*)m/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      html += esc(text.slice(last, m.index));
      last = re.lastIndex;
      const codes = m[1].split(';').filter(Boolean).map(Number);
      if (!codes.length || codes.includes(0)) { html += '</span>'.repeat(open); open = 0; if (!codes.length || codes.every(x => x === 0)) continue; }
      const cls = codes.filter(x => x).map(x => x === 1 ? 'a-b' : x === 2 ? 'a-d' : 'a-' + x).join(' ');
      if (cls) { html += `<span class="${cls}">`; open++; }
    }
    html += esc(text.slice(last)) + '</span>'.repeat(open);
    return html;
  }
  function print(html, cls) {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.innerHTML = html;
    out.appendChild(d);
    // keep the screen light: only the newest output
    while (out.childElementCount > 1500) out.firstElementChild.remove();
    scrollEnd();
  }
  const scrollEnd = () => { screen.scrollTop = screen.scrollHeight; };
  function promptHtml(p) {
    if (!p) return '<span class="pp-dollar">$ </span>';
    return `<span class="pp-path">${esc(p.path)}</span>${p.branch ? ` <span class="pp-br">(${esc(p.branch)}${p.state ? `<span class="pp-state">|${esc(p.state)}</span>` : ''})</span>` : ''}<span class="pp-dollar"> $ </span>`;
  }
  function drawPrompt() {
    $('tPrompt').innerHTML = promptHtml(S.prompt);
    const p = S.prompt || {};
    for (const b of panel.querySelectorAll('.twhere button')) b.setAttribute('aria-pressed', String(b.dataset.where === (p.where || 'practice')));
    const fb = $('tFolderBtn');
    fb.disabled = !p.folder;
    fb.textContent = p.folder || 'Folder';
    fb.title = p.folder ? `Work in ${p.folder}, the folder open in the Explorer` : 'Open a folder in the Explorer (File → Open Folder…) to use the terminal there';
  }

  /* ---------- talking to the app ---------- */
  async function call(op, args) {
    const r = await D.term(op, args);
    if (!r || !r.ok) throw new Error((r && r.error) || 'The terminal did not answer.');
    return r.data;
  }
  function welcome() {
    print(`<span class="tl-info">Git practice terminal. Type real git commands; they run on this computer, offline.
Practice is a scratch folder kept by the app, so experiment freely.
Type <b>help</b> for the file commands, <b>git help</b> for git, or open <b>Lessons</b> for guided practice.</span>`);
  }
  async function start(where) {
    try {
      const d = await call('start', where ? { where } : {});
      S.prompt = d.prompt; S.lessons = d.lessons; S.lesson = d.lesson;
      if (!S.started) { S.started = true; welcome(); }
      drawPrompt(); drawLesson();
    } catch (e) { print(esc(e.message), 'tl-err'); }
  }

  /* ---------- opening and closing ---------- */
  function openPanel() {
    if (S.exam) return;
    if (window.Viz && window.Viz.close) window.Viz.close();
    if (window.PG && window.PG.closeSim) window.PG.closeSim();
    const gp = $('gitPanel'); if (gp && !gp.hidden && $('gitBtn')) $('gitBtn').click();
    panel.hidden = false; document.body.classList.add('termopen'); btn.setAttribute('aria-pressed', 'true');
    if (window.PG && window.PG.cm) window.PG.cm.refresh();
    start();
    setTimeout(() => input.focus(), 30);
  }
  function closePanel() {
    if (panel.hidden) return;
    panel.hidden = true; document.body.classList.remove('termopen'); btn.setAttribute('aria-pressed', 'false');
    if (window.PG && window.PG.cm) window.PG.cm.refresh();
  }
  btn.onclick = () => panel.hidden ? openPanel() : closePanel();
  $('tClose').onclick = closePanel;
  $('tClear').onclick = () => { out.innerHTML = ''; input.focus(); };
  // the other side panels take the same place: opening one closes the terminal
  for (const id of ['vizBtn', 'animBtn', 'gitBtn']) { const b = $(id); if (b) b.addEventListener('click', () => closePanel(), true); }
  window.PGTerm = { open: openPanel, close: closePanel, toggle: () => panel.hidden ? openPanel() : closePanel() };
  panel.querySelector('.twhere').addEventListener('click', async e => {
    const b = e.target.closest('button[data-where]');
    if (!b || b.disabled || S.busy) return;
    if (S.lesson && !confirm('Leave the lesson? Your work in it stays in the practice folder.')) return;
    try { const d = await call('where', { where: b.dataset.where }); S.prompt = d.prompt; S.lesson = null; drawPrompt(); drawLesson(); print(`<span class="tl-info">Now in ${esc(d.prompt.path)}${d.prompt.where === 'folder' ? ': your own folder, so changes here are real.' : '.'}</span>`); }
    catch (err) { print(esc(err.message), 'tl-err'); }
    input.focus();
  });
  // a click anywhere on the screen (but not a text selection) puts the cursor in the command line
  screen.addEventListener('mouseup', () => { if (!String(getSelection())) input.focus(); });

  /* ---------- running commands ---------- */
  async function run(line) {
    S.busy = true; $('tLine').classList.add('busy');
    print(promptHtml(S.prompt) + esc(line), 'tl-cmd');
    if (line.trim()) { if (S.hist[S.hist.length - 1] !== line) S.hist.push(line); S.hist = S.hist.slice(-300); pref.set('history', JSON.stringify(S.hist)); }
    S.hi = -1; S.draft = '';
    try {
      if (line.trim()) {
        const r = await call('run', { line });
        if (r.clear) out.innerHTML = '';
        if (r.history) print(esc(S.hist.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join('\n')));
        if (r.output) print(ansi(r.output));
        S.prompt = r.prompt; drawPrompt();
        if (r.lesson) {
          const before = S.lesson ? S.lesson.step : 0;
          S.lesson = r.lesson;
          if (r.lesson.passed) {
            print(`✓ ${r.lesson.passed > 1 ? r.lesson.passed + ' steps' : 'Step'} done${r.lesson.done ? ': lesson complete!' : ''}`, 'tl-good');
            S.hintOpen = false;
            if (r.lesson.done) markDone(r.lesson.id);
          }
          if (r.lesson.step !== before || r.lesson.passed) drawLesson(true);
        }
        if (r.open) await openInEditor(r.open);
        if (r.exit) closePanel();
        await afterCommand();
      }
    } catch (e) { print(esc(e.message), 'tl-err'); }
    S.busy = false; $('tLine').classList.remove('busy');
    scrollEnd();
    if (S.queue.length) return run(S.queue.shift());
    input.focus();
  }
  async function openInEditor(p) {
    if (!window.PGDoc) return;
    const text = await call('read', { path: p }).catch(() => null);
    if (text == null) return;
    await window.PGDoc.open(p, text);
  }
  // the file open in the editor may have been changed by a command (checkout, merge, restore...): reload it
  async function afterCommand() {
    if (window.PGDoc && window.PGDoc.path()) {
      const p = window.PGDoc.path();
      const text = await call('read', { path: p }).catch(() => null);
      if (text != null) {
        const r = window.PGDoc.reload(p, text);
        if (r === 'dirty') print(`<span class="tl-info">Note: ${esc(p.split(/[\\/]/).pop())} changed on disk, but the editor has unsaved changes, so it was not reloaded.</span>`);
      }
    }
    if (S.prompt && S.prompt.where === 'folder') document.dispatchEvent(new CustomEvent('pg-term-ran'));
  }

  input.addEventListener('keydown', async e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const line = input.value; input.value = '';
      if (S.busy) { S.queue.push(line); return; }
      run(line);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!S.hist.length) return;
      if (S.hi === -1) { if (e.key === 'ArrowDown') return; S.draft = input.value; S.hi = S.hist.length; }
      S.hi += e.key === 'ArrowUp' ? -1 : 1;
      if (S.hi < 0) S.hi = 0;
      if (S.hi >= S.hist.length) { S.hi = -1; input.value = S.draft; }
      else input.value = S.hist[S.hi];
      requestAnimationFrame(() => input.setSelectionRange(input.value.length, input.value.length));
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const pos = input.selectionStart, line = input.value.slice(0, pos), rest = input.value.slice(pos);
      try {
        const r = await call('complete', { line });
        if (r.cands && r.cands.length) { print(promptHtml(S.prompt) + esc(input.value), 'tl-cmd'); print(esc(r.cands.join('  '))); }
        input.value = r.line + rest;
        input.setSelectionRange(r.line.length, r.line.length);
      } catch (_) {}
      return;
    }
    if (e.ctrlKey && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'l') { e.preventDefault(); out.innerHTML = ''; return; }
      if (k === 'c' && !String(getSelection())) { e.preventDefault(); print(promptHtml(S.prompt) + esc(input.value) + '^C', 'tl-cmd'); input.value = ''; S.hi = -1; return; }
      if (k === 'u') { e.preventDefault(); input.value = input.value.slice(input.selectionStart); input.setSelectionRange(0, 0); return; }
    }
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { if (!listEl.hidden) { listEl.hidden = true; return; } closePanel(); }
  });
  // pasting several lines runs them one after another, like a real terminal
  input.addEventListener('paste', e => {
    const text = (e.clipboardData || window.clipboardData).getData('text');
    if (!/\n/.test(text)) return;
    e.preventDefault();
    const lines = text.replace(/\r/g, '').split('\n');
    const lastLine = text.endsWith('\n') ? '' : lines.pop();
    const first = input.value.slice(0, input.selectionStart) + lines.shift();
    const todo = [first, ...lines].filter(l => l !== undefined);
    input.value = lastLine || '';
    if (S.busy) { S.queue.push(...todo); return; }
    S.queue.push(...todo.slice(1));
    run(todo[0]);
  });

  /* ---------- lessons ---------- */
  function drawList() {
    const d = done();
    listEl.innerHTML = `<h3>Git lessons</h3>
      <p>Short exercises in their own practice folder. Type each command yourself: a step is done when the repository is in the right state, and the Hint button shows a command if you are stuck.</p>
      <ol>${S.lessons.map(l => `<li class="${d.has(l.id) ? 'done' : ''}"><button type="button" data-lesson="${esc(l.id)}"><b>${esc(l.title)}</b><em>${l.steps} steps · ~${l.minutes} min</em><small>${rich(l.summary)}</small></button></li>`).join('')}</ol>
      <div class="tfoot"><button class="btn" type="button" id="tListClose">Back to the terminal</button><button class="tl-link" type="button" id="tResetPractice" title="Delete everything in the practice folder">Empty the practice folder…</button></div>`;
  }
  $('tLessonsBtn').onclick = () => {
    if (!listEl.hidden) { listEl.hidden = true; input.focus(); return; }
    drawList(); listEl.hidden = false;
  };
  listEl.addEventListener('click', async e => {
    const b = e.target.closest('[data-lesson]');
    if (e.target.id === 'tListClose') { listEl.hidden = true; input.focus(); return; }
    if (e.target.id === 'tResetPractice') {
      if (!confirm('Delete everything in the practice folder (your practice repositories and lesson folders)? Your own folders are not touched.')) return;
      try { const d = await call('reset-practice'); S.prompt = d.prompt; S.lesson = null; drawPrompt(); drawLesson(); out.innerHTML = ''; print('<span class="tl-info">The practice folder is empty again.</span>'); } catch (err) { print(esc(err.message), 'tl-err'); }
      listEl.hidden = true; input.focus();
      return;
    }
    if (!b) return;
    listEl.hidden = true;
    startLesson(b.dataset.lesson);
  });
  async function startLesson(id) {
    try {
      const d = await call('lesson-start', { id });
      S.prompt = d.prompt; S.lesson = d.lesson; S.hintOpen = false;
      drawPrompt(); drawLesson();
      out.innerHTML = '';
      print(`<span class="tl-info">Lesson: ${esc(d.lesson.title)}. A fresh folder has been prepared for it: ${esc(d.prompt.path)}</span>`);
    } catch (e) { print(esc(e.message), 'tl-err'); }
    input.focus();
  }
  function drawLesson(fresh) {
    const L = S.lesson;
    lessonEl.hidden = !L;
    $('tLessonsBtn').textContent = 'Lessons';
    if (!L) { lessonEl.innerHTML = ''; return; }
    const bar = `<div class="tl-bar" aria-hidden="true">${L.steps.map((_, i) => `<i class="${i < L.step ? 'done' : i === L.step ? 'now' : ''}"></i>`).join('')}</div>`;
    if (L.done) {
      const i = S.lessons.findIndex(x => x.id === L.id), next = S.lessons[i + 1];
      lessonEl.innerHTML = `<div class="tl-top"><small>Lesson</small><h3>${esc(L.title)}</h3><button class="tl-link" type="button" data-a="leave">Close</button></div>${bar}
        <div class="tl-done"><div class="big">✓ Lesson complete</div><p>You did every step with real git commands.${next ? '' : ' That was the last lesson: well done!'}</p>
        <div class="row">${next ? `<button class="btn primary" type="button" data-a="next" data-id="${esc(next.id)}">Next: ${esc(next.title)} →</button>` : ''}<button class="btn" type="button" data-a="again">Do it again</button><button class="btn" type="button" data-a="list">All lessons</button></div></div>`;
      return;
    }
    const st = L.current;
    lessonEl.innerHTML = `<div class="tl-top"><small>Step ${L.step + 1} of ${L.total}</small><h3>${esc(L.title)}</h3><button class="tl-link" type="button" data-a="list">All lessons</button><button class="tl-link" type="button" data-a="leave" title="Leave the lesson">Leave</button></div>${bar}
      <div class="tl-step"><span class="tl-num">${L.step + 1}</span><div><h4>${esc(st.title)}</h4><p>${rich(st.text)}</p></div>
        <div class="tl-actions"><button class="btn" type="button" data-a="hint" aria-expanded="${S.hintOpen}">${S.hintOpen ? 'Hide hint' : 'Hint'}</button><button class="tl-link" type="button" data-a="skip" title="Mark this step done and go on">Skip step</button><button class="tl-link" type="button" data-a="again" title="Start this lesson again with a fresh folder">Restart</button></div>
        <div class="tl-hint" ${S.hintOpen && st.hint ? '' : 'hidden'}><span>${esc(st.hint || '')}</span><button type="button" data-a="type" title="Put the command in the command line (you still press Enter)">Type it</button></div>
      </div>`;
    if (fresh) lessonEl.scrollTop = 0;
  }
  lessonEl.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'hint') { S.hintOpen = !S.hintOpen; drawLesson(); return; }
    if (a === 'type') { input.value = S.lesson.current.hint; input.focus(); input.setSelectionRange(input.value.length, input.value.length); return; }
    if (a === 'skip') { try { const d = await call('lesson-skip'); S.lesson = d.lesson; S.hintOpen = false; if (d.lesson && d.lesson.done) markDone(d.lesson.id); drawLesson(true); } catch (err) { print(esc(err.message), 'tl-err'); } input.focus(); return; }
    if (a === 'again') return startLesson(S.lesson.id);
    if (a === 'next') return startLesson(b.dataset.id);
    if (a === 'list') { drawList(); listEl.hidden = false; return; }
    if (a === 'leave') { try { const d = await call('lesson-stop'); S.prompt = d.prompt; } catch (_) {} S.lesson = null; drawPrompt(); drawLesson(); input.focus(); }
  });

  /* ---------- the app's menu, exam mode, other panels ---------- */
  D.onMenu(a => { if (a === 'term:toggle') (panel.hidden ? openPanel : closePanel)(); else if (a === 'term:lessons') { openPanel(); setTimeout(() => { drawList(); listEl.hidden = false; }, 60); } });
  D.onExam(on => { S.exam = on; if (on) closePanel(); });
  D.examState().then(on => { S.exam = on; });
  // the folder open in the Explorer changed: the Folder button follows it
  document.addEventListener('pg-folder-changed', () => { if (!panel.hidden) start(); });
})();
