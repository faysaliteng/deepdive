'use strict';
/** What standby and the emergency mode need from the system: a computer that stays awake, the sound of a call, the volume, the microphone for an answer. */
const path = require('path'); const { execFile } = require('child_process');
/** The sound of the computer comes with the permission for the screen, which SwoopDive has anyway. Without these two, a Mac would ask for one more. Before the app is ready. */
function early(app) { if (process.platform === 'darwin') app.commandLine.appendSwitch('disable-features', ['MacCatapLoopbackAudioForScreenShare', 'MacCatapSystemAudioLoopbackCapture', app.commandLine.getSwitchValue('disable-features')].filter(Boolean).join(',')); }

/** @param {object} o { electron, store, models, mouth(), voice(), service(), fork(), log } */
function createAbsentHost({ electron, store, models, mouth, voice, service, fork, log = () => {} }) {
  const { BrowserWindow, session, desktopCapturer, ipcMain, powerSaveBlocker, shell } = electron; let ear = null; let block = null; let was = null; let asks = null; let says = 0;
  const run = (file, args) => new Promise((r) => execFile(file, args, { timeout: 4000 }, (e, out) => r(e ? null : String(out).trim())));
  function openEar(on) {
    if (!on) { const e = ear; ear = null; if (e && !e.isDestroyed()) e.destroy(); return; } if (ear) return;
    const own = session.fromPartition('swoopdive-call'); own.setPermissionRequestHandler((_w, p, cb) => cb(['media', 'display-capture'].includes(p))); own.setPermissionCheckHandler((_w, p) => ['media', 'display-capture'].includes(p));
    own.setDisplayMediaRequestHandler((_r, cb) => { desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).then((s) => cb({ video: s[0], audio: 'loopback' })).catch(() => cb({})); });
    const w = new BrowserWindow({ show: false, width: 200, height: 100, title: 'SwoopDive hears a call', webPreferences: { preload: path.join(__dirname, '..', 'call', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, session: own } }); ear = w; w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault());
    const broken = (e) => { if (ear === w && service()) service().absent.ear.broken(`the sound of the call cannot be heard (${String((e && e.message) || e).slice(0, 100)})`); };
    w.loadFile(path.join(__dirname, '..', 'call', 'ear.html')).then(() => w.webContents.executeJavaScript('start()', true)).then(() => log('the sound of the call is heard')).catch(broken);
  }
  ipcMain.on('call-sound', (e, samples) => { if (ear && !ear.isDestroyed() && e.sender === ear.webContents && service()) service().absent.hear(samples); });
  ipcMain.on('call-over', (e, why) => { if (ear && !ear.isDestroyed() && e.sender === ear.webContents && service()) service().absent.ear.broken(why); });
  /** The user has ticked that the sound may be turned up for the last warning and the calls: up, and afterwards back to what it was. */
  async function loud(on) {
    if (process.platform !== 'darwin') return; if (on && !was) { const v = await run('/usr/bin/osascript', ['-e', 'set v to (get volume settings)', '-e', '(output volume of v as text) & " " & (output muted of v as text)']); const m = /^(\d+) (true|false)$/.exec(v || ''); if (!m) return; was = { volume: Number(m[1]), muted: m[2] === 'true' }; if (was.volume < 80 || was.muted) await run('/usr/bin/osascript', ['-e', `set volume output volume ${Math.max(80, was.volume)}`, '-e', 'set volume without output muted']); } else if (!on && was) { const b = was; was = null; await run('/usr/bin/osascript', ['-e', `set volume output volume ${b.volume}`, '-e', `set volume ${b.muted ? 'with' : 'without'} output muted`]); }
  }
  /** While it asks "Are you OK?", the microphone is open for the answer, when the user has voice turned on; never while SwoopDive itself speaks, or it would answer itself. */
  function hears(on) {
    clearInterval(asks); asks = null; const v = voice(); if (!v) return; if (!on) { if (v.status().from === 'watch') v.cancel(); return; }
    asks = setInterval(() => { const s = service(); if (!s || !s.absent.watch.asks()) { hears(false); return; } if (!v.on() || v.status().listening || Date.now() < says) return; v.begin({ mode: 'tap', from: 'watch' }); }, 400); if (asks.unref) asks.unref();
  }
  return {
    options: {
      mouth, openEar, loud, hears, spawnEar: fork, openUrl: (u) => (/^tel:[\d+*#]+$/.test(u) ? shell.openExternal(u) : Promise.reject(new Error('no phone number'))),
      earConfig: () => { const s = store.settings(); const id = models.has(s.voiceModel) ? s.voiceModel : ((models.list().find((m) => m.has) || {}).id || ''); return id ? { model: models.config(id, ''), precise: id === 'precise', vad: models.vadFile } : null; },
      awake: (on) => { if (on && block === null) block = powerSaveBlocker.start('prevent-display-sleep'); else if (!on && block !== null) { powerSaveBlocker.stop(block); block = null; } },
    },
    /** Our own voice is in the room now, for about this long. */
    speaks(e) { if (e.kind === 'hush') { says = 0; return; } const ms = e.kind === 'sound' ? (e.samples.length / e.rate) * 1000 : e.kind === 'speak' ? 1200 + String(e.text).length * 90 : 0; if (!ms) return; says = Math.max(says, Date.now()) + ms + 400; const v = voice(); if (v && v.status().from === 'watch') v.cancel(); },
    begin() { const { powerMonitor } = electron; powerMonitor.on('lock-screen', () => service().absent.lock(true)); powerMonitor.on('unlock-screen', () => service().absent.lock(false)); service().absent.wake(); },
    close() { clearInterval(asks); openEar(false); if (block !== null) { powerSaveBlocker.stop(block); block = null; } return loud(false); },
  };
}
module.exports = { createAbsentHost, early };
