// Playground: the C/C++ playground as a desktop app (Electron main process).
// The web page, Clang (WebAssembly) and every library are bundled in ./web and served from the private
// app:// scheme, so the app never needs the internet. All http(s) requests are blocked.
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell, session, nativeTheme, clipboard, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');

const WEB = path.join(__dirname, 'web');
const NAME = 'Playground';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.tar': 'application/x-tar', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.zip': 'application/zip', '.whl': 'application/zip' };
const PAGES = { editor: 'index.html', algorithms: 'algorithms.html', stl: 'stl.html', notebook: 'notebook.html', practice: 'practice.html', verilog: 'verilog.html' };
// the tabs that can be hidden with the Window menu (the page keeps the list; the menu shows it)
const TABS = [['algorithms', 'Algorithms'], ['stl', 'C++ STL'], ['notebook', 'Notebook'], ['practice', 'Practice'], ['verilog', 'Verilog']];
let tabsHidden = [];

// keep settings (exam mode, saved code) in a folder with a specific name: "Playground" alone could clash with
// another program's folder, and this is also where version 1.0.0 kept them
app.setPath('userData', path.join(app.getPath('appData'), 'C and C++ Playground'));

// Linux AppImage: Chromium's sandbox needs either a setuid helper (an AppImage can't have one) or unprivileged
// user namespaces, which Ubuntu 23.10+ blocks with AppArmor, so the app would close at once. It only loads its
// own bundled files (http/https is blocked below), so start the AppImage without that sandbox.
// The .deb package installs the setuid helper and keeps the sandbox.
if (process.platform === 'linux' && process.env.APPIMAGE) app.commandLine.appendSwitch('no-sandbox');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
// a second copy only brings the first one forward (see 'second-instance'); exit before it sets anything up
if (!app.requestSingleInstanceLock()) app.exit(0);

/* ---------- settings file (exam mode) ---------- */
const CONFIG = () => path.join(app.getPath('userData'), 'settings.json');
// read once and kept in memory: the title (updated as the code is edited) and every link click ask for exam mode
let config = null;
function readConfig() { if (!config) { try { config = JSON.parse(fs.readFileSync(CONFIG(), 'utf8')) || {}; } catch (_) { config = {}; } } return { ...config }; }
function writeConfig(c) { fs.mkdirSync(path.dirname(CONFIG()), { recursive: true }); fs.writeFileSync(CONFIG(), JSON.stringify(c, null, 2)); config = { ...c }; }
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const examOn = () => !!readConfig().exam;

/* ---------- window and document state ---------- */
let win = null, doc = { dirty: false, path: null, name: 'Untitled' }, closing = false;

/* ---------- the start-up card: shown at once, fades out when the main window is ready ---------- */
let splash = null, splashAt = 0;
const SPLASH_MIN = 1600;   // ms the card stays at least, so it is seen rather than flickering
function showSplash() {
  const flat = process.platform === 'linux';   // transparent windows are unreliable there: a plain rectangle instead
  splash = new BrowserWindow({
    width: flat ? 500 : 560, height: flat ? 300 : 360, frame: false, transparent: !flat, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, center: true, show: false, hasShadow: flat, backgroundColor: flat ? '#0d6c88' : '#00000000', title: NAME,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: false, spellcheck: false }
  });
  splash.loadURL(`app://playground/splash.html?v=${encodeURIComponent(app.getVersion())}${flat ? '&flat=1' : ''}`);
  splash.once('ready-to-show', () => { if (splash) { splash.show(); splashAt = Date.now(); } });
  splash.on('closed', () => { splash = null; });
  setTimeout(closeSplash, 20000);   // never left behind
  splashAt = Date.now();
}
function closeSplash() {
  if (!splash || splash.isDestroyed()) return;
  const s = splash;
  s.webContents.executeJavaScript("document.body.classList.add('out')").catch(() => {});
  setTimeout(() => { if (!s.isDestroyed()) s.destroy(); }, 450);
}
function revealMain() {
  const wait = splash ? Math.max(0, SPLASH_MIN - (Date.now() - splashAt)) : 0;
  setTimeout(() => {
    if (!win) return;
    win.show();
    closeSplash();
    setTimeout(() => { if (win && !win.isDestroyed()) win.focus(); }, 470);
  }, wait);
}
function setTitle() {
  if (!win) return;
  win.setTitle(`${doc.dirty ? '• ' : ''}${doc.name} — ${NAME}${examOn() ? ' (exam mode)' : ''}`);
  if (process.platform === 'darwin') { win.setDocumentEdited(doc.dirty); win.setRepresentedFilename(doc.path || ''); }
}
function askDiscard() {
  if (!doc.dirty) return true;
  const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Discard changes', 'Cancel'], defaultId: 1, cancelId: 1, message: `${doc.name} has unsaved changes.`, detail: 'If you continue, the changes are lost.' });
  return r === 0;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 760, minHeight: 560, title: NAME, backgroundColor: nativeTheme.shouldUseDarkColors ? '#0e1318' : '#eef2f5', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, spellcheck: false }
  });
  win.once('ready-to-show', revealMain);
  win.on('page-title-updated', e => e.preventDefault());   // the window title is set by setTitle(), not by the page
  win.loadURL('app://playground/index.html');
  // links never navigate the app window; outside exam mode they open in the normal browser
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (!examOn() && /^https?:/.test(url)) shell.openExternal(url); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (!examOn() && /^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.on('close', e => {
    if (closing || !doc.dirty) return;
    e.preventDefault();
    const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Save', "Don't save", 'Cancel'], defaultId: 0, cancelId: 2, message: `Save the changes to ${doc.name}?`, detail: "If you don't save, your changes are lost." });
    if (r === 0) win.webContents.send('menu', 'saveThenClose');
    else if (r === 1) { closing = true; win.close(); }
  });
  win.on('closed', () => { win = null; });
  setTitle();
}

