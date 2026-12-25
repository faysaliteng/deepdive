'use strict';
/**
 * What the app needs to know of a Linux desktop: is it X11 or Wayland, is there a keyring, can windows be see-through, what is missing. The helper
 * answers most of it (`--check`, `--window`); here it is put in words and kept for the page "Access".
 */
const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFile, execFileSync, spawn } = require('child_process'); const keyring = require('./keyring');

/** The desktops for which Electron picks the keyring by itself. On any other one (a bare window manager) it would keep keys in plain text although a keyring runs. */
const KNOWN = /gnome|unity|kde|xfce|cinnamon|deepin|pantheon|ukui|cosmic|lxqt/i;
/** The file of an AppImage. What it holds is unpacked to another place at every start, so whatever is to be found again later goes by this file. */
const IMAGE = process.env.APPIMAGE || '';
/** An AppImage puts its own folders into the search paths. The programs that SwoopDive opens would get them too, and look there for their libraries: so they are taken out again. */
function cleanPaths(env = process.env) {
  const own = env.APPDIR; if (!own) return; for (const k of ['PATH', 'LD_LIBRARY_PATH', 'XDG_DATA_DIRS', 'GSETTINGS_SCHEMA_DIR']) if (env[k]) { const v = env[k].split(':').filter((d) => d && d !== own && !d.startsWith(`${own}/`)).join(':'); if (v) env[k] = v; else delete env[k]; }
}
/** Before the app is ready. Returns how the app is to be started again (for app.relaunch), or null. */
function early(app, { platform = process.platform, env = process.env, argv = process.argv, keyring = hasKeyring, image = IMAGE } = {}) {
  if (platform !== 'linux') return null;
  cleanPaths(env);
  if (!KNOWN.test(env.XDG_CURRENT_DESKTOP || '') && !app.commandLine.hasSwitch('password-store') && keyring()) app.commandLine.appendSwitch('password-store', 'gnome-libsecret');
  // On Wayland no program may say where its window lies or keep it on top. Through the X11 layer that every Wayland desktop has, the floating bar can do both. That choice is made before this file is read, so the app starts once more with it.
  const wayland = env.WAYLAND_DISPLAY || env.XDG_SESSION_TYPE === 'wayland'; const chosen = argv.some((a) => /^--ozone-platform/.test(a));
  return wayland && env.DISPLAY && !chosen ? { ...(image ? { execPath: image } : {}), args: [...argv.slice(1), '--ozone-platform=x11'] } : null;
}
/** How the keyring stands that Electron will use here: see keyring.js. KWallet has a language of its own, so of that nothing is said. */
function keyringState(core, { env = process.env, argv = process.argv, run = execFile } = {}) {
  if (/kde/i.test(env.XDG_CURRENT_DESKTOP || '') || argv.some((a) => /^--password-store/.test(a))) return Promise.resolve(''); const bin = program(core); if (!bin) return Promise.resolve('');
  return new Promise((done) => { const p = run(bin, ['--secret'], { timeout: 12000 }, (_e, out) => { let r = {}; try { r = JSON.parse(String(out)); } catch (_) {} done(r.ok ? r.state || '' : r.code === 'no_keyring' ? 'none' : ''); }); p.stdin.on('error', () => {}); p.stdin.end('{"do":"state"}\n'); });
}
function helper(core) { return require(path.join(core, 'src', 'linux-helper')); }
const program = (core) => helper(core).locate();
function hasKeyring() {
  const core = fs.existsSync(path.join(__dirname, '..', 'core', 'index.js')) ? path.join(__dirname, '..', 'core') : path.join(__dirname, '..', '..');
  try { const bin = helper(core).locate(); return !!bin && JSON.parse(execFileSync(bin, ['--secret'], { input: '{"do":"there"}\n', timeout: 3000, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] })).ok === true; } catch (_) { return false; }
}

/** Why keys and history cannot be kept encrypted here; '' when they can. "basic_text" is a store that everybody can read: it is as good as none. */
function unsafe(safeStorage, no = keyring.refused()) {
  const NONE = 'This desktop has no keyring that answers (GNOME Keyring or KWallet), so nothing secret is written to the disk: SwoopDive forgets it when it quits. Install gnome-keyring, sign in to the desktop again, and it is kept.';
  if (no) return no === 'locked' ? 'The keyring of this desktop stayed locked, so nothing secret is written to the disk: SwoopDive forgets it when it quits. What it kept before is not lost. Start SwoopDive again and give the keyring its password, and it is kept.' : NONE;
  try { return safeStorage.isEncryptionAvailable() && !keyring.PLAIN.includes(safeStorage.getSelectedStorageBackend()) ? '' : NONE; } catch (_) { return NONE; }
}

/** "Ubuntu 24.04.5 LTS", as the system calls itself. */
function systemName(read = (f) => fs.readFileSync(f, 'utf8')) { try { const m = /^PRETTY_NAME="?([^"\n]+)"?$/m.exec(read('/etc/os-release')); if (m) return m[1].slice(0, 80); } catch (_) {} return 'Linux'; }

