// Compact pickers in the style of macOS pop-up buttons, shared by every page.
// A picker shows the current choice with ⌃⌄ arrows. Click it (or press Space, Enter or an arrow key) for the menu;
// or roll through the choices by scrolling over it with a mouse wheel or trackpad, with a soft tick for each step.
//
//   PGPicker.enhance(select, opts)   a <select> becomes a picker; the select stays (hidden) and keeps working, so the
//                                    page's code still reads .value and hears 'change' events
//   PGPicker.fromSegment(seg, opts)  a row of buttons (aria-pressed) becomes a picker that clicks them
//   PGPicker.make(opts)              a picker for anything: items(), get(), set(value)
//   PGPicker.actions(label, items)   a menu button whose items run actions (File: New, Open…, Download)
//   opts.wheel: false turns rolling off (example lists that replace your code); opts.delay waits that many ms after
//   the last roll step before the choice is applied (choices that compile or load something).
// The tick can be turned off in the page menu (window.PGPicker.sound).
(function () {
  'use strict';
  const CHEV = '<svg class="pk-chev" viewBox="0 0 12 16" aria-hidden="true"><path d="M3 6l3-3 3 3M3 10l3 3 3-3"/></svg>';
  const SOUND_KEY = 'pg.picker.sound';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------------- the tick: a short, damped click like a clock gear ---------------- */
  let ac = null, lastTick = 0;
  function soundOn() { try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch (_) { return true; } }
  function tick() {
    if (!soundOn()) return;
    const now = performance.now();
    if (now - lastTick < 28) return;
    lastTick = now;
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, len = Math.floor(ac.sampleRate * 0.03);
      const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.0025));
      const src = ac.createBufferSource(); src.buffer = buf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 6;
      const g = ac.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      src.connect(bp).connect(g).connect(ac.destination);
      src.start(t); src.stop(t + 0.035);
    } catch (_) { /* no audio: rolling still works */ }
  }

  /* ---------------- the menu (one at a time) ---------------- */
  let menu = null;
  function closeMenu(focusBack) {
    if (!menu) return;
    const m = menu; menu = null;
    m.el.remove();
    m.btn.setAttribute('aria-expanded', 'false');
    m.btn.classList.remove('open');
    if (focusBack) m.btn.focus();
  }
  function openMenu(p) {
    if (menu && menu.p === p) { closeMenu(true); return; }
    closeMenu(false);
    const items = p.items();
    const cur = p.action ? undefined : p.get();
    const el = document.createElement('div');
    el.className = 'pkmenu';
    el.setAttribute('role', 'listbox');
    el.setAttribute('aria-label', p.label || 'Choices');
    let html = '', group = null;
    items.forEach((it, i) => {
      if (it.sep) { html += '<div class="pksep" role="separator"></div>'; return; }
      if (it.group !== undefined && it.group !== group) { group = it.group; if (group) html += `<div class="pkgrp">${esc(group)}</div>`; }
      const sel = !p.action && it.value === cur;
      html += `<div class="pkitem${sel ? ' cur' : ''}${it.disabled ? ' dis' : ''}" role="option" data-i="${i}" aria-selected="${sel}"${it.disabled ? ' aria-disabled="true"' : ''}${it.title ? ` title="${esc(it.title)}"` : ''}>`
        + `<span class="pkchk" aria-hidden="true">${sel ? '✓' : ''}</span>${it.icon || ''}<span class="pklab">${esc(it.label)}</span>${it.hint ? `<span class="pkhint">${esc(it.hint)}</span>` : ''}</div>`;
    });
    el.innerHTML = html;
    document.body.appendChild(el);
    const r = p.btn.getBoundingClientRect();
    el.style.minWidth = Math.max(r.width, 160) + 'px';
    const mh = el.offsetHeight, mw = el.offsetWidth;
    const below = innerHeight - r.bottom - 8, above = r.top - 8;
    const down = below >= Math.min(mh, 320) || below >= above;
    el.style.maxHeight = Math.max(120, down ? below - 6 : above - 6) + 'px';
    el.style.top = (down ? r.bottom + 4 : Math.max(8, r.top - 4 - Math.min(mh, above - 6))) + 'px';
    el.style.left = Math.max(8, Math.min(r.left, innerWidth - mw - 8)) + 'px';
    p.btn.setAttribute('aria-expanded', 'true');
    p.btn.classList.add('open');
    const opts = [...el.querySelectorAll('.pkitem')];
    menu = { p, el, btn: p.btn, opts, hi: -1, typed: '', typedAt: 0 };
    const start = opts.findIndex(o => o.classList.contains('cur'));
    highlight(start >= 0 ? start : opts.findIndex(o => !o.classList.contains('dis')), false);
    el.addEventListener('pointermove', e => { const o = e.target.closest('.pkitem'); if (o && !o.classList.contains('dis')) highlight(opts.indexOf(o), false); });
    el.addEventListener('click', e => { const o = e.target.closest('.pkitem'); if (o && !o.classList.contains('dis')) choose(+o.dataset.i); });
    el.addEventListener('pointerdown', e => e.preventDefault());   // keep the focus on the button
  }
  function highlight(i, sound) {
    if (!menu || i < 0 || i >= menu.opts.length) return;
    if (menu.hi >= 0) menu.opts[menu.hi].classList.remove('hi');
    if (sound && i !== menu.hi) tick();
    menu.hi = i;
    const o = menu.opts[i];
    o.classList.add('hi');
    const top = o.offsetTop, bot = top + o.offsetHeight;
    if (top < menu.el.scrollTop) menu.el.scrollTop = top - 4;
    else if (bot > menu.el.scrollTop + menu.el.clientHeight) menu.el.scrollTop = bot - menu.el.clientHeight + 4;
  }
  function move(d) {
    if (!menu) return;
    let i = menu.hi;
    for (let k = 0; k < menu.opts.length; k++) {
      i += d;
      if (i < 0 || i >= menu.opts.length) return;
      if (!menu.opts[i].classList.contains('dis')) { highlight(i, true); return; }
    }
  }
  function choose(i) {
    const p = menu.p, it = p.items()[i];
    closeMenu(true);
    if (!it || it.disabled) return;
    if (p.action) { it.run(); return; }
    p.commit(it.value);
  }
  document.addEventListener('pointerdown', e => { if (menu && !menu.el.contains(e.target) && !menu.btn.contains(e.target)) closeMenu(false); }, true);
  addEventListener('resize', () => closeMenu(false));
  addEventListener('blur', () => closeMenu(false));
  document.addEventListener('scroll', e => { if (menu && !menu.el.contains(e.target)) closeMenu(false); }, true);
  document.addEventListener('keydown', e => {
    if (!menu) return;
    const k = e.key;
    if (k === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (k === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (k === 'Home') { e.preventDefault(); menu.hi = -1; move(1); }
    else if (k === 'End') { e.preventDefault(); menu.hi = menu.opts.length; move(-1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); if (menu.hi >= 0) choose(+menu.opts[menu.hi].dataset.i); }
    else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    else if (k === 'Tab') closeMenu(false);
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // type the first letters of a choice to jump to it
      const now = Date.now();
      menu.typed = (now - menu.typedAt < 700 ? menu.typed : '') + k.toLowerCase(); menu.typedAt = now;
      const i = menu.opts.findIndex(o => !o.classList.contains('dis') && o.querySelector('.pklab').textContent.trim().toLowerCase().startsWith(menu.typed));
      if (i >= 0) highlight(i, true);
    }
  }, true);

  /* ---------------- a picker ---------------- */
  function make(o) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pk' + (o.cls ? ' ' + o.cls : '');
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    if (o.title) btn.title = o.title;
    const p = { btn, label: o.label, items: o.items, get: o.get, action: !!o.action, pending: null, timer: 0 };
    p.commit = v => { clearTimeout(p.timer); p.pending = null; btn.classList.remove('rolling'); if (v !== o.get()) o.set(v); render(); };
    function render() {
      const items = o.items().filter(it => !it.sep);
      const v = o.action ? null : p.pending != null ? p.pending : o.get();
      const it = o.action ? null : items.find(x => x.value === v);
      const pre = typeof o.prefix === 'function' ? o.prefix() : o.prefix;
      btn.innerHTML = (pre ? `<span class="pk-pre">${esc(pre)}</span>` : '')
        + (it && it.icon && !o.noIcon ? it.icon : '')
        + `<span class="pk-val">${esc(o.action ? o.label : it ? (it.short || it.label) : (o.empty || '—'))}</span>` + CHEV;
      btn.setAttribute('aria-label', (pre || o.label || '') + (it ? ': ' + it.label : ''));
    }
    p.render = render;
    btn.addEventListener('click', () => openMenu(p));
    btn.addEventListener('keydown', e => {
      if (menu && menu.p === p) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(p); }
    });
    if (o.wheel !== false && !o.action) {
      let acc = 0, lastStep = 0;
      btn.addEventListener('wheel', e => {
        if (btn.disabled) return;
        e.preventDefault();
        if (menu) closeMenu(false);
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
        acc += dy;
        const now = performance.now();
        // a trackpad sends many small deltas: one step per 30 px; a mouse wheel notch is one step
        if (Math.abs(acc) < 30 || now - lastStep < 45) return;
        const dir = acc > 0 ? 1 : -1; acc = 0; lastStep = now;
        const items = o.items().filter(it => !it.sep && !it.disabled && !it.noRoll);
        const v = p.pending != null ? p.pending : o.get();
        const i = items.findIndex(it => it.value === v), j = i + dir;
        if (j < 0 || j >= items.length) { btn.classList.add('end'); setTimeout(() => btn.classList.remove('end'), 160); return; }
        tick();
        btn.classList.remove('up', 'down'); void btn.offsetWidth; btn.classList.add(dir > 0 ? 'down' : 'up');
        if (o.delay) {
          p.pending = items[j].value; btn.classList.add('rolling'); render();
          clearTimeout(p.timer); p.timer = setTimeout(() => p.commit(p.pending), o.delay);
        } else p.commit(items[j].value);
      }, { passive: false });
    }
    render();
    return p;
  }

  // the styles in shell.css must be there (a page could briefly get an older shell.css from a cache)
  function ready() { return getComputedStyle(document.documentElement).getPropertyValue('--pk-ready').trim() === '1'; }

  /* a <select> → picker */
  function enhance(sel, opts = {}) {
    if (!sel || sel.dataset.pk) return null;
    sel.dataset.pk = '1';
    let prefix = opts.prefix, words = null;
    const lab = sel.parentElement && sel.parentElement.tagName === 'LABEL' ? sel.parentElement : null;
    if (prefix == null && lab) {
      // the label's words just before this menu ("Difficulty [any] to [any]": "Difficulty", then "to") move into the
      // picker. They stay in the label, hidden, so a page that renames the label (Standard / Version) still can.
      const texts = [];
      for (let n = sel.previousSibling; n && !(n.nodeType === 1 && (n.tagName === 'SELECT' || n.classList.contains('pk'))); n = n.previousSibling)
        if (n.nodeType === 3 && n.textContent.trim()) texts.unshift(n);
      if (texts.length) {
        words = document.createElement('span');
        words.className = 'pk-words';
        texts[0].before(words);
        texts.forEach(n => words.appendChild(n));
      }
      prefix = () => words ? words.textContent.trim() : '';
    }
    if (lab) lab.classList.add('pkwrap');
    const items = () => {
      const out = [];
      for (const op of sel.options) {
        if (op.hidden) continue;
        const g = op.parentElement.tagName === 'OPTGROUP' ? op.parentElement.label : '';
        out.push({ value: op.value, label: op.label || op.textContent, disabled: op.disabled, group: g, title: op.title });
      }
      return out;
    };
    const p = make({
      ...opts, prefix: prefix || '', label: opts.label || sel.getAttribute('aria-label') || (typeof prefix === 'function' ? prefix() : prefix) || sel.title || '',
      title: opts.title || sel.title || (lab && lab.title) || '',
      items, get: () => sel.value,
      set: v => { sel.value = v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    sel.classList.add('pk-native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    sel.after(p.btn);
    const sync = () => { p.btn.disabled = sel.disabled; p.btn.hidden = sel.hidden; p.render(); };
    // the page may change the choice or the list in code, without a 'change' event
    const proto = HTMLSelectElement.prototype;
    for (const k of ['value', 'selectedIndex']) {
      const d = Object.getOwnPropertyDescriptor(proto, k);
      Object.defineProperty(sel, k, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); queueMicrotask(sync); } });
    }
    sel.addEventListener('change', sync);
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, attributes: true, characterData: true });
    if (words) new MutationObserver(sync).observe(words, { childList: true, subtree: true, characterData: true });
    sync();
    return p;
  }

  /* a row of buttons with aria-pressed → picker */
  function fromSegment(seg, opts = {}) {
    if (!seg || seg.dataset.pk) return null;
    seg.dataset.pk = '1';
    const btns = () => [...seg.querySelectorAll('button')];
    const p = make({
      ...opts, label: opts.label || seg.getAttribute('aria-label') || '',
      items: () => btns().filter(b => !b.hidden).map((b, i) => ({ value: b.dataset.lang || b.dataset.j || String(i), label: b.textContent.trim(), disabled: b.disabled, title: b.title })),
      get: () => { const b = btns().find(x => x.getAttribute('aria-pressed') === 'true'); return b ? (b.dataset.lang || b.dataset.j || String(btns().indexOf(b))) : ''; },
      set: v => { const b = btns().find((x, i) => (x.dataset.lang || x.dataset.j || String(i)) === v); if (b) b.click(); }
    });
    seg.classList.add('pk-native');
    seg.after(p.btn);
    const sync = () => { p.btn.hidden = seg.hidden; p.render(); };
    new MutationObserver(sync).observe(seg, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden', 'disabled'], childList: true });
    sync();
    return p;
  }

  /* a menu of actions, for buttons that belong together (File: New, Open…, Download) */
  function actions(label, buttons, opts = {}) {
    const list = buttons.filter(Boolean);
    if (!list.length) return null;
    const p = make({
      ...opts, label, action: true, wheel: false,
      items: () => list.filter(b => !b.hidden).map(b => ({ label: b.dataset.menu || b.textContent.trim(), hint: b.dataset.key || ((/\((Ctrl[^)]*)\)/.exec(b.title) || [])[1] || '').replace(/ /g, ''), title: b.title, disabled: b.disabled, run: () => b.click() }))
    });
    list[0].before(p.btn);
    list.forEach(b => b.classList.add('pk-native'));
    return p;
  }

  // the toolbars' and headers' menus and button rows become pickers (dialogs keep the plain menus)
  function auto() {
    if (!ready()) return;
    const noWheel = new Set(['ex', 'proj', 'newFrom']);
    const delays = { std: 300, opt: 300, sort: 200, rmin: 300, rmax: 300, inSrc: 300 };
    for (const sel of document.querySelectorAll('header select, .bar select, select[data-pk-auto]')) {
      enhance(sel, { wheel: !noWheel.has(sel.id), delay: delays[sel.id] || 0, empty: sel.id === 'ex' ? 'Examples' : undefined });
    }
    for (const seg of document.querySelectorAll('.bar .seg[role="group"], .seg[data-pk-auto]')) fromSegment(seg, { delay: 350 });
    // New, Open… and Save/Download share one File menu
    const file = ['newBtn', 'openBtn', 'saveBtn'].map(id => document.getElementById(id));
    if (file.every(Boolean) && file[0].closest('.bar')) actions('File', file, { title: 'New, open or save' });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();

  window.PGPicker = {
    make, enhance, fromSegment, actions, tick, close: closeMenu, ready,
    get sound() { return soundOn(); },
    set sound(on) { try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch (_) {} }
  };
})();
