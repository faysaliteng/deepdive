'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('deepdive', {
  call: (op, payload) => ipcRenderer.invoke('deepdive', String(op), payload || {}),
  on: (f) => { ipcRenderer.on('event', (_e, x) => f(x)); },
});