/* ---------- menu ---------- */
function buildMenu() {
  const send = a => () => {
    if (!win) return;
    // the STL, Algorithms and Practice pages have no files or exam dialog: those actions open the code editor first
    if (/\/(stl|algorithms|practice|verilog)\.html/.test(win.webContents.getURL()) && a !== 'run' && !a.startsWith('tabs:')) {
      if (go('editor')) win.webContents.once('did-finish-load', () => win && win.webContents.send('menu', a));
      return;
    }
    win.webContents.send('menu', a);
  };
  const edZoom = d => {
    if (!win) return;
    const wc = win.webContents;
    wc.executeJavaScript(`window.EditorKit ? (EditorKit.zoom(${d}), true) : false`).then(ok => { if (!ok) wc.setZoomLevel(d === 0 ? 0 : wc.getZoomLevel() + d * 0.5); }).catch(() => {});
  };
  const mac = process.platform === 'darwin', exam = examOn();
  const template = [
    ...(mac ? [{ label: app.name, submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] }] : []),
    { label: 'File', submenu: [
      { label: 'New', accelerator: 'CmdOrCtrl+N', click: send('new') },
      { label: 'New File in Folder…', accelerator: 'CmdOrCtrl+Alt+N', enabled: !!repoName, click: send('folder:newfile') },
      { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: send('open') },
      { label: 'Open Folder…', accelerator: 'CmdOrCtrl+Shift+O', click: send('folder:open') },
      { label: 'Close Folder', enabled: !!repoName, click: send('folder:close') },
      { label: 'Explorer', accelerator: 'CmdOrCtrl+Shift+E', click: send('folder:explorer') },
      { type: 'separator' },
      { label: 'Save', accelerator: 'CmdOrCtrl+S', click: send('save') },
      { label: 'Save As…', accelerator: 'CmdOrCtrl+Shift+S', click: send('saveAs') },
      { type: 'separator' },
      mac ? { role: 'close' } : { role: 'quit', label: 'Exit' }
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Run', submenu: [{ label: 'Run now / run cell', accelerator: 'CmdOrCtrl+Enter', click: send('run') }] },
    { label: 'Guide', submenu: [{ label: 'Guide & help', accelerator: 'F1', click: send('guide') }] },
    { label: 'View', submenu: [{ label: 'Code editor', accelerator: 'CmdOrCtrl+1', click: () => go('editor') }, { label: 'Algorithm animations', accelerator: 'CmdOrCtrl+2', click: () => go('algorithms') }, { label: 'C++ STL guide', accelerator: 'CmdOrCtrl+3', click: () => go('stl') }, { label: 'Notebook (Python, data science)', accelerator: 'CmdOrCtrl+4', click: () => go('notebook') }, { label: 'Practice (Codeforces, CodeChef)', accelerator: 'CmdOrCtrl+5', click: () => go('practice') }, { label: 'Verilog (waveforms, circuits)', accelerator: 'CmdOrCtrl+6', click: () => go('verilog') }, { type: 'separator' },
      // Ctrl + = / - / 0 size the code text (editor-kit.js); pages without an editor zoom as a whole
      { label: 'Bigger code text', accelerator: 'CmdOrCtrl+=', click: () => edZoom(1) }, { label: 'Smaller code text', accelerator: 'CmdOrCtrl+-', click: () => edZoom(-1) },
      { label: 'Default code text size', accelerator: 'CmdOrCtrl+0', click: () => edZoom(0) },
      { label: 'Editor settings…', click: () => win && win.webContents.executeJavaScript('window.EditorKit && EditorKit.openSettings()').catch(() => {}) },
      { type: 'separator' },
      { role: 'zoomIn', label: 'Zoom the whole window in', accelerator: 'CmdOrCtrl+Shift+=' }, { role: 'zoomOut', label: 'Zoom the whole window out', accelerator: 'CmdOrCtrl+Shift+-' }, { role: 'resetZoom', label: 'Actual size', accelerator: 'CmdOrCtrl+Shift+0' }, { type: 'separator' }, { role: 'togglefullscreen' }, ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }])] },
    { label: 'Window', submenu: [
      { label: 'Tabs to show', enabled: false },
      { label: 'Code editor (always shown)', type: 'checkbox', checked: true, enabled: false },
      ...TABS.map(([id, label]) => ({ label, type: 'checkbox', checked: !tabsHidden.includes(id), enabled: !(exam && id !== 'notebook' && id !== 'verilog'),
        click: item => win && win.webContents.send('menu', 'tabs:' + id + ':' + (item.checked ? '1' : '0')) })),
      { type: 'separator' },
      { role: 'minimize' },
      ...(mac ? [{ role: 'zoom' }, { type: 'separator' }, { role: 'front' }] : [{ role: 'togglefullscreen' }])
    ] },
    { label: 'Git', submenu: [
      { label: 'Show the Git panel', accelerator: 'CmdOrCtrl+Shift+G', enabled: !exam, click: send('git:panel') },
      { type: 'separator' },
      { label: 'Commit…', accelerator: 'CmdOrCtrl+Shift+K', enabled: !exam && !!repoName, click: send('git:commit') },
      { label: 'Pull', accelerator: 'CmdOrCtrl+Shift+L', enabled: !exam && !!repoName, click: send('git:pull') },
      { label: 'Push', accelerator: 'CmdOrCtrl+Shift+P', enabled: !exam && !!repoName, click: send('git:push') },
      { label: 'Fetch', enabled: !exam && !!repoName, click: send('git:fetch') },
      { type: 'separator' },
      { label: 'Open a repository folder…', enabled: !exam, click: send('git:open') },
      { label: 'Clone a repository…', enabled: !exam, click: send('git:clone') },
      { label: 'Publish to GitHub…', enabled: !exam && !!repoName, click: send('git:publish') },
      { type: 'separator' },
      { label: 'Sign in to GitHub…', enabled: !exam, click: send('git:signin') },
      { label: 'Git settings…', enabled: !exam, click: send('git:settings') }
    ] },
    { label: 'Exam', submenu: [
      { label: 'Start exam mode…', enabled: !exam, click: send('examOn') },
      { label: 'End exam mode…', enabled: exam, click: send('examOff') }
    ] },
    ...(mac ? [] : [{ label: 'Help', submenu: [{ label: `About ${NAME}`, click: () => dialog.showMessageBox(win, { message: NAME, detail: `Version ${app.getVersion()}\nWrite C, C++, Java and Python and see the output as you type, or use the Python notebook with numpy, pandas, scikit-learn and matplotlib. Works offline: every compiler and library runs inside the app.\n\nMade by Mazharul Islam.` }) }] }])
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- messages from the page ---------- */
const FILTERS = [{ name: 'Source files', extensions: ['c', 'cpp', 'cc', 'cxx', 'h', 'hpp', 'java', 'py'] }, { name: 'All files', extensions: ['*'] }];
// Open and Save dialogs start in the folder that is open in the Explorer, if there is one
const workDir = () => (gitApi && gitApi.dir) || app.getPath('documents');
const NB_FILTERS = [{ name: 'Jupyter notebooks', extensions: ['ipynb'] }, { name: 'All files', extensions: ['*'] }];
// switch between the code editor and the notebook (asks first if there are unsaved changes)
function go(page) {
  if (!win || !PAGES[page] || !askDiscard()) return false;
  doc = { dirty: false, path: null, name: 'Untitled' }; setTitle();
  win.loadURL('app://playground/' + PAGES[page]);
  return true;
}
ipcMain.on('go', (_, page) => go(page));
// the page reports which tabs are hidden, so the Window menu's ticks match
ipcMain.on('tabs-state', (_, list) => { if (Array.isArray(list)) { tabsHidden = list.filter(x => typeof x === 'string'); buildMenu(); } });
// Submit on the Practice page copies the code before opening the judge in the browser
ipcMain.handle('copy', (_, text) => { if (typeof text === 'string' && text.length < 1e6) clipboard.writeText(text); return true; });
ipcMain.on('doc-state', (_, s) => { if (!s || typeof s !== 'object') return; doc = { dirty: !!s.dirty, path: s.path || null, name: String(s.name || 'Untitled') }; setTitle(); });
ipcMain.handle('discard-ok', () => askDiscard());
ipcMain.handle('open-file', async (_, o) => {
  if (!askDiscard()) return null;
  const nb = !!(o && o.kind === 'notebook');
  const r = await dialog.showOpenDialog(win, { defaultPath: workDir(), properties: ['openFile'], filters: nb ? NB_FILTERS : FILTERS });
  if (r.canceled || !r.filePaths.length) return null;
  const p = r.filePaths[0];
  if (fs.statSync(p).size > (nb ? 100 : 2) * 1024 * 1024) { dialog.showErrorBox('File too large', nb ? 'This notebook is larger than 100 MB.' : 'This file is larger than 2 MB, so it is probably not a source file.'); return null; }
  return { path: p, content: fs.readFileSync(p, 'utf8') };
});
ipcMain.handle('save-file', async (_, { path: p, content, suggested, kind }) => {
  if (!p) {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(workDir(), suggested || 'main.cpp'), filters: kind === 'notebook' ? NB_FILTERS : FILTERS });
    if (r.canceled || !r.filePath) return null;
    p = r.filePath;
  }
  try { fs.writeFileSync(p, content, 'utf8'); return p; }
  catch (e) { dialog.showErrorBox('Could not save', String(e.message || e)); return null; }
});
ipcMain.on('close-now', () => { closing = true; if (win) win.close(); });
ipcMain.handle('exam-state', () => examOn());
ipcMain.handle('exam-enable', (_, pw) => {
  if (typeof pw !== 'string' || pw.length < 4) return false;
  const salt = crypto.randomBytes(16).toString('hex');
  writeConfig({ ...readConfig(), exam: { salt, hash: hash(pw, salt) } });
  examChanged(true);
  return true;
});
ipcMain.handle('exam-disable', (_, pw) => {
  const c = readConfig();
  if (!c.exam) return true;
  if (typeof pw !== 'string' || hash(pw, c.exam.salt) !== c.exam.hash) return false;
  delete c.exam; writeConfig(c);
  examChanged(false);
  return true;
});
function examChanged(on) { buildMenu(); setTitle(); if (win) win.webContents.send('exam', on); }

