// Small helpers every page shares (loaded right after theme.js): window.PGUtil.
//   esc(s)          text -> HTML-safe text, for both element content and quoted attributes (& < > " ')
//   $(id)           document.getElementById
//   store(prefix)   localStorage with a key prefix; never throws (private windows and full storage just fail quietly)
//                   { get(k) -> string|null, set(k, v) -> true if saved, del(k) }
(function () {
  'use strict';
  const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ENT[c]);
  const $ = id => document.getElementById(id);
  // storage can be unavailable (privacy settings) or full: that only means settings are not remembered
  const store = (prefix = 'ccp.') => ({
    get(k) { try { return localStorage.getItem(prefix + k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(prefix + k, v); return true; } catch (_) { return false; } },
    del(k) { try { localStorage.removeItem(prefix + k); } catch (_) { /* nothing to remove */ } }
  });
  // saved work (JSON in storage) that cannot be read is not thrown away: the text is kept under <key>.broken and a
  // warning says so, then the page starts with `fallback`. `ok(value)` can reject data of the wrong shape.
  function loadJSON(st, key, fallback, ok = () => true) {
    const raw = st.get(key);
    if (raw == null) return fallback;
    try { const v = JSON.parse(raw); if (v != null && ok(v)) return v; throw new Error('unexpected shape'); }
    catch (err) {
      if (st.get(key + '.broken') == null) st.set(key + '.broken', raw);
      console.warn(`Saved data "${key}" could not be read (${err.message}); a copy was kept as "${key}.broken".`);
      return fallback;
    }
  }
  window.PGUtil = { esc, $, store, loadJSON };

  // the website keeps the compilers after the first download and works offline (sw.js); the desktop app does not
  // need it (app:// pages, everything bundled)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol))
    addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline support is not available:', err.message));
      // files this page loaded before the service worker was running: it keeps copies of them too
      navigator.serviceWorker.ready.then(reg => reg.active && reg.active.postMessage({ keep: [location.href, ...performance.getEntriesByType('resource').map(e => e.name)] }));
    });
})();
