'use strict';
/**
 * The keyring of a Linux desktop, before anything secret is read or written. When it is locked (somebody was signed in without a password) or when there is
 * none yet, the system asks for a password in a window of its own, and the program that wanted something from it stands still until that is answered. So
 * somebody else asks first: the helper, or for KWallet, whose language the helper does not speak, another process of this app with Electron's own call.
 * Meanwhile a small window says who asks and why, and how to go on without it.
 */
const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
const ASK = '--ask-keyring'; const PLAIN = ['basic_text', 'unknown']; // stores that everybody can read: as good as none
let refused = ''; // 'locked' (the person said no) or 'none': nobody asks the keyring again before the next start, for the question would hold up the whole app

/** The other process: no window and no files of the app, only the one question, and the answer on its output. */
function asks(app, safeStorage, { argv = process.argv, out = process.stdout, before = () => {} } = {}) {
  if (!argv.includes(ASK)) return false; before();
  app.whenReady().then(() => { app.setName('SwoopDive'); let ok = false; let store = ''; try { ok = safeStorage.isEncryptionAvailable(); store = safeStorage.getSelectedStorageBackend(); } catch (_) {} out.write(`${JSON.stringify({ ok, store })}\n`, () => app.exit(0)); }); return true;
}
/** The helper asks: a no comes back after one question, where Electron's own call puts it twice. */
function helperAsks(bin, start = spawn) {
  let p = null; const done = new Promise((go) => {
    let said = ''; const end = () => { let r = {}; try { r = JSON.parse(said); } catch (_) {} go(r.ok ? '' : r.code === 'no_keyring' ? 'none' : 'locked'); };
    try { p = start(bin, ['--secret'], { stdio: ['pipe', 'pipe', 'ignore'] }); } catch (_) { return end(); } p.stdout.on('data', (d) => { said += d; }); p.on('error', end); p.on('close', end); p.stdin.on('error', () => {}); p.stdin.end('{"do":"open"}\n');
  });
  return { done, stop: () => { try { p.kill(); } catch (_) {} } };
}
/** The other process asks. It is started with what this app was started with, as far as that matters for a start. */
function appAsks({ exe = process.execPath, main = [], argv = process.argv, start = spawn } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-asks-')); let p = null; const done = new Promise((go) => {
    let said = ''; const end = () => { fs.rm(dir, { recursive: true, force: true }, () => {}); let r = {}; try { r = JSON.parse(said.trim().split('\n').pop()); } catch (_) {} go(!r.store || PLAIN.includes(r.store) ? 'none' : r.ok === true ? '' : 'locked'); };
    try { p = start(exe, [...main, ...argv.filter((a) => /^--(no-sandbox|ozone-platform|password-store|disable-gpu)/.test(a)), `--user-data-dir=${dir}`, ASK], { stdio: ['ignore', 'pipe', 'ignore'] }); } catch (_) { return end(); }
    p.stdout.on('data', (d) => { said += d; }); p.on('error', end); p.on('close', end);
  });
  return { done, stop: () => { try { p.kill('SIGKILL'); } catch (_) {} } }; // while it waits for the keyring it hears nothing else
}

/**
 * Waits until the keyring is open, or the person does not want it. With an open one this takes one short question to the helper.
 * @param {object} o
 * @param {() => Promise<string>} o.state   'open', 'locked', 'new', 'none' (nobody answers: then nobody asks for a password either) or '' (cannot be said, as with KWallet)
 * @param {(state: string) => { done: Promise<string>, stop: () => void }} o.ask   puts the question; the answer is '', 'locked' (a no) or 'none'
 * @param {(state: string, without: () => void) => { ready: Promise, close: () => void }} o.show   the small window
 * @returns {Promise<boolean>} may it be used?
 */
async function open({ state, show, ask, leaving = () => {}, patience = 1500 }) {
  const how = await state().catch(() => ''); if (how === 'open' || how === 'none') return true;
  let w = null; let no = () => {}; const without = new Promise((r) => { no = () => r('locked'); }); const tell = () => { if (!w) w = show(how, no); return w.ready; };
  // First the window that explains, then the question: so the system's own window comes to lie on top and has the keyboard.
  if (how) await Promise.race([tell(), new Promise((r) => setTimeout(r, 3000))]); const q = ask(how); leaving(q.stop); const timer = setTimeout(tell, patience);
  refused = await Promise.race([q.done, without]); clearTimeout(timer); if (refused) q.stop(); if (w) w.close(); return !refused;
}

/** The small window at the top of the screen, out of the way of the system's one in the middle. */
function show({ BrowserWindow, ipcMain, screen, prefs, icon }) {
  return (state, without) => {
    const a = screen.getPrimaryDisplay().workArea; const width = Math.min(560, a.width - 32); let sure = false;
    const w = new BrowserWindow({ width, height: 212, x: Math.round(a.x + (a.width - width) / 2), y: a.y + 40, show: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, alwaysOnTop: true, backgroundColor: '#0a2650', title: 'SwoopDive waits for the keyring', autoHideMenuBar: true, icon, webPreferences: prefs });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.removeMenu();
    ipcMain.handle('swoopdive', (e, op, p) => { if (e.sender !== w.webContents) return { ok: false, error: 'not allowed' }; if (op === 'fit') { const h = Math.max(120, Math.min(a.height - 60, Math.round(Number(p && p.height)) || 0)); w.setContentSize(width, h); } if (op === 'without') without(); return { ok: true }; });
    w.on('closed', () => { if (!sure) without(); }); // its cross means the same as its button
    return { ready: w.loadFile(path.join(__dirname, '..', 'ui', 'keyring.html'), { query: { state } }).then(() => { if (w.isDestroyed()) return; if (state) w.show(); else w.showInactive(); /* before the question it may come to the front, else GNOME covers it with a notice that it is ready; when the question stands already, the keyboard stays there */ }, () => {}), close: () => { sure = true; ipcMain.removeHandler('swoopdive'); if (!w.isDestroyed()) w.destroy(); } };
  };
}
module.exports = { asks, open, helperAsks, appAsks, show, refused: () => refused, PLAIN, ASK };