/** Starts with the desktop: a file in ~/.config/autostart, as every desktop reads it. An AppImage is started by its own file, not by the folder it unpacks to. */
function openAtLogin(on, { home = os.homedir(), env = process.env, exec = IMAGE || process.execPath } = {}) {
  const file = path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'autostart', 'swoopdive.desktop');
  if (!on) { try { fs.unlinkSync(file); } catch (_) {} return file; }
  const cmd = `"${String(exec).replace(/(["`$\\])/g, '\\$1').replace(/%/g, '%%')}" --hidden`; // the rules for Exec in the desktop entry specification
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=SwoopDive\nComment=Starts SwoopDive when you sign in\nExec=${cmd.replace(/\\/g, '\\\\')}\nIcon=swoopdive\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`); return file;
}

/** How Claude starts SwoopDive when it came as an AppImage: by the file, which then only hands over to the program inside. Null: by the program itself. */
const entry = (image = IMAGE) => (image ? { command: image, args: ['--mcp'], env: {} } : null);
/** Started that way: no window, only the program for Claude, on the same input and output. */
function handOver(app, core, { argv = process.argv, spawn = require('child_process').spawn } = {}) {
  const at = argv.indexOf('--mcp'); if (at < 0) return false;
  const p = spawn(process.execPath, [path.join(core, 'bin', 'swoopdive.js'), 'mcp', ...argv.slice(at + 1)], { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }); p.on('error', () => app.exit(1)); p.on('exit', (c) => app.exit(c || 0)); return true;
}

/** What the page "Access" shows, from the helper's `--check`. The list is asked for often and must not wait: it is the last answer, and a new one is on its way. */
function createAccess({ core, linux = helper(core), now = Date.now, changed = () => {}, argv = process.argv }) {
  let last = null; let at = -Infinity; let asking = null;
  const look = () => { if (asking) return asking; asking = linux.check().then((r) => { const was = JSON.stringify(last); last = r; at = now(); if (was !== JSON.stringify(r)) changed(); }, () => {}).then(() => { asking = null; return last; }); return asking; };
  const items = () => {
    if (!last) return [{ id: 'desktop', name: 'Your desktop', needed: false, on: true, why: 'SwoopDive looks at what this desktop lets it do.' }]; const { session, note, missing } = last; const works = session === 'x11' || (session === 'wayland' && last.works !== false);
    return [
      { id: 'desktop', name: session === 'x11' ? 'Your desktop (X11)' : session === 'wayland' ? 'Your desktop (Wayland)' : 'Your desktop', needed: !works, on: works, how: 'none', why: note || 'SwoopDive can see the screen and use the mouse and keyboard. To read the names of buttons and fields it turns on the accessibility service of the desktop, and leaves it on.' },
      ...(argv.includes('--no-sandbox') ? [{ id: 'sandbox', name: 'Started without the sandbox', needed: false, on: false, how: 'none', why: 'This system does not let an AppImage shut its windows off from the rest of the computer. SwoopDive’s windows show only its own pages and previews of your files. The .deb package sets this up at its installation, so with it the sandbox works.' }] : []),
      ...missing.map((m, i) => ({ id: `missing-${i}`, name: `Missing: ${m.what}`, needed: false, on: false, how: m.fix ? 'line' : 'none', line: m.fix || '', why: `${m.why[0].toUpperCase()}${m.why.slice(1)}.` })),
    ];
  };
  return { look, list: () => { if (now() - at > 4000) look(); return items(); }, last: () => last };
}

/** Asks the helper about one of our own windows, or has it change one: `noFocus` (a click in it does not take the keyboard from the app in front). */
function windowHint(core, id, what, run = execFile) { return new Promise((done) => { const bin = helper(core).locate(); if (!bin) return done(false); run(bin, ['--window', String(id), what], { timeout: 3000 }, (e) => done(!e)); }); }
/**
 * Where the mouse is, in pixels of the screen, or null when nobody could say so yet. Electron on X11 hears of the mouse only while it is over a window of its own, so
 * the helper tells it: from the first question on, and until nobody has asked for `rest` ms.
 */
function createPointer({ core, start = spawn, rest = 10000 }) {
  let child = null; let last = null; let timer = null; let failed = 0;
  const stop = () => { clearTimeout(timer); const c = child; child = null; last = null; if (c) { try { c.stdin.end(); } catch (_) {} try { c.kill(); } catch (_) {} } };
  const begin = () => {
    if (failed > 3) return; const bin = helper(core).locate(); if (!bin) { failed = 9; return; } let part = '';
    const c = child = start(bin, ['--pointer'], { stdio: ['pipe', 'pipe', 'ignore'] }); const gone = () => { if (child === c) { failed++; child = null; last = null; } }; c.on('error', gone); c.on('close', gone); c.stdin.on('error', () => {});
    c.stdout.on('data', (d) => { if (child !== c) return; const l = (part + d).split('\n'); part = l.pop(); const t = l.filter(Boolean).pop(); if (t) { try { const p = JSON.parse(t); if (Number.isFinite(p.x) && Number.isFinite(p.y)) { last = { x: p.x, y: p.y }; failed = 0; } } catch (_) {} } });
  };
  return { at() { clearTimeout(timer); timer = setTimeout(stop, rest); if (timer.unref) timer.unref(); if (!child) begin(); return last && { ...last }; }, /** Can it be told at all? */ works: () => failed <= 3, stop };
}
/** The number X11 knows a window by. */
const idOf = (handle) => (handle && handle.length >= 4 ? handle.readUInt32LE(0) : 0);

module.exports = { cleanPaths, entry, handOver, early, unsafe, systemName, openAtLogin, keyring, keyringState, program, createAccess, windowHint, createPointer, idOf, KNOWN };