/* ---------- git and GitHub (git.js): the page asks through 'git' messages; network traffic stays in this process ---------- */
let repoName = null;
const gitApi = require('./git.js')({ ipcMain, app, dialog, shell, safeStorage, getWin: () => win, readConfig, writeConfig, examOn,
  onRepoChange: d => { repoName = d ? path.basename(d) : null; buildMenu(); } });

/* ---------- start ---------- */
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle('app', async req => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
    // a folder address (sims/bubble-sort/) means the index.html inside it
    const file = path.normalize(path.join(WEB, !rel || rel.endsWith('/') ? rel + 'index.html' : rel));
    if (!file.startsWith(WEB + path.sep)) return new Response('Forbidden', { status: 403 });
    try {
      const st = await fs.promises.stat(file);
      if (!st.isFile()) throw new Error('not a file');
      // streamed rather than read whole: some files (Clang, Pyodide) are tens of megabytes
      const body = Readable.toWeb(fs.createReadStream(file));
      // cross-origin isolation lets the notebook stop a running cell without restarting Python (SharedArrayBuffer)
      return new Response(body, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': String(st.size), 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' } });
    } catch (_) { return new Response('Not found', { status: 404 }); }
  });
  // the app is fully offline: refuse anything that would go to the network
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => {
    if (process.env.PLAYGROUND_LOG_BLOCKED) console.log('blocked', d.url);
    cb({ cancel: true });
  });
  session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false));
  buildMenu();
  showSplash();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
