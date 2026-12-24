'use strict';
/**
 * The SwoopDive app: a window for keys, permissions, jobs and settings, a small bar on a shortcut, and a box at the right
 * edge that tells what SwoopDive is doing. The engine is the
 * package itself (`core/` in a built app, the folder above in the repository). The windows load only local files, get
 * no Node, and talk to this process through one channel; no port is opened. Sound comes from the main window only, goes to
 * the speech engine in a process of its own, and stays on this computer.
 */
const { app, BrowserWindow, clipboard, Menu, Tray, dialog, globalShortcut, ipcMain, nativeImage, nativeTheme, net, safeStorage, screen, session, shell, systemPreferences, utilityProcess } = require('electron');
const fs = require('fs');
const path = require('path');
const { freeSpot } = require('./lib/steps');

const CORE = fs.existsSync(path.join(__dirname, 'core', 'index.js')) ? path.join(__dirname, 'core') : path.join(__dirname, '..');
const mac = process.platform === 'darwin';
const testFile = !app.isPackaged && process.env.SWOOPDIVE_APP_TEST; // drives the windows in the automated test; never in a built app
if (!app.isPackaged && process.env.SWOOPDIVE_APP_DATA) app.setPath('userData', process.env.SWOOPDIVE_APP_DATA);
const sealedAs = testFile ? '' : require('./lib/moved').takeAlong(app.getPath('userData'));
app.setName(sealedAs || 'SwoopDive'); // the Keychain looks for the key under the name the app has before it is ready
if (process.platform === 'win32') app.setAppUserModelId('com.akronlogic.swoopdive');

let win = null; let bar = null; let box = null; let boxAt = null; let boxing = 0; let tray = null; let service = null; let store = null; let quitting = false; let wasVisible = false; let fromBar = false; let voice = null; let icons = {}; let hiding = null;

