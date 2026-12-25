'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ear', { sound: (samples) => { if (samples instanceof Float32Array) ipcRenderer.send('call-sound', samples); }, over: (why) => ipcRenderer.send('call-over', String(why).slice(0, 200)) });
