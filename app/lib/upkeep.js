'use strict';
/** The two things that keep the app itself in order, joined to Electron: new versions (updates.js, swap.js) and a permission of macOS that has got stuck (repair.js). */
const path = require('path'); const { createUpdates } = require('./updates'); const { createSwap } = require('./swap'); const { createRepair } = require('./repair');

/**
 * One question over the system's own connection, with its proxy settings. No cookie goes along, no language and no version, only the name SwoopDive; and a redirect is
 * handed back, not followed. The body of the answer is read piece by piece.
 */
function overNet(net) {
  return (url, { headers = {}, signal } = {}) => new Promise((done, fail) => {
    const r = net.request({ url, method: 'GET', redirect: 'manual', credentials: 'omit', useSessionCookies: false, cache: 'no-store' }); const drop = () => { try { r.abort(); } catch (_) {} };
    for (const [k, v] of Object.entries({ 'User-Agent': 'SwoopDive', 'Accept-Language': 'en', ...headers })) r.setHeader(k, v);
    if (signal) { if (signal.aborted) { drop(); fail(new Error('stopped')); return; } signal.addEventListener('abort', () => { drop(); fail(new Error('stopped')); }, { once: true }); }
    r.on('redirect', (status, _method, to) => { done({ status, to, header: () => '', body: null, drop }); drop(); }); r.on('error', fail);
    r.on('response', (x) => { x.on('error', () => {}); done({ status: x.statusCode, header: (k) => { const v = x.headers[k]; return String((Array.isArray(v) ? v[0] : v) || ''); }, body: x, drop }); }); r.end();
  });
}

/**
 * @param {object} o
 * @param {string} o.dir                      the app's data folder
 * @param {string} o.core                     the folder of the engine: one-at-a-time.js knows whether another program works with it just now
 * @param {function} o.store / service / voice  the parts of the app; they come into being after this
 * @param {function} o.send                   (event) → the main window
 * @param {function} o.show                   (page) → brings the main window to the front, at that page
 * @param {function} o.openAccess             (id) → what "Turn on" does on the page Access
 */
function createUpkeep({ electron, dir, core, shop, store, service, voice, send, show, openAccess }) {
  const { app, net, shell } = electron; const { takeTurn } = require(path.join(core, 'src', 'one-at-a-time')); const version = app.getVersion(); const packed = app.isPackaged; const home = path.join(dir, 'update'); const mac = process.platform === 'darwin';
  const swap = createSwap({ dir: home, version, system: process.getSystemVersion(), quit: () => app.quit(), relaunch: (x) => app.relaunch(x), downloads: () => app.getPath('downloads'), show: (f) => shell.showItemInFolder(f) });
  const came = packed && !shop ? swap.settle() : null; const note = (x) => { if (service()) service().log('app', x); }; const busy = () => !service() || service().busy();
  /** Closing the app must not cut anything off, and nothing the user relies on while they are away may be gone after it. */
  const holds = async () => {
    const s = service(); const v = voice(); if (!s || s.busy() || s.facts() || s.quiet() || (v && v.status().listening)) return 'SwoopDive is working. Press Install when it is done.';
    const turn = await takeTurn({ waitMs: 0 }); if (!turn) return 'Another program works with SwoopDive just now. Press Install when it is done.'; turn();
    return s.absent && (s.absent.standby.on() || s.absent.watch.on()) ? 'Standby or the emergency mode is on. Turn it off first: SwoopDive has to close for this, and afterwards your system may ask for its permissions again.' : '';
  };
  const updates = createUpdates({ dir: home, version, swap, shop, packed, came, note, busy, holds, ask: overNet(net), arch: app.runningUnderARM64Translation ? 'arm64' : process.arch, on: () => store().settings().updates, online: () => net.isOnline(), emit: send });
  const repair = createRepair({ mac, packed, shop, version, note, busy, file: path.join(dir, 'permissions.json'), open: openAccess });
  return {
    mark: repair.mark,
    /** The end of a job: did macOS refuse the picture, or the mouse and the keyboard, although it says that they are allowed? */
    ended(e) { const m = String(e.message || ''); if (e.code === 'no_permission' || /^macOS does not let SwoopDive see the screen/.test(m)) repair.refused('screen'); if (/may not use the mouse and keyboard yet/.test(m)) repair.refused('control'); },
    /** From the main window only, and only when something is pressed there. */
    op(op, p) { if (op === 'repair') return repair.mend(p.id); return p.action === 'look' ? updates.look(true).then(() => updates.state()) : p.action === 'install' ? updates.install({ version: String(p.version || '') }) : p.action === 'stop' ? updates.stop() : updates.state(); },
    begin() { updates.begin(); if (!came) return; note({ text: came.text, ok: came.good }); if (!came.good) show('updates'); },
    close: () => updates.close(),
  };
}
module.exports = { createUpkeep, overNet };