function secure(w) {
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e) => e.preventDefault());
}
const prefs = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false };
function makeWindow() {
  win = new BrowserWindow({ width: 960, height: 680, minWidth: 720, minHeight: 520, show: false, title: 'SwoopDive', backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b1626' : '#f3f8f9', titleBarStyle: mac ? 'hiddenInset' : 'default', autoHideMenuBar: true, icon: path.join(CORE, 'assets', 'logo.png'), webPreferences: { ...prefs, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } }); // it holds the microphone, also while it is hidden
  secure(win); win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  if (testFile) { win.on('page-title-updated', (e) => e.preventDefault()); win.setTitle('SwoopDive (test build, hears recordings only)'); }
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
}
function makeBar() {
  bar = new BrowserWindow({ width: 640, height: 150, show: false, frame: false, transparent: true, hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'SwoopDive bar', webPreferences: prefs });
  bar.setAlwaysOnTop(true, 'floating'); if (mac) bar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  secure(bar); bar.loadFile(path.join(__dirname, 'ui', 'bar.html'));
  bar.on('close', (e) => { if (!quitting) { e.preventDefault(); bar.hide(); } });
  bar.on('blur', () => { if (!testFile) hideBar(); });
}
/** The box beside the work. It never takes the keyboard, and it is not in SwoopDive's own pictures (on a Mac by the app's name, on Windows by the window itself). */
function makeBox() {
  box = new BrowserWindow({ width: BOX, height: 200, show: false, frame: false, transparent: true, hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, title: 'SwoopDive at work', ...(mac ? { type: 'panel' } : {}), webPreferences: prefs });
  box.setAlwaysOnTop(true, 'floating'); if (mac) box.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); else box.setContentProtection(true);
  secure(box); box.loadFile(path.join(__dirname, 'ui', 'box.html'));
  box.on('close', (e) => { if (!quitting) { e.preventDefault(); box.hide(); } }); box.on('moved', () => { if (Date.now() - stepped > 400) boxAt = box.getPosition(); }); // where the user put it, it stays
}
const BOX = 330; let stepped = 0;
const place = (w, x, y) => { stepped = Date.now(); w.setPosition(Math.round(x), Math.round(y)); };
function showBox() {
  clearTimeout(boxing); if (!store.settings().box) return;
  if (!box.isVisible()) { const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; const [w, h] = box.getSize(); const [x, y] = boxAt || [a.x + a.width - w - 6, a.y + 56]; place(box, Math.max(a.x, Math.min(a.x + a.width - w, x)), Math.max(a.y, Math.min(a.y + a.height - h, y))); }
  box.showInactive();
}
function toBox(e) {
  if (e.kind === 'started') showBox(); if (!box.isDestroyed()) box.webContents.send('event', e);
  if (e.kind === 'ended') { clearTimeout(boxing); if (e.passed) box.hide(); else boxing = setTimeout(() => box.hide(), e.status === 'done' ? 8000 : 15000); }
}
/** What floats over the screen goes aside before SwoopDive clicks there: it would catch the click, and hide it from the user. */
async function makeWay(points) {
  const at = mac ? points : points.map((p) => screen.screenToDipPoint({ x: Math.round(p.x), y: Math.round(p.y) })); let moved = false;
  for (const w of [box, bar]) {
    if (!w || w.isDestroyed() || !w.isVisible()) continue; const b = w.getBounds(); const a = screen.getDisplayMatching(b).workArea; const right = a.x + a.width - b.width - 6; const low = a.y + a.height - b.height - 6; const mid = Math.round(a.x + (a.width - b.width) / 2);
    const spot = freeSpot({ box: b, points: at, spots: w === box ? [[right, a.y + 56], [right, low], [a.x + 6, a.y + 56], [a.x + 6, low]] : [[mid, low], [mid, a.y + 56], [a.x + 6, low], [right, low]] });
    if (!spot) { w.hide(); moved = true; if (w === box) { clearTimeout(boxing); boxing = setTimeout(() => { if (service.busy()) showBox(); }, 1500); } } else if (spot[0] !== b.x || spot[1] !== b.y) { place(w, spot[0], spot[1]); moved = true; }
  }
  if (moved) await new Promise((r) => setTimeout(r, 40));
}
function showWindow() { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function hideBar() { clearTimeout(hiding); bar.hide(); if (voice && ['bar', 'next'].includes(voice.status().from)) voice.cancel(); }
/** `quietly`: without taking the keyboard from the app in front, which a running job may be typing into. */
function showBar(quietly = false) {
  clearTimeout(hiding);
  if (!bar.isVisible()) { const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; bar.setPosition(Math.round(a.x + (a.width - 640) / 2), Math.round(a.y + a.height * 0.2)); }
  if (quietly || testFile) bar.showInactive(); else { bar.show(); bar.focus(); }
  bar.webContents.send('event', { kind: 'bar' });
}
function toggleBar() { if (bar.isVisible()) hideBar(); else showBar(); }
/** A bar nobody has clicked on goes away by itself. */
function hideSoon(ms) { clearTimeout(hiding); hiding = setTimeout(() => { if (bar.isVisible() && !bar.isFocused() && !voice.status().listening) hideBar(); }, ms); }

let pressed = 0; let letGo = null;
/** The shortcut: with voice on it listens at once, for as long as it is held or until the sentence is over; without, it opens the bar. */
function shortcut() {
  if (!voice || !voice.on()) { toggleBar(); return; }
  const now = Date.now(); const held = now - pressed < 600; pressed = now;
  // Windows calls again and again while the keys are down; when that ends, they were let go.
  if (held && voice.status().from === 'bar') { voice.hold(); clearTimeout(letGo); letGo = setTimeout(() => voice.done(), 250); return; }
  if (voice.status().listening) { voice.done(); return; }
  showBar(service.busy()); voice.begin({ from: 'bar' });
}
/** For a run from source only, when asked for: what was heard and done, one line each. A built app never writes it. */
const log = !app.isPackaged && process.env.SWOOPDIVE_APP_LOG ? (t) => console.log(`${new Date().toTimeString().slice(0, 8)} ${t}`) : () => {};
const told = (e) => {
  const q = (t) => `“${String(t || '').slice(0, 300)}”`;
  if (e.kind === 'voice' && e.final) log(e.text ? `HEARD ${q(e.text)}` : 'HEARD nothing that was a word'); else if (e.kind === 'voice' && e.error) log(`voice: ${e.error}`); else if (e.kind === 'voice' && e.next) log('listening for what comes next'); else if (e.kind === 'voice_passed') log('(somebody spoke, without “Hey SwoopDive”: not kept)');
  else if (e.kind === 'voice_did') log(`  → ${e.error || e.why || { run: e.quick ? 'a simple command' : 'a job for the AI', steer: 'told to the running job', stop: 'stop', bye: 'the talk is over', nothing: 'nothing is running' }[e.did] || e.did}`);
  else if (e.kind === 'action') log(`  step: ${e.command}${e.ok === false ? ` (failed)${e.why ? `: ${e.why}` : ''}` : ''}`); else if (e.kind === 'switched') log(`  ${e.text}`); else if (e.kind === 'ended') log(`  ${e.status}: ${e.message}`);
};
const tell = (e) => { told(e); if (e.kind === 'voice_passed') return; if (box && !box.isDestroyed()) toBox(e); if (e.kind === 'step') return; for (const w of [win, bar]) if (w && !w.isDestroyed()) w.webContents.send('event', e); if (voice) voice.aloud(e); if (['started', 'idle'].includes(e.kind)) menus(); if (e.kind === 'voice_did' && e.did === 'bye') hideBar(); else if (e.kind === 'voice_did' && !bar.isFocused() && !stays() && !(e.did === 'run' && e.ok)) hideSoon(e.error ? 12000 : e.why ? 4000 : 1500); if (e.kind === 'voice' && (e.nothing || e.error) && !bar.isFocused() && !stays()) hideSoon(e.error ? 8000 : 3000); if (e.kind === 'voice_text' && e.from !== 'win') { showBar(); bar.webContents.send('event', e); } };

/** Before a job the app's windows leave the screen, so the app the user was in is in front again. */
async function away() {
  wasVisible = win.isVisible() && !win.isMinimized(); fromBar = bar.isVisible();
  const front = !!BrowserWindow.getFocusedWindow(); clearTimeout(hiding);
  bar.hide(); if (mac) app.hide(); else if (wasVisible) win.minimize();
  // Only a window of ours that was in front has to be waited for; called by name there is none.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (wasVisible) await wait(front || !mac ? 350 : 120); else if (front || fromBar) { for (let i = 0; i < 10 && BrowserWindow.getFocusedWindow(); i++) await wait(20); await wait(120); }
}
function back() { if (wasVisible && !fromBar) { if (win.isMinimized()) win.restore(); win.showInactive(); } else if (fromBar) { stand(); bar.showInactive(); if (!stays()) hideSoon(8000); } }
/** In a talk the bar stays until the user closes it, at the lower edge, where it covers least of the result. */
const stays = () => !!(voice && voice.on() && store.settings().voiceStay);
function stand() { if (!stays()) return; const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; const [w, h] = bar.getSize(); bar.setPosition(Math.round(a.x + (a.width - w) / 2), Math.round(a.y + a.height - h - 12)); }

const PANES = { screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture', control: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility', mic: mac ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone' : 'ms-settings:privacy-microphone' };
/** The window opens the microphone; on a Mac the system is asked first, and a no is said, not silence. */
function micSwitch() {
  let want = false; let asks = null; const send = (on) => { if (win && !win.isDestroyed()) win.webContents.send('event', { kind: 'mic', on }); };
  return async (on) => {
    want = on; if (!on || !mac) return send(on);
    let s = systemPreferences.getMediaAccessStatus('microphone'); if (s === 'not-determined') { log('microphone: macOS asks the user now'); asks = asks || systemPreferences.askForMediaAccess('microphone').catch(() => false); s = (await asks) ? 'granted' : 'denied'; asks = null; } else await null;
    log(`microphone: ${s}`); if (!want) return null;
    return s === 'granted' ? send(true) : voice.micFailed('macOS does not let SwoopDive use the microphone. Turn it on in System Settings, Privacy & Security, Microphone.');
  };
}
const micLine = () => (voice && voice.on() ? [{ id: 'mic', name: 'Microphone', needed: false, on: systemPreferences.getMediaAccessStatus('microphone') === 'granted', why: 'Lets SwoopDive hear you while you talk to it. The sound stays on this computer.' }] : []);
const access = {
  list: () => [...(mac ? [
    { id: 'control', name: 'Accessibility', needed: true, on: systemPreferences.isTrustedAccessibilityClient(false), why: 'Lets SwoopDive use the mouse and keyboard.' },
    { id: 'screen', name: 'Screen Recording', needed: true, on: systemPreferences.getMediaAccessStatus('screen') === 'granted', why: 'Lets SwoopDive see the screen while a job runs. macOS may ask you to quit and reopen the app.' },
  ] : [{ id: 'none', name: 'Windows', needed: false, on: true, why: 'Windows needs no permission. Programs that run as administrator do not take clicks from SwoopDive.' }]), ...micLine()],
  open: (id) => {
    if (!PANES[id] || (!mac && id !== 'mic')) return;
    if (id === 'mic') { if (mac && systemPreferences.getMediaAccessStatus('microphone') === 'not-determined') systemPreferences.askForMediaAccess('microphone').catch(() => {}); else shell.openExternal(PANES.mic); return; }
    if (id === 'control') systemPreferences.isTrustedAccessibilityClient(true); else require('electron').desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {}); // so the app is in the list
    shell.openExternal(PANES[id]);
  },
};

function setShortcut(keys) {
  globalShortcut.unregisterAll(); if (!keys) return '';
  try { return globalShortcut.register(keys, shortcut) ? '' : 'Another app uses this shortcut already. Choose a different one.'; } catch (_) { return 'This is not a shortcut the system knows.'; }
}
function onSettings(s, before) {
  if (s.shortcut !== before.shortcut) { const error = setShortcut(s.shortcut); if (error) { setShortcut(before.shortcut); return { error }; } }
  if (s.openAtLogin !== before.openAtLogin && app.isPackaged) app.setLoginItemSettings({ openAtLogin: s.openAtLogin, args: ['--hidden'] });
  if (voice && ['voice', 'voiceModel', 'voiceLanguage', 'voiceWake'].some((k) => s[k] !== before[k])) voice.apply();
  menus(); return null;
}
/** The tray picture with a red dot: the microphone is on. */
function dotted(icon) {
  const { width: w, height: h } = icon.getSize(); const b = Buffer.from(icon.toBitmap()); const r = Math.max(3, w * 0.24);
  if (b.length !== w * h * 4) return icon;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x + 0.5 - (w - r), y + 0.5 - (h - r)) <= r) b.set([0x3b, 0x3b, 0xff, 0xff], (y * w + x) * 4);
  return nativeImage.createFromBitmap(b, { width: w, height: h });
}
function menus() {
  const busy = !!(service && service.busy()); const ears = !!(voice && voice.handsFree());
  const common = [{ label: 'Open SwoopDive', click: showWindow }, { label: 'New job…', accelerator: store.settings().shortcut || undefined, registerAccelerator: false, click: shortcut }, { label: 'Stop the job', enabled: busy, click: () => service.stop() }, { type: 'separator' }, { label: 'Quit SwoopDive', accelerator: mac ? 'Cmd+Q' : undefined, click: () => app.quit() }];
  if (tray) {
    tray.setContextMenu(Menu.buildFromTemplate([...(ears ? [{ label: 'The microphone is on: say “Hey SwoopDive”', enabled: false }, { label: 'Turn the microphone off', click: () => { service.call('set', { voiceWake: false }).then(() => tell({ kind: 'idle' })); } }, { type: 'separator' }] : []), ...common]));
    tray.setToolTip(`${busy ? 'SwoopDive is working' : 'SwoopDive'}${ears ? ' (microphone on)' : ''}`); if (mac) tray.setTitle(ears ? '●' : ''); else tray.setImage(ears ? icons.dot : icons.plain);
  }
  Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([{ label: 'SwoopDive', submenu: [{ role: 'about' }, { type: 'separator' }, ...common.slice(0, 3), { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, common[4]] }, { role: 'editMenu' }, { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] }]) : null);
}
function cipher() {
  try {
    // macOS asks for the password when another copy of the app wants the key it made: so it is not touched before there is something to read or to save.
    if (!mac && !safeStorage.isEncryptionAvailable()) return null;
    return { encrypt: (s) => safeStorage.encryptString(String(s)).toString('base64'), decrypt: (b) => safeStorage.decryptString(Buffer.from(String(b), 'base64')) };
  } catch (_) { return null; }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', showWindow); app.on('activate', () => { if (win && !(service && service.busy())) showWindow(); });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; });
  let closed = false;
  app.on('will-quit', (e) => { globalShortcut.unregisterAll(); if (voice) voice.close(); if (closed || !service) return; e.preventDefault(); closed = true; Promise.race([service.close(), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).finally(() => app.exit(0)); }); // a second quit() does not end the app once this one was held up
  app.whenReady().then(async () => {
    app.setName('SwoopDive');
    // The windows get nothing from the system but sound, and that only while voice is on.
    const { createVoice, mayListen } = require('./lib/voice');
    const allowed = (w, permission, details) => mayListen({ permission, details, ours: !!w && !!win && !win.isDestroyed() && w === win.webContents, on: !!(voice && voice.status().mic) });
    session.defaultSession.setPermissionRequestHandler((w, permission, cb, details) => cb(allowed(w, permission, details)));
    session.defaultSession.setPermissionCheckHandler((w, permission, _origin, details) => allowed(w, permission, details));
    const dir = app.getPath('userData'); const seal = cipher(); const fake = testFile ? require(path.resolve(testFile)) : null;
    store = require('./lib/store').createStore({ dir, cipher: seal });
    service = require('./lib/service').createService({
      core: require(CORE), store, cipher: seal, dir, emit: tell, away, back, makeWay, bundle: mac ? (app.isPackaged ? 'com.akronlogic.swoopdive' : 'com.github.Electron') : '', voice: () => voice && voice.info(), access: (fake && fake.access) || access, onSettings, version: `${app.getVersion()}${testFile ? ' (test build)' : ''}`,
      tools: { ...require(path.join(CORE, 'src', 'mcp')), ...require(path.join(CORE, 'src', 'badge')), ...require(path.join(CORE, 'src', 'dialog')) },
      copy: (t) => { clipboard.writeText(t); setTimeout(() => { if (clipboard.readText() === t) clipboard.clear(); }, 60000).unref(); },
      entry: { command: process.execPath, args: [path.join(CORE, 'bin', 'swoopdive.js'), 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } }, ...((fake && fake.options) || {}),
    });
    const models = require('./lib/models').createModels({ dir: path.join(dir, 'voice'), fetch: (url, o) => net.fetch(url, o) });
    voice = createVoice({
      store, service, models, emit: tell, changed: menus, warm: () => service.warm(), show: () => showBar(true),
      mic: (fake && fake.mic) || micSwitch(),
      spawn: () => utilityProcess.fork(path.join(__dirname, 'lib', 'voice-worker.js'), [], { serviceName: 'SwoopDive voice', stdio: 'ignore' }),
    });
    const talk = {
      listen: (p) => voice.begin({ mode: p.mode, from: p.from }), held: () => voice.hold(), release: () => voice.release(), done: () => voice.done(), unlisten: () => voice.cancel(), micFailed: (p) => voice.micFailed(p.error), micChanged: () => { if (!voice.status().mic) voice.reopen(); }, speaking: (p) => voice.spoken(p.text || ''),
      getModel: (p) => voice.get(String(p.id)), stopGet: () => voice.stopGet(), dropModel: (p) => voice.drop(String(p.id)),
    };
    ipcMain.on('sound', (e, samples) => { if (win && !win.isDestroyed() && e.sender === win.webContents) voice.hear(samples); });
    ipcMain.handle('swoopdive', (e, op, payload) => {
      if (![win, bar, box].some((w) => w && !w.isDestroyed() && w.webContents === e.sender)) return { ok: false, error: 'not allowed' };
      if (/Login$/.test(op) && op !== 'openAtLogin' && !(win && !win.isDestroyed() && e.sender === win.webContents)) return { ok: false, error: 'not allowed' };
      if (op === 'window') { showWindow(); hideBar(); return { ok: true }; }
      if (op === 'hide') { hideBar(); return { ok: true }; }
      if (box && e.sender === box.webContents && !['fit', 'stop', 'hideBox'].includes(op)) return { ok: false, error: 'not allowed' };
      if (op === 'hideBox') { box.hide(); return { ok: true }; }
      if (op === 'fit') { const w = e.sender === box.webContents ? box : bar; const h = Math.max(110, Math.min(420, Math.round(Number(payload && payload.height)) || 150)); const b = w.getBounds(); if (b.height !== h) { stepped = Date.now(); w.setBounds({ ...b, height: h }); } return { ok: true }; } // the whole answer is seen, with the question at its end
      if (Object.prototype.hasOwnProperty.call(talk, op)) return talk[op](payload || {}) || { ok: true };
      return service.call(op, payload);
    });
    if (mac && !app.isPackaged && app.dock) app.dock.setIcon(path.join(__dirname, 'icons', 'icon.png')); // started from its source it would wear Electron's
    makeWindow(); makeBar(); makeBox();
    const icon = nativeImage.createFromPath(path.join(__dirname, 'ui', mac ? 'trayTemplate.png' : 'tray.png'));
    if (!icon.isEmpty()) { icons = { plain: icon, dot: mac ? icon : dotted(icon) }; tray = new Tray(icon); if (!mac) tray.on('click', showWindow); }
    const error = setShortcut(store.settings().shortcut); menus();
    await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
    if (!process.argv.includes('--hidden')) { if (!testFile) showWindow(); else if (!fake.unseen) win.showInactive(); }
    voice.apply(); for (const e of ['resume', 'unlock-screen']) require('electron').powerMonitor.on(e, () => voice.reopen()); // a stream that was open before the sleep often stays silent
    win.webContents.on('render-process-gone', () => { if (!quitting) { win.webContents.once('did-finish-load', () => voice.reopen()); win.webContents.reload(); } }); // the microphone lives in it
    if (error) tell({ kind: 'note', text: `${error} (${store.settings().shortcut})` });
    if (fake && fake.start) fake.start({ app, win, bar, box, service, store, toggleBar, shortcut, voice, models });
  }).catch((e) => { dialog.showErrorBox('SwoopDive could not start', String((e && e.message) || e)); app.exit(1); });
}
