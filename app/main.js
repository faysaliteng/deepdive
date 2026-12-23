'use strict';
/**
 * The Deepdive app: a window for keys, permissions, jobs and settings, and a small bar on a shortcut. The engine is the
 * package itself (`core/` in a built app, the folder above in the repository). The windows load only local files, get
 * no Node, and talk to this process through one channel; no port is opened.
 */
const { app, BrowserWindow, Menu, Tray, dialog, globalShortcut, ipcMain, nativeImage, nativeTheme, safeStorage, screen, session, shell, systemPreferences } = require('electron');
const fs = require('fs');
const path = require('path');

const CORE = fs.existsSync(path.join(__dirname, 'core', 'index.js')) ? path.join(__dirname, 'core') : path.join(__dirname, '..');
const mac = process.platform === 'darwin';
const testFile = !app.isPackaged && process.env.DEEPDIVE_APP_TEST; // drives the windows in the automated test; never in a built app
if (!app.isPackaged && process.env.DEEPDIVE_APP_DATA) app.setPath('userData', process.env.DEEPDIVE_APP_DATA);
app.setName('Deepdive');
if (process.platform === 'win32') app.setAppUserModelId('com.akronlogic.deepdive');

let win = null; let bar = null; let tray = null; let service = null; let store = null; let quitting = false; let wasVisible = false; let fromBar = false;

