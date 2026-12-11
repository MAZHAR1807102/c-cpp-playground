// Service worker for the website (registered by util.js; the desktop app has its own copies and does not use it).
// - Files on the CDN whose address carries a version (Clang, Pyodide, the Java engine, CodeMirror, the grammars...)
//   never change, so they are kept after the first download and served from the cache: about 100 MB that lab
//   computers would otherwise download again whenever the browser clears its ordinary cache.
// - The site's own pages and scripts are always fetched fresh when there is a connection (so updates arrive at
//   once) and come from the cache when there is none, so the playground keeps working offline.
'use strict';
const CDN = 'pg-cdn-v1';    // versioned CDN files: cache first
const SITE = 'pg-site-v2';  // the site's own files: network first, cache when offline

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CDN && key !== SITE) await caches.delete(key);
  await self.clients.claim();
})()));

// npm files with an exact version (pkg@1.2.3/...) and Pyodide's versioned package folder
const versioned = url => url.hostname === 'cdn.jsdelivr.net' &&
  (/^\/npm\/(@[^/]+\/)?[^/@]+@\d[^/]*\//.test(url.pathname) || /^\/pyodide\/v\d[^/]*\//.test(url.pathname));
const fonts = url => url.hostname === 'fonts.gstatic.com';   // font files never change either
const keepable = res => res && res.status === 200 && (res.type === 'basic' || res.type === 'cors');

async function cacheFirst(req) {
  const cache = await caches.open(CDN);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (keepable(res)) cache.put(req, res.clone()).catch(err => console.warn('Could not keep a copy of', req.url, err));
  return res;
}
async function networkFirst(req) {
  const cache = await caches.open(SITE);
  try {
    // ask the server every time (a quick "not modified" when nothing changed): the browser's own cache keeps
    // GitHub Pages files for 10 minutes, and right after an update a page could get new and old files mixed
    const res = await fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }));
    if (keepable(res)) cache.put(req, res.clone()).catch(() => { /* storage full: still served from the network */ });
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    throw err;
  }
}

// the page reports what it loaded before this worker was running (see util.js)
self.addEventListener('message', event => {
  const urls = event.data && Array.isArray(event.data.keep) ? event.data.keep.slice(0, 300) : [];
  event.waitUntil(Promise.all(urls.map(async u => {
    let url; try { url = new URL(u); } catch (_) { return; }   // not an address: nothing to keep
    const req = new Request(url.href, { mode: url.origin === self.location.origin ? 'same-origin' : 'cors', credentials: 'omit' });
    try {
      if (versioned(url) || fonts(url)) await cacheFirst(req);
      else if (url.origin === self.location.origin && !(await (await caches.open(SITE)).match(req))) await networkFirst(req);
    } catch (_) { /* offline or refused: it is kept the next time it is used */ }
  })));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (versioned(url) || fonts(url)) event.respondWith(cacheFirst(req));
  else if (url.origin === self.location.origin) event.respondWith(networkFirst(req));
  // anything else (the problem lists' judges, PyPI for %pip...) goes to the network as usual
});
