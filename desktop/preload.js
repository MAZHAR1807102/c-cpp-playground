// The only bridge between the page and the app. The page sees window.desktop and nothing else of Electron.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  docState: s => ipcRenderer.send('doc-state', s),
  discardOk: () => ipcRenderer.invoke('discard-ok'),
  openFile: o => ipcRenderer.invoke('open-file', o),
  go: page => ipcRenderer.send('go', page),
  tabsState: hidden => ipcRenderer.send('tabs-state', hidden),
  copy: text => ipcRenderer.invoke('copy', text),
  saveFile: o => ipcRenderer.invoke('save-file', o),
  closeNow: () => ipcRenderer.send('close-now'),
  examState: () => ipcRenderer.invoke('exam-state'),
  examEnable: pw => ipcRenderer.invoke('exam-enable', pw),
  examDisable: pw => ipcRenderer.invoke('exam-disable', pw),
  onExam: f => ipcRenderer.on('exam', (_, on) => f(on)),
  onMenu: f => ipcRenderer.on('menu', (_, a) => f(a)),
  // git and GitHub (desktop/git.js): git(op, args) resolves to { ok, data } or { ok: false, error }
  git: (op, args) => ipcRenderer.invoke('git', op, args),
  onGit: f => ipcRenderer.on('git-event', (_, ev) => f(ev))
});
