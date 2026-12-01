// Git and GitHub for the Playground desktop app (main process).
// Uses isomorphic-git (pure JavaScript), so the computer does not need git installed. Network traffic goes
// from here (Node), never from the page: the page stays offline and talks to this file through 'git' messages.
// The GitHub token is kept encrypted with the operating system's key store (Electron safeStorage).
const git = require('isomorphic-git');
const http = require('isomorphic-git/http/node');
const fs = require('node:fs');
const path = require('node:path');

// "Sign in with GitHub" (device flow) needs the Client ID of a GitHub OAuth App with Device Flow enabled.
// A Client ID is public (it is not a secret). Without one, the app offers sign-in with a personal access token.
const GITHUB_CLIENT_ID = process.env.PLAYGROUND_GITHUB_CLIENT_ID || '';
const SCOPES = 'repo read:user user:email';
const API = 'https://api.github.com';
const UA = 'Playground-desktop';
const MAX_TEXT = 2 * 1024 * 1024;
const SKIP_DIRS = new Set(['.git', 'node_modules', '__pycache__', '.venv', 'venv', 'build', 'dist', '.idea', '.vscode']);

module.exports = function setupGit({ ipcMain, app, dialog, shell, safeStorage, getWin, readConfig, writeConfig, examOn, onRepoChange }) {
  const userData = () => app.getPath('userData');
  const TOKEN_FILE = () => path.join(userData(), 'github-token.bin');
  let dir = null, cache = {}, user = null, token = null, deviceAbort = null, timer = null, busy = false;

  /* ---------- settings ---------- */
  const DEFAULTS = { autoPull: true, pullEvery: 5, autoPush: true, commitOnSave: false, reopenLast: true, name: '', email: '', recent: [] };
  const settings = () => ({ ...DEFAULTS, ...(readConfig().git || {}) });
  function saveSettings(patch) { const c = readConfig(); c.git = { ...settings(), ...patch }; writeConfig(c); return c.git; }

  /* ---------- token ---------- */
  function loadToken() {
    if (token !== null) return token;
    try {
      const buf = fs.readFileSync(TOKEN_FILE());
      token = safeStorage.isEncryptionAvailable() && buf[0] !== 0x7b ? safeStorage.decryptString(buf) : JSON.parse(buf.toString('utf8')).t;
    } catch (_) { token = ''; }
    return token;
  }
  function storeToken(t) {
    token = t || '';
    fs.mkdirSync(userData(), { recursive: true });
    if (!t) { try { fs.unlinkSync(TOKEN_FILE()); } catch (_) {} return; }
    // without an OS key store (some Linux desktops) the token is kept readable by this user only
    const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t) : Buffer.from(JSON.stringify({ t }));
    fs.writeFileSync(TOKEN_FILE(), data, { mode: 0o600 });
  }
  async function api(p, opts = {}) {
    const t = loadToken();
    const r = await fetch(API + p, { ...opts, headers: { 'User-Agent': UA, Accept: 'application/vnd.github+json', ...(t ? { Authorization: 'Bearer ' + t } : {}), ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } });
    const body = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) { const e = new Error((body && body.message) || ('GitHub answered ' + r.status)); e.status = r.status; throw e; }
    return body;
  }
  async function loadUser() {
    if (!loadToken()) { user = null; return null; }
    const u = await api('/user');
    let email = u.email || '';
    try { const list = await api('/user/emails'); const p = (list || []).find(e => e.primary && e.verified); if (p) email = p.email; } catch (_) {}
    if (!email) email = `${u.id}+${u.login}@users.noreply.github.com`;
    user = { login: u.login, name: u.name || u.login, email, avatar: u.avatar_url, url: u.html_url };
    return user;
  }
  // git sends the token only to github.com, never to other servers
  const onAuth = url => {
    const t = loadToken();
    try { if (t && /(^|\.)github\.com$/i.test(new URL(url).hostname)) return { username: 'x-access-token', password: t }; } catch (_) {}
    return { cancel: true };
  };
  const onAuthFailure = () => ({ cancel: true });
  const progress = phase => e => { const w = getWin(); if (w) w.webContents.send('git-event', { type: 'progress', phase: e.phase || phase, loaded: e.loaded, total: e.total }); };
  const notify = ev => { const w = getWin(); if (w) w.webContents.send('git-event', ev); };

  /* ---------- the open repository ---------- */
  function need() { if (!dir) throw new Error('Open a repository folder first.'); return dir; }
  function inRepo(rel) {
    const full = path.resolve(need(), rel);
    if (full !== dir && !full.startsWith(dir + path.sep)) throw new Error('That file is outside the repository.');
    return full;
  }
  const relOf = full => path.relative(dir, full).split(path.sep).join('/');
  // names that work on Windows, macOS and Linux; never inside .git
  const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
  function safeTarget(base, name) {
    name = String(name || '').trim();
    if (!name || name === '.' || name === '..' || name.length > 255 || /[\\/:*?"<>|\x00-\x1f]/.test(name) || /[. ]$/.test(name) || RESERVED.test(name))
      throw new Error('That name cannot be used. Avoid \\ / : * ? " < > | and a dot or space at the end.');
    const full = path.join(base, name);
    inRepo(relOf(full));
    if (relOf(full).split('/')[0] === '.git') throw new Error('The .git folder is managed by Git.');
    return full;
  }
  function existing(rel) {
    const full = inRepo(rel);
    if (full === dir) throw new Error('This is the repository folder itself.');
    if (relOf(full).split('/')[0] === '.git') throw new Error('The .git folder is managed by Git.');
    if (!fs.existsSync(full)) throw new Error('It no longer exists. Refresh the list.');
    return full;
  }
  function moveOnDisk(from, to) {
    try { fs.renameSync(from, to); }
    catch (e) { if (e.code !== 'EXDEV') throw e; fs.cpSync(from, to, { recursive: true }); fs.rmSync(from, { recursive: true, force: true }); }
  }
  const G = extra => ({ fs, dir: need(), cache, ...extra });
  async function author() {
    const s = settings();
    let name = s.name, email = s.email;
    if (!name || !email) {
      try { name = name || await git.getConfig(G({ path: 'user.name' })); email = email || await git.getConfig(G({ path: 'user.email' })); } catch (_) {}
    }
    if ((!name || !email) && loadToken()) { const u = user || await loadUser().catch(() => null); if (u) { name = name || u.name; email = email || u.email; } }
    if (!name || !email) throw new Error('Set your name and email in Git settings, or sign in to GitHub, before committing.');
    return { name, email };
  }
  async function setDir(d) {
    const root = await git.findRoot({ fs, filepath: d }).catch(() => null);
    dir = root || d; cache = {};
    const s = settings();
    saveSettings({ recent: [dir, ...s.recent.filter(x => x !== dir && fs.existsSync(x))].slice(0, 8) });
    if (onRepoChange) onRepoChange(dir);
    schedule();
    return { dir, isRepo: !!root };
  }
  const branch = async () => (await git.currentBranch(G({ fullname: false }))) || null;
  const mergeHeadFile = () => path.join(need(), '.git', 'MERGE_HEAD');
  const mergeHead = () => { try { return fs.readFileSync(mergeHeadFile(), 'utf8').trim(); } catch (_) { return null; } };
  async function remoteOf(b) {
    const r = await git.getConfig(G({ path: `branch.${b}.remote` })).catch(() => null);
    if (r) return r;
    const remotes = await git.listRemotes(G());
    return remotes.some(x => x.remote === 'origin') ? 'origin' : (remotes[0] || {}).remote || null;
  }
  async function aheadBehind(b) {
    const remote = await remoteOf(b);
    if (!remote) return { remote: null, ahead: 0, behind: 0, tracking: false };
    const local = await git.resolveRef(G({ ref: b })).catch(() => null);
    const theirs = await git.resolveRef(G({ ref: `refs/remotes/${remote}/${b}` })).catch(() => null);
    if (!theirs) return { remote, ahead: local ? (await git.log(G({ ref: b, depth: 500 }))).length : 0, behind: 0, tracking: false };
    if (!local || local === theirs) return { remote, ahead: 0, behind: 0, tracking: true };
    const a = new Set((await git.log(G({ ref: b, depth: 1000 }))).map(c => c.oid));
    const t = (await git.log(G({ ref: theirs, depth: 1000 }))).map(c => c.oid);
    const ts = new Set(t);
    return { remote, ahead: [...a].filter(o => !ts.has(o)).length, behind: t.filter(o => !a.has(o)).length, tracking: true };
  }
  async function status() {
    const d = need();
    // a plain folder (not a repository yet): the Files tab still works, and the panel offers "Make it a repository"
    if (!fs.existsSync(path.join(d, '.git'))) return { dir: d, name: path.basename(d), notRepo: true, branch: null, detached: false, empty: true, remote: null, ahead: 0, behind: 0, tracking: false, files: [], merging: false, conflicts: [] };
    const rows = await git.statusMatrix({ fs, dir: d, cache });
    const files = [];
    for (const [p, h, w, s] of rows) {
      if (h === 1 && w === 1 && s === 1) continue;
      const staged = h === 0 ? s !== 0 : s !== 1;
      const unstaged = w !== s || s === 3;
      const kind = h === 0 ? (s === 0 ? 'untracked' : 'added') : w === 0 ? 'deleted' : 'modified';
      files.push({ path: p, staged, unstaged, kind, head: h, workdir: w, stage: s });
    }
    const b = await branch();
    const ab = b ? await aheadBehind(b) : { remote: null, ahead: 0, behind: 0 };
    const mh = mergeHead();
    let conflicts = [];
    if (mh) for (const f of files) { try { if (/^<{7} /m.test(fs.readFileSync(path.join(d, f.path), 'utf8'))) conflicts.push(f.path); } catch (_) {} }
    let headOid = null; try { headOid = await git.resolveRef(G({ ref: 'HEAD' })); } catch (_) {}
    return { dir: d, name: path.basename(d), branch: b, detached: !b && !!headOid, empty: !headOid, ...ab, files, merging: !!mh, conflicts };
  }
  async function readAt(ref, p) {
    try { const { blob } = await git.readBlob(G({ oid: await git.resolveRef(G({ ref })), filepath: p })); return Buffer.from(blob); }
    catch (_) { try { const { blob } = await git.readBlob(G({ oid: ref, filepath: p })); return Buffer.from(blob); } catch (__) { return null; } }
  }
  const asText = buf => buf == null ? '' : buf.length > MAX_TEXT || buf.subarray(0, 8000).includes(0) ? null : buf.toString('utf8');
  async function commitFiles(oid) {
    const c = await git.readCommit(G({ oid }));
    const parent = c.commit.parent[0];
    const out = [];
    await git.walk(G({
      trees: parent ? [git.TREE({ ref: parent }), git.TREE({ ref: oid })] : [git.TREE({ ref: oid })],
      map: async (fp, entries) => {
        if (fp === '.') return;
        const [a, b] = parent ? entries : [null, entries[0]];
        const ta = a && await a.type(), tb = b && await b.type();
        if (ta === 'tree' || tb === 'tree') return true;
        const oa = a && await a.oid(), ob = b && await b.oid();
        if (oa === ob) return;
        out.push({ path: fp, kind: !a ? 'added' : !b ? 'deleted' : 'modified' });
      }
    }));
    return { parent: parent || null, files: out };
  }
  async function doMerge(theirs, label) {
    const ours = await branch();
    if (!ours) throw new Error('Switch to a branch before merging.');
    try {
      const r = await git.merge(G({ ours, theirs, author: await author(), abortOnConflict: false, message: `Merge ${label || theirs} into ${ours}` }));
      if (!r.alreadyMerged) await git.checkout(G({ ref: ours }));
      return { merged: true, fastForward: !!r.fastForward, already: !!r.alreadyMerged };
    } catch (e) {
      if (e && e.code === 'MergeConflictError') {
        // record the merge like git does, so that the next commit gets both parents
        fs.writeFileSync(mergeHeadFile(), (await git.resolveRef(G({ ref: theirs }))) + '\n');
        return { merged: false, conflicts: (e.data && e.data.filepaths) || [] };
      }
      throw e;
    }
  }
  async function fetchRemote(remote) {
    const b = await branch();
    return git.fetch(G({ http, onAuth, onAuthFailure, remote: remote || (b && await remoteOf(b)) || 'origin', tags: true, prune: true, onProgress: progress('Fetching') }));
  }
  async function pull({ auto } = {}) {
    const b = await branch();
    if (!b) throw new Error('Switch to a branch before pulling.');
    const remote = await remoteOf(b);
    if (!remote) throw new Error('This repository has no remote. Publish it to GitHub first.');
    await fetchRemote(remote);
    const ab = await aheadBehind(b);
    if (!ab.behind) return { pulled: 0, ...ab };
    const st = await status();
    if (st.files.some(f => f.kind !== 'untracked')) {
      if (auto) return { pulled: 0, blocked: true, ...ab };
      throw new Error('You have changes that are not committed. Commit them or stash them, then pull.');
    }
    const before = await git.resolveRef(G({ ref: b }));
    const r = await doMerge(`refs/remotes/${remote}/${b}`, `${remote}/${b}`);
    const changed = before ? (await changedBetween(before, await git.resolveRef(G({ ref: b })))) : [];
    return { pulled: ab.behind, ...r, changed: changed.map(p => path.join(dir, p)) };
  }
  async function changedBetween(a, b) {
    if (a === b) return [];
    const out = [];
    await git.walk(G({ trees: [git.TREE({ ref: a }), git.TREE({ ref: b })], map: async (fp, [x, y]) => {
      if (fp === '.') return;
      if ((x && await x.type() === 'tree') || (y && await y.type() === 'tree')) return true;
      if ((x && await x.oid()) !== (y && await y.oid())) out.push(fp);
    } }));
    return out;
  }
  async function push({ force, ref } = {}) {
    const b = await branch();
    if (!b && !ref) throw new Error('Switch to a branch before pushing.');
    const remote = await remoteOf(b || 'main');
    if (!remote) throw new Error('This repository has no remote. Publish it to GitHub first.');
    const r = await git.push(G({ http, onAuth, onAuthFailure, remote, ref: ref || b, force: !!force, onProgress: progress('Pushing') }));
    if (r && r.ok === false) throw new Error(r.error || 'The push was rejected.');
    if (!ref) {
      await git.setConfig(G({ path: `branch.${b}.remote`, value: remote }));
      await git.setConfig(G({ path: `branch.${b}.merge`, value: `refs/heads/${b}` }));
    }
    return { pushed: true };
  }
  function explain(e) {
    const m = String((e && e.message) || e);
    if (e && e.code === 'PushRejectedError') return 'GitHub has commits that you do not have yet. Pull first, then push again.';
    if (e && (e.code === 'HttpError' && /401|403/.test(m) || e.code === 'UserCanceledError')) return 'GitHub did not accept the sign-in. Sign in to GitHub (Git panel) with an account that can write to this repository.';
    if (e && e.code === 'CheckoutConflictError') return 'Your uncommitted changes would be overwritten: ' + ((e.data && e.data.filepaths) || []).join(', ') + '. Commit or stash them first.';
    if (e && e.code === 'NotFoundError') return m.replace(/^Could not find /, 'Not found: ');
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|fetch failed/i.test(m)) return 'No connection to GitHub. Check the internet connection and try again.';
    return m;
  }

  /* ---------- automatic pull (and the start-up pull) ---------- */
  function schedule() {
    clearInterval(timer); timer = null;
    const s = settings();
    if (!dir || !s.autoPull) return;
    const tick = async () => {
      if (busy || examOn()) return;   // public repositories and other servers need no sign-in
      busy = true;
      try {
        const r = await pull({ auto: true });
        if (r.pulled && r.merged) notify({ type: 'pulled', auto: true, n: r.pulled, changed: r.changed || [] });
        else if (r.blocked) notify({ type: 'behind', n: r.behind });
        else if (r.conflicts) notify({ type: 'conflict', files: r.conflicts });
        notify({ type: 'refresh' });
      } catch (_) { /* offline or no remote: try again next time */ }
      finally { busy = false; }
    };
    setTimeout(tick, 1500);
    timer = setInterval(tick, Math.max(1, +s.pullEvery || 5) * 60000);
  }

  /* ---------- device flow sign-in ---------- */
  async function deviceStart() {
    if (!GITHUB_CLIENT_ID) throw new Error('This build has no GitHub app configured. Use a personal access token instead.');
    const r = await fetch('https://github.com/login/device/code', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': UA }, body: JSON.stringify({ client_id: GITHUB_CLIENT_ID, scope: SCOPES }) });
    const d = await r.json();
    if (!d.device_code) throw new Error(d.error_description || 'GitHub did not start the sign-in.');
    shell.openExternal(d.verification_uri);
    return d;
  }
  async function devicePoll(d) {
    const ctl = { stop: false }; deviceAbort = ctl;
    let wait = (d.interval || 5) * 1000;
    const end = Date.now() + (d.expires_in || 900) * 1000;
    while (!ctl.stop && Date.now() < end) {
      await new Promise(res => setTimeout(res, wait));
      if (ctl.stop) break;
      const r = await fetch('https://github.com/login/oauth/access_token', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': UA }, body: JSON.stringify({ client_id: GITHUB_CLIENT_ID, device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }) });
      const t = await r.json();
      if (t.access_token) { storeToken(t.access_token); return loadUser(); }
      if (t.error === 'slow_down') wait += 5000;
      else if (t.error !== 'authorization_pending') throw new Error(t.error_description || t.error || 'Sign-in failed.');
    }
    throw new Error('The sign-in was cancelled or timed out.');
  }

  /* ---------- the files of the repository (for opening them in the editor) ---------- */
  function listFiles(root, limit = 4000) {
    const out = [];
    (function walk(d, rel) {
      let ents = [];
      try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
      ents.sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
      for (const e of ents) {
        if (out.length >= limit) return;
        if (e.isDirectory()) {
          if (e.name === '.git') continue;
          // build output and package folders are listed but not opened (they can hold thousands of files)
          if (SKIP_DIRS.has(e.name)) { out.push({ path: rel + e.name, dir: true, skipped: true }); continue; }
          out.push({ path: rel + e.name, dir: true }); walk(path.join(d, e.name), rel + e.name + '/');
        }
        else if (e.isFile()) out.push({ path: rel + e.name, dir: false });
      }
    })(root, '');
    return out;
  }

  /* ---------- operations the page may ask for ---------- */
  const OPS = {
    state: async () => {
      const t = loadToken();
      if (t && !user) await loadUser().catch(() => { user = null; });
      return { signedIn: !!t, user, deviceFlow: !!GITHUB_CLIENT_ID, settings: settings(), dir, encrypted: safeStorage.isEncryptionAvailable() };
    },
    'login-token': async ({ token: t }) => {
      t = String(t || '').trim();
      if (!/^[\w-]{20,255}$/.test(t)) throw new Error('That does not look like a GitHub token.');
      const old = token; token = t;
      try { const u = await loadUser(); storeToken(t); schedule(); return u; } catch (e) { token = old; throw e; }
    },
    'login-device-start': async () => { const d = await deviceStart(); return { user_code: d.user_code, uri: d.verification_uri, _d: d }; },
    'login-device-wait': async ({ d }) => { const u = await devicePoll(d); schedule(); return u; },
    'login-device-cancel': async () => { if (deviceAbort) deviceAbort.stop = true; return true; },
    'token-page': async () => { shell.openExternal('https://github.com/settings/tokens/new?scopes=repo,read:user,user:email&description=Playground'); return true; },
    logout: async () => { storeToken(''); user = null; schedule(); return true; },
    settings: async patch => {
      const ok = {};
      for (const k of ['autoPull', 'autoPush', 'commitOnSave', 'reopenLast']) if (k in patch) ok[k] = !!patch[k];
      if ('pullEvery' in patch) ok.pullEvery = Math.min(120, Math.max(1, +patch.pullEvery || 5));
      for (const k of ['name', 'email']) if (k in patch) ok[k] = String(patch[k] || '').slice(0, 200);
      const s = saveSettings(ok); schedule(); return s;
    },
    repos: async () => (await api('/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member'))
      .map(r => ({ name: r.name, full: r.full_name, private: r.private, url: r.clone_url, description: r.description || '', updated: r.updated_at })),
    'open-folder': async () => {
      const r = await dialog.showOpenDialog(getWin(), { title: 'Open a repository folder', properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths.length) return null;
      return setDir(r.filePaths[0]);
    },
    'open-dir': async ({ dir: d }) => { if (!d || !fs.existsSync(d)) throw new Error('That folder no longer exists.'); return setDir(d); },
    close: async () => { dir = null; schedule(); if (onRepoChange) onRepoChange(null); return true; },
    // a file opened in the editor: if it belongs to a repository, the Git panel follows that repository
    detect: async ({ file }) => {
      if (!file) return null;
      const root = await git.findRoot({ fs, filepath: path.dirname(path.resolve(file)) }).catch(() => null);
      if (!root) return null;
      if (root !== dir) await setDir(root);
      return { dir: root };
    },
    init: async () => {
      need();
      await git.init(G({ defaultBranch: 'main' }));
      const gi = path.join(dir, '.gitignore');
      if (!fs.existsSync(gi)) fs.writeFileSync(gi, '# build output\n*.exe\n*.out\n*.o\n*.obj\n*.class\n__pycache__/\n.DS_Store\nThumbs.db\n');
      return setDir(dir);
    },
    clone: async ({ url }) => {
      url = String(url || '').trim();
      // https (or http, for a server on the local network; the GitHub token is only ever sent to github.com)
      if (!/^https?:\/\/[\w.-]+(:\d+)?\/[\w.\/-]+$/.test(url)) throw new Error('Give an https address, for example https://github.com/user/project.git');
      const name = url.replace(/\.git$/, '').split('/').pop();
      const r = await dialog.showOpenDialog(getWin(), { title: `Where should "${name}" be cloned to?`, properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths.length) return null;
      const target = path.join(r.filePaths[0], name);
      if (fs.existsSync(target) && fs.readdirSync(target).length) throw new Error(`The folder ${target} already exists and is not empty.`);
      await git.clone({ fs, http, dir: target, url, onAuth, onAuthFailure, onProgress: progress('Cloning') });
      return setDir(target);
    },
    'create-github': async ({ name, private: priv, description }) => {
      need();
      if (!/^[\w.-]{1,100}$/.test(name || '')) throw new Error('A repository name can use letters, digits, - _ and . only.');
      const r = await api('/user/repos', { method: 'POST', body: JSON.stringify({ name, private: !!priv, description: description || '' }) });
      const remotes = await git.listRemotes(G());
      if (remotes.some(x => x.remote === 'origin')) await git.deleteRemote(G({ remote: 'origin' }));
      await git.addRemote(G({ remote: 'origin', url: r.clone_url }));
      let pushed = false;
      try { await git.resolveRef(G({ ref: 'HEAD' })); await push(); pushed = true; } catch (_) {}
      return { url: r.html_url, pushed };
    },
    status: async () => status(),
    stage: async ({ paths }) => {
      const st = await status();
      for (const p of paths) {
        const f = st.files.find(x => x.path === p);
        if (f && f.workdir === 0) await git.remove(G({ filepath: p })); else await git.add(G({ filepath: p }));
      }
      return true;
    },
    unstage: async ({ paths }) => { for (const p of paths) await git.resetIndex(G({ filepath: p })); return true; },
    discard: async ({ paths }) => {
      const st = await status(), b = await branch();
      for (const p of paths) {
        const f = st.files.find(x => x.path === p);
        if (!f) continue;
        if (f.head === 0) { fs.rmSync(inRepo(p), { force: true }); if (f.stage) await git.remove(G({ filepath: p })); }
        else await git.checkout(G({ ref: b || 'HEAD', filepaths: [p], force: true }));
      }
      return true;
    },
    diff: async ({ path: p, staged }) => {
      const head = await readAt('HEAD', p);
      let now;
      if (staged) {
        // the staged text: find the file's entry in the index and read its blob
        now = null;
        await git.walk(G({ trees: [git.STAGE()], map: async (fp, [e]) => {
          if (fp === p && e && await e.type() === 'blob') now = Buffer.from((await git.readBlob(G({ oid: await e.oid() }))).blob);
          return fp === '.' || p.startsWith(fp + '/') || fp === p ? true : null;
        } }));
      } else {
        try { now = fs.readFileSync(inRepo(p)); } catch (_) { now = null; }
      }
      const a = asText(head), b = asText(now);
      if (a === null || b === null) return { binary: true };
      return { old: a, new: b, oldMissing: head == null, newMissing: now == null };
    },
    commit: async ({ message, amend, all, paths }) => {
      message = String(message || '').trim();
      if (!message) throw new Error('Write a commit message first.');
      if (all || paths) {
        const st = await status();
        for (const f of st.files) if ((all || paths.includes(f.path)) && (f.unstaged || f.kind === 'untracked')) {
          if (f.workdir === 0) await git.remove(G({ filepath: f.path })); else await git.add(G({ filepath: f.path }));
        }
      }
      const mh = mergeHead();
      const opts = { message, author: await author() };
      if (mh) {
        const st = await status();
        if (st.conflicts.length) throw new Error('Resolve the conflicts first (remove the <<<<<<< ======= >>>>>>> markers) in: ' + st.conflicts.join(', '));
        opts.parent = [await git.resolveRef(G({ ref: 'HEAD' })), mh];
      }
      if (amend && !mh) opts.amend = true;
      const oid = await git.commit(G(opts));
      if (mh) fs.rmSync(mergeHeadFile(), { force: true });
      return { oid };
    },
    'quick-commit': async ({ file, message }) => {
      const p = relOf(path.resolve(file));
      if (p.startsWith('..')) return { skipped: true };
      const st = await status();
      if (!st.branch || st.merging) return { skipped: true };
      const f = st.files.find(x => x.path === p);
      if (!f) return { skipped: true };
      await git.add(G({ filepath: p }));
      const oid = await git.commit(G({ message: message || `Update ${p}`, author: await author() }));
      let pushed = false, error = null;
      if (settings().autoPush && (await remoteOf(st.branch))) { try { await push(); pushed = true; } catch (e) { error = explain(e); } }
      return { oid, pushed, error };
    },
    log: async ({ ref, depth }) => {
      let commits = [];
      try { commits = await git.log(G({ ref: ref || 'HEAD', depth: Math.min(+depth || 150, 1000) })); } catch (_) { return { commits: [], refs: {} }; }
      const refs = {};
      const add = (oid, name) => { if (oid) (refs[oid] = refs[oid] || []).push(name); };
      for (const b of await git.listBranches(G())) add(await git.resolveRef(G({ ref: b })).catch(() => null), b);
      for (const r of await git.listRemotes(G())) for (const b of await git.listBranches(G({ remote: r.remote }))) if (b !== 'HEAD') add(await git.resolveRef(G({ ref: `refs/remotes/${r.remote}/${b}` })).catch(() => null), `${r.remote}/${b}`);
      for (const t of await git.listTags(G())) { try { const o = await git.resolveRef(G({ ref: `refs/tags/${t}` })); let c = o; try { c = (await git.readTag(G({ oid: o }))).tag.object; } catch (_) {} add(c, 'tag: ' + t); } catch (_) {} }
      return { commits: commits.map(c => ({ oid: c.oid, message: c.commit.message, author: c.commit.author.name, email: c.commit.author.email, time: c.commit.author.timestamp * 1000, parents: c.commit.parent })), refs };
    },
    'commit-files': async ({ oid }) => commitFiles(oid),
    'commit-diff': async ({ oid, path: p }) => {
      const { parent } = await commitFiles(oid);
      const a = parent ? asText(await readAt(parent, p)) : '', b = asText(await readAt(oid, p));
      if (a === null || b === null) return { binary: true };
      return { old: a, new: b };
    },
    branches: async () => {
      const current = await branch();
      const local = [];
      for (const b of await git.listBranches(G())) local.push({ name: b, current: b === current, ...(await aheadBehind(b).catch(() => ({}))) });
      const remote = [];
      for (const r of await git.listRemotes(G())) for (const b of await git.listBranches(G({ remote: r.remote }))) if (b !== 'HEAD') remote.push({ name: `${r.remote}/${b}`, remote: r.remote, branch: b });
      const tags = await git.listTags(G());
      const remotes = await git.listRemotes(G());
      let stashes = [];
      try { stashes = (await git.stash(G({ op: 'list' }))) || []; } catch (_) {}
      return { current, local, remote, tags, remotes, stashes };
    },
    'branch-create': async ({ name, from, checkout }) => {
      if (!/^[\w./-]{1,100}$/.test(name || '') || /\.\.|\/$|^\//.test(name)) throw new Error('A branch name can use letters, digits, / - _ and . only.');
      await git.branch(G({ ref: name, object: from || undefined, checkout: !!checkout }));
      return true;
    },
    checkout: async ({ ref }) => {
      const m = /^([\w.-]+)\/(.+)$/.exec(ref);
      const remotes = (await git.listRemotes(G())).map(r => r.remote);
      if (m && remotes.includes(m[1]) && !(await git.listBranches(G())).includes(m[2])) {
        // a remote branch: make a local branch that follows it
        await git.branch(G({ ref: m[2], object: `refs/remotes/${ref}` }));
        await git.setConfig(G({ path: `branch.${m[2]}.remote`, value: m[1] }));
        await git.setConfig(G({ path: `branch.${m[2]}.merge`, value: `refs/heads/${m[2]}` }));
        ref = m[2];
      }
      await git.checkout(G({ ref }));
      return true;
    },
    'branch-delete': async ({ name }) => { if (name === await branch()) throw new Error('You cannot delete the branch you are on.'); await git.deleteBranch(G({ ref: name })); return true; },
    'branch-rename': async ({ from, to }) => { await git.renameBranch(G({ oldref: from, ref: to, checkout: from === await branch() })); return true; },
    'remote-branch-delete': async ({ remote, branch: b }) => { await git.push(G({ http, onAuth, onAuthFailure, remote, ref: b, delete: true })); return true; },
    merge: async ({ theirs }) => doMerge(theirs, theirs),
    'merge-abort': async () => { await git.abortMerge(G()); fs.rmSync(mergeHeadFile(), { force: true }); return true; },
    fetch: async () => { await fetchRemote(); return true; },
    pull: async () => pull(),
    push: async ({ force }) => push({ force }),
    'remote-add': async ({ name, url }) => { await git.addRemote(G({ remote: name, url })); return true; },
    'remote-remove': async ({ name }) => { await git.deleteRemote(G({ remote: name })); return true; },
    'tag-create': async ({ name, message, oid }) => {
      if (!/^[\w.\/-]{1,100}$/.test(name || '')) throw new Error('A tag name can use letters, digits, / - _ and . only.');
      if (message) await git.annotatedTag(G({ ref: name, message, object: oid || undefined, tagger: await author() }));
      else await git.tag(G({ ref: name, object: oid || undefined }));
      return true;
    },
    'tag-delete': async ({ name }) => { await git.deleteTag(G({ ref: name })); return true; },
    'tag-push': async ({ name }) => push({ ref: `refs/tags/${name}` }),
    stash: async ({ op, message, index }) => {
      if (!['push', 'pop', 'apply', 'drop', 'clear'].includes(op)) throw new Error('Unknown stash action.');
      if (op === 'push') {
        // isomorphic-git's stash reads the name from the repository's config, not from an argument
        const a = await author();
        if (!(await git.getConfig(G({ path: 'user.name' })))) await git.setConfig(G({ path: 'user.name', value: a.name }));
        if (!(await git.getConfig(G({ path: 'user.email' })))) await git.setConfig(G({ path: 'user.email', value: a.email }));
      }
      const extra = op === 'push' ? { message: message || undefined } : op === 'clear' ? {} : { refIdx: +index || 0 };
      await git.stash(G({ op, ...extra }));
      return true;
    },
    files: async () => listFiles(need()),
    'fs-create': async ({ parent, name, folder, content }) => {
      const base = parent ? inRepo(parent) : need();
      const full = safeTarget(base, name);
      if (fs.existsSync(full)) throw new Error(`"${name}" already exists here.`);
      if (folder) fs.mkdirSync(full, { recursive: true });
      else { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, typeof content === 'string' ? content : '', { flag: 'wx' }); }
      return { path: relOf(full), full };
    },
    'fs-rename': async ({ path: p, name }) => {
      const from = existing(p);
      const to = safeTarget(path.dirname(from), name);
      if (to === from) return { from, to, path: relOf(to) };
      // a change of case only (Main.java -> main.java) is a real rename on Windows and macOS
      if (fs.existsSync(to) && to.toLowerCase() !== from.toLowerCase()) throw new Error(`"${name}" already exists here.`);
      moveOnDisk(from, to);
      return { from, to, path: relOf(to) };
    },
    'fs-move': async ({ path: p, to: destRel }) => {
      const from = existing(p);
      const destDir = destRel ? inRepo(destRel) : need();
      if (!fs.existsSync(destDir) || !fs.statSync(destDir).isDirectory()) throw new Error('Drop it on a folder.');
      if (destDir === from || destDir.startsWith(from + path.sep)) throw new Error('A folder cannot be moved into itself.');
      const to = path.join(destDir, path.basename(from));
      if (to === from) return { from, to, path: relOf(to) };
      if (fs.existsSync(to)) throw new Error(`"${path.basename(from)}" already exists in that folder.`);
      moveOnDisk(from, to);
      return { from, to, path: relOf(to) };
    },
    'fs-duplicate': async ({ path: p }) => {
      const from = existing(p), dirn = path.dirname(from), ext = fs.statSync(from).isDirectory() ? '' : path.extname(from);
      const stem = path.basename(from, ext);
      let to, i = 1;
      do { to = path.join(dirn, `${stem} copy${i > 1 ? ' ' + i : ''}${ext}`); i++; } while (fs.existsSync(to));
      fs.cpSync(from, to, { recursive: true, errorOnExist: true });
      return { path: relOf(to), full: to };
    },
    'fs-delete': async ({ paths }) => {
      let trashed = true;
      for (const p of paths || []) {
        const full = existing(p);
        // to the Recycle Bin / Trash when the system allows it, so a mistake can be undone
        try { if (process.env.PLAYGROUND_TEST_NO_TRASH) throw new Error('tests delete directly'); await shell.trashItem(full); }
        catch (_) { fs.rmSync(full, { recursive: true, force: true }); trashed = false; }
      }
      return { trashed };
    },
    'fs-reveal': async ({ path: p }) => { shell.showItemInFolder(p ? existing(p) : need()); return true; },
    read: async ({ path: p }) => {
      const full = inRepo(p), st = fs.statSync(full);
      if (st.size > MAX_TEXT) throw new Error('This file is larger than 2 MB.');
      const buf = fs.readFileSync(full);
      return { path: full, text: asText(buf) };
    },
    'open-github': async () => {
      const remotes = await git.listRemotes(G());
      const r = remotes.find(x => x.remote === 'origin') || remotes[0];
      if (!r) throw new Error('This repository has no remote.');
      const url = r.url.replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/');
      if (/^https:\/\//.test(url)) shell.openExternal(url);
      return url;
    },
    reveal: async () => { shell.openPath(need()); return true; },
    identity: async () => { let u = null; try { u = await author(); } catch (_) {} return u; }
  };
  const EXAM_OK = new Set(['state', 'open-folder', 'open-dir', 'close', 'detect', 'files', 'read', 'fs-create', 'fs-rename', 'fs-move', 'fs-duplicate', 'fs-delete', 'fs-reveal']);
  const NETWORK = new Set(['login-token', 'login-device-start', 'login-device-wait', 'repos', 'clone', 'create-github', 'fetch', 'pull', 'push', 'tag-push', 'remote-branch-delete', 'token-page', 'open-github']);

  ipcMain.handle('git', async (_, op, args) => {
    if (!Object.prototype.hasOwnProperty.call(OPS, op)) return { ok: false, error: 'Unknown git action.' };
    // exam mode: working in a local folder is still allowed; git and everything that uses the network is not
    if (examOn() && !EXAM_OK.has(op)) return { ok: false, error: 'Git is switched off in exam mode.' };
    const net = NETWORK.has(op);
    if (net) busy = true;
    try { return { ok: true, data: await OPS[op](args && typeof args === 'object' ? args : {}) }; }
    catch (e) { return { ok: false, error: explain(e), code: e && e.code }; }
    finally { if (net) busy = false; }
  });

  return { get dir() { return dir; }, schedule };
};
