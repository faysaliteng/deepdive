'use strict';
/**
 * A window that nobody sees takes up what this computer plays and hands it on, 16 000 samples a second. It has a session of its own, may do nothing else, and ends
 * with the listening. macOS lets it only with the permission for the screen and the sound of the computer, which the user gives in the system's settings.
 */
const path = require('path');
/** On a Mac the sound then comes with the permission for the screen, which SwoopDive has for its work anyway; without this macOS would ask for a second one. Before the app is ready. */
function early(app, platform = process.platform) { if (platform === 'darwin') app.commandLine.appendSwitch('disable-features', [...new Set(['MacCatapLoopbackAudioForScreenShare', 'MacCatapSystemAudioLoopbackCapture', ...app.commandLine.getSwitchValue('disable-features').split(',')])].filter(Boolean).join(',')); }
const NO = 'macOS does not let SwoopDive hear what this computer plays. Turn SwoopDive on in System Settings, Privacy & Security, Screen & System Audio Recording.';

/** @param {object} o { electron, onSound(samples), onOver(why), platform } */
function createHearWindow({ electron, onSound, onOver = () => {}, platform = process.platform }) {
  const { BrowserWindow, session, desktopCapturer, ipcMain, systemPreferences } = electron; let ear = null; const mine = (e) => !!ear && !ear.isDestroyed() && e.sender === ear.webContents;
  ipcMain.on('call-sound', (e, samples) => { if (mine(e) && samples instanceof Float32Array && samples.length <= 16000) onSound(samples); }); ipcMain.on('call-over', (e, why) => { if (mine(e)) onOver(String(why).slice(0, 200)); });
  const shut = () => { const w = ear; ear = null; if (w && !w.isDestroyed()) w.destroy(); };
  return {
    async open(on) {
      if (!on) { shut(); return { ok: true }; } if (ear) return { ok: true }; if (platform === 'darwin' && systemPreferences.getMediaAccessStatus('screen') !== 'granted') return { ok: false, needsAccess: true, error: NO };
      const may = (p) => ['media', 'display-capture'].includes(p); const own = session.fromPartition('swoopdive-hears'); own.setPermissionRequestHandler((_w, p, cb) => cb(may(p))); own.setPermissionCheckHandler((_w, p) => may(p));
      own.setDisplayMediaRequestHandler((_r, cb) => { desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).then((s) => cb({ video: s[0], audio: 'loopback' })).catch(() => cb({})); });
      const w = ear = new BrowserWindow({ show: false, width: 200, height: 100, title: 'SwoopDive hears this computer', webPreferences: { preload: path.join(__dirname, '..', 'call', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, session: own } }); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault());
      w.webContents.on('render-process-gone', () => { if (ear === w) { shut(); onOver('the window that hears it ended'); } });
      try { await w.loadFile(path.join(__dirname, '..', 'call', 'ear.html')); await w.webContents.executeJavaScript('start()', true); return { ok: true }; } catch (e) { if (ear === w) shut(); return { ok: false, error: `The sound of this computer cannot be heard: ${String((e && e.message) || e).slice(0, 120)}` }; }
    },
    close: shut,
  };
}
module.exports = { createHearWindow, early };
