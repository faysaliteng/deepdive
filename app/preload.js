'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('swoopdive', {
  call: (op, payload) => ipcRenderer.invoke('swoopdive', String(op), payload || {}),
  /** Where a file lies that was dropped or pasted; '' when it lies nowhere. */
  pathOf: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (_) { return ''; } },
  on: (f) => { ipcRenderer.on('event', (_e, x) => f(x)); },
  sound: (samples) => { if (samples instanceof Float32Array) ipcRenderer.send('sound', samples); },
});
