// ASIK — Electron preload (contextIsolation; tidak expose Node penuh)
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('asikDesktop', {
  secEncrypt: (s) => ipcRenderer.invoke('sec:encrypt', s),
  secDecrypt: (b64) => ipcRenderer.invoke('sec:decrypt', b64),
  platform: 'electron',
})
