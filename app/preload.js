'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('swoopdive', {
  call: (op, payload) => ipcRenderer.invoke('swoopdive', String(op), payload || {}),
  on: (f) => { ipcRenderer.on('event', (_e, x) => f(x)); },
  sound: (samples) => { if (samples instanceof Float32Array) ipcRenderer.send('sound', samples); },
});