function secure(w) {
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e) => e.preventDefault());
}
const prefs = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false };
function makeWindow() {
  win = new BrowserWindow({ width: 960, height: 680, minWidth: 720, minHeight: 520, show: false, title: 'Deepdive', backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b1626' : '#f3f8f9', titleBarStyle: mac ? 'hiddenInset' : 'default', autoHideMenuBar: true, icon: path.join(CORE, 'assets', 'logo.png'), webPreferences: prefs });
  secure(win); win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
}
function makeBar() {
  bar = new BrowserWindow({ width: 640, height: 150, show: false, frame: false, transparent: true, hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, title: 'Deepdive bar', webPreferences: prefs });
  bar.setAlwaysOnTop(true, 'floating'); if (mac) bar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  secure(bar); bar.loadFile(path.join(__dirname, 'ui', 'bar.html'));
  bar.on('close', (e) => { if (!quitting) { e.preventDefault(); bar.hide(); } });
  bar.on('blur', () => { if (!testFile) bar.hide(); });
}
function showWindow() { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function toggleBar() {
  if (bar.isVisible()) { bar.hide(); return; }
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  bar.setPosition(Math.round(a.x + (a.width - 640) / 2), Math.round(a.y + a.height * 0.2)); bar.show(); bar.focus(); bar.webContents.send('event', { kind: 'bar' });
}
const tell = (e) => { for (const w of [win, bar]) if (w && !w.isDestroyed()) w.webContents.send('event', e); if (['started', 'idle'].includes(e.kind)) menus(); };

/** Before a job the app's windows leave the screen, so the app the user was in is in front again. */
async function away() {
  wasVisible = win.isVisible() && !win.isMinimized(); fromBar = bar.isVisible();
  bar.hide(); if (mac) app.hide(); else if (wasVisible) win.minimize();
  await new Promise((r) => setTimeout(r, 350));
}
function back() { if (wasVisible && !fromBar) { if (win.isMinimized()) win.restore(); win.showInactive(); } else if (fromBar) { bar.showInactive(); } }

const PANES = { screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture', control: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility' };
const access = {
  list: () => (mac ? [
    { id: 'control', name: 'Accessibility', needed: true, on: systemPreferences.isTrustedAccessibilityClient(false), why: 'Lets Deepdive use the mouse and keyboard.' },
    { id: 'screen', name: 'Screen Recording', needed: true, on: systemPreferences.getMediaAccessStatus('screen') === 'granted', why: 'Lets Deepdive see the screen while a job runs. macOS may ask you to quit and reopen the app.' },
  ] : [{ id: 'none', name: 'Windows', needed: false, on: true, why: 'Windows needs no permission. Programs that run as administrator do not take clicks from Deepdive.' }]),
  open: (id) => {
    if (!mac || !PANES[id]) return;
    if (id === 'control') systemPreferences.isTrustedAccessibilityClient(true); else require('electron').desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {}); // so the app is in the list
    shell.openExternal(PANES[id]);
  },
};

function setShortcut(keys) {
  globalShortcut.unregisterAll(); if (!keys) return '';
  try { return globalShortcut.register(keys, toggleBar) ? '' : 'Another app uses this shortcut already. Choose a different one.'; } catch (_) { return 'This is not a shortcut the system knows.'; }
}
function onSettings(s, before) {
  if (s.shortcut !== before.shortcut) { const error = setShortcut(s.shortcut); if (error) { setShortcut(before.shortcut); return { error }; } }
  if (s.openAtLogin !== before.openAtLogin && app.isPackaged) app.setLoginItemSettings({ openAtLogin: s.openAtLogin, args: ['--hidden'] });
  menus(); return null;
}
function menus() {
  const busy = !!(service && service.busy());
  const common = [{ label: 'Open Deepdive', click: showWindow }, { label: 'New job…', accelerator: store.settings().shortcut || undefined, registerAccelerator: false, click: toggleBar }, { label: 'Stop the job', enabled: busy, click: () => service.stop() }, { type: 'separator' }, { label: 'Quit Deepdive', accelerator: mac ? 'Cmd+Q' : undefined, click: () => app.quit() }];
  if (tray) { tray.setContextMenu(Menu.buildFromTemplate(common)); tray.setToolTip(busy ? 'Deepdive is working' : 'Deepdive'); }
  Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([{ label: 'Deepdive', submenu: [{ role: 'about' }, { type: 'separator' }, ...common.slice(0, 3), { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, common[4]] }, { role: 'editMenu' }, { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] }]) : null);
}
function cipher() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    return { encrypt: (s) => safeStorage.encryptString(String(s)).toString('base64'), decrypt: (b) => safeStorage.decryptString(Buffer.from(String(b), 'base64')) };
  } catch (_) { return null; }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', showWindow); app.on('activate', () => { if (win && !(service && service.busy())) showWindow(); });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; });
  let closed = false;
  app.on('will-quit', (e) => { globalShortcut.unregisterAll(); if (closed || !service) return; e.preventDefault(); closed = true; Promise.race([service.close(), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).finally(() => app.quit()); });
  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    const dir = app.getPath('userData'); const seal = cipher(); const fake = testFile ? require(path.resolve(testFile)) : null;
    store = require('./lib/store').createStore({ dir, cipher: seal });
    service = require('./lib/service').createService({
      core: require(CORE), store, cipher: seal, dir, emit: tell, away, back, access: (fake && fake.access) || access, onSettings, version: app.getVersion(),
      tools: { ...require(path.join(CORE, 'src', 'mcp')), ...require(path.join(CORE, 'src', 'badge')), ...require(path.join(CORE, 'src', 'dialog')) },
      entry: { command: process.execPath, args: [path.join(CORE, 'bin', 'deepdive.js'), 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } }, ...((fake && fake.options) || {}),
    });
    ipcMain.handle('deepdive', (e, op, payload) => {
      if (![win, bar].some((w) => w && !w.isDestroyed() && w.webContents === e.sender)) return { ok: false, error: 'not allowed' };
      if (op === 'window') { showWindow(); bar.hide(); return { ok: true }; }
      if (op === 'hide') { bar.hide(); return { ok: true }; }
      return service.call(op, payload);
    });
    makeWindow(); makeBar();
    const icon = nativeImage.createFromPath(path.join(__dirname, 'ui', mac ? 'trayTemplate.png' : 'tray.png'));
    if (!icon.isEmpty()) { tray = new Tray(icon); if (!mac) tray.on('click', showWindow); }
    const error = setShortcut(store.settings().shortcut); menus();
    await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
    if (!process.argv.includes('--hidden')) { if (testFile) win.showInactive(); else showWindow(); }
    if (error) tell({ kind: 'note', text: `${error} (${store.settings().shortcut})` });
    if (fake && fake.start) fake.start({ app, win, bar, service, store, toggleBar });
  }).catch((e) => { dialog.showErrorBox('Deepdive could not start', String((e && e.message) || e)); app.exit(1); });
}
