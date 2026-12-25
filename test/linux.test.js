'use strict';
/** SwoopDive on Linux, without a desktop: what is said, kept, asked and started there. What needs a screen is in linux-live.js. */
const { test } = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { EventEmitter } = require('events'); const { PassThrough } = require('stream');
const ROOT = path.join(__dirname, '..'); const L = require('../app/lib/linux'); const H = require('../src/linux-helper'); const N = require('../src/native');
/** A started program that is none: what is written to its output comes out of `stdout`, and it notes that it was ended. */
const program = () => { const p = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stdin: new PassThrough(), killed: 0, kill() { p.killed++; } }); return p; }; const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const withHelper = async (fn) => { const was = process.env.AKRON_COMPUTER_HELPER; process.env.AKRON_COMPUTER_HELPER = __filename; try { return await fn(__filename); } finally { if (was === undefined) delete process.env.AKRON_COMPUTER_HELPER; else process.env.AKRON_COMPUTER_HELPER = was; } };

test('linux: the helper is found by hand, in the app, in the package, and nowhere else; the check tells what it says, and what is wrong when it says nothing', async () => {
  const has = (...l) => (p) => l.includes(p); const built = path.join('/pkg', 'build', H.DIR, 'arm64', H.NAME);
  assert.strictEqual(H.locate({ env: { AKRON_COMPUTER_HELPER: '/my/own' }, resourcesPath: '/app', arch: 'arm64', here: '/pkg', exists: () => true }), '/my/own'); assert.strictEqual(H.locate({ env: {}, resourcesPath: '/app', arch: 'arm64', here: '/pkg', exists: () => true }), path.join('/app', H.DIR, H.NAME));
  assert.strictEqual(H.locate({ env: {}, resourcesPath: '/app', arch: 'arm64', here: '/pkg', exists: has(built) }), built); assert.strictEqual(H.locate({ env: {}, resourcesPath: '', arch: 'x64', here: '/pkg', exists: has(built) }), null); assert.strictEqual(H.locate({ env: { AKRON_COMPUTER_HELPER: 'off' }, exists: () => true }), null);
  const said = (o) => H.check({ bin: '/h', run: (_b, args, _o, cb) => { assert.deepStrictEqual(args, ['--check']); cb(null, typeof o === 'string' ? o : JSON.stringify(o)); } });
  assert.deepStrictEqual(await said({ ok: true, session: 'x11', works: true, composited: true, missing: [] }), { session: 'x11', note: '', missing: [], composited: true, works: true }); assert.strictEqual((await said({ ok: true, session: 'wayland', works: false, note: 'no' })).works, false);
  assert.match((await said('nonsense')).note, /did not start/); assert.match((await H.check({ bin: null })).note, /is missing/);
});

test('linux: on Wayland, and without a desktop, the page "Access" says in words that nothing works there; what is missing stands there with the line that brings it', async () => {
  const page = async (r, argv = []) => { const a = L.createAccess({ core: ROOT, linux: { check: async () => r }, argv }); await a.look(); return a.list(); }; const way = fs.readFileSync(path.join(ROOT, 'native', H.DIR, 'helper', 'wayland.go'), 'utf8');
  const [no] = await page({ session: 'wayland', works: false, note: 'This desktop runs on Wayland, and so on.', missing: [] }); assert.deepStrictEqual([no.on, no.needed, no.why], [false, true, 'This desktop runs on Wayland, and so on.']); assert.match(way, /cannot see the screen or use the mouse and keyboard yet\. It needs a session with X11/);
  const [none] = await page({ session: 'none', works: false, note: 'There is no desktop to work on.', missing: [] }); assert.deepStrictEqual([none.on, none.needed], [false, true]);
  const l = await page({ session: 'x11', works: true, note: '', missing: [{ what: 'a program that asks questions', why: 'the answer is always no', fix: 'sudo apt install zenity' }] }, ['--no-sandbox']); assert.deepStrictEqual(l.map((x) => [x.id, x.on, x.needed]), [['desktop', true, false], ['sandbox', false, false], ['missing-0', false, false]]); assert.match(l[0].why, /accessibility service of the desktop, and leaves it on/); assert.deepStrictEqual([l[2].how, l[2].line, l[2].why], ['line', 'sudo apt install zenity', 'The answer is always no.']);
});

test('linux: a job on Wayland ends with the reason, and does not blame the app that did not open', async () => {
  const note = 'This desktop runs on Wayland, and there SwoopDive cannot do anything.'; const no = async () => { throw Object.assign(new Error(note), { code: 'wayland' }); }; const native = { platform: 'linux', available: () => true, status: () => ({}), ping: async () => ({ ok: true, note }), watchStart: no, watchStatus: no, watchStop: async () => ({}), frame: no, tree: no, node: no, hit: no, front: no, open: no, activate: no, activity: async () => ({}), stop() {} };
  const { createSwoopDiveTools } = require('../src/mcp'); for (const app of ['Text Editor', undefined]) { const tools = createSwoopDiveTools({ createAgent: require('..').createAgent, agentOptions: { native, badge: null } }); const r = await tools.call('swoopdive_start', { task: 'write a note', app, steps: [{ action: 'type', text: 'x' }] }); const t = r.content.map((c) => c.text || '').join(' '); assert.ok(r.isError); assert.ok(t.includes(note), t); assert.doesNotMatch(t, /did not open/); await tools.call('swoopdive_stop', {}); }
});

test('linux: a text for many lines is a text area, and a password field stays one whatever it is called', () => {
  const r = N.normalizeTree({ nodes: [{ role: 'text', multi: true }, { role: 'text' }, { role: 'entry', multi: true }, { role: 'text', subrole: 'AXSecureTextField' }], focus: { role: 'text', multi: true } }, N.atspiRole); assert.deepStrictEqual(r.nodes.map((n) => n.role), ['AXTextArea', 'AXTextField', 'AXTextArea', 'AXSecureTextField']); assert.strictEqual(r.focus.role, 'AXTextArea');
  assert.strictEqual(N.normalizeTree({ nodes: [], focus: { role: 'text', secure: true, multi: true } }, N.atspiRole).focus.role, 'AXSecureTextField');
});

test('linux: passwords go into the keyring over the input of the helper, never into its arguments; without a keyring the reason comes back', () => withHelper(async (bin) => {
  const { storeFor } = require('../src/vault'); const kept = new Map(); const calls = []; const run = async (file, args, input) => { calls.push([file, ...args]); assert.ok(!args.join(' ').includes('hunter')); const q = JSON.parse(input); const k = `${q.service}|${q.account}`; if (q.do === 'put') kept.set(k, q.secret); if (q.do === 'get') return JSON.stringify(kept.has(k) ? { ok: true, secret: Buffer.from(kept.get(k)).toString('base64') } : { ok: false, error: 'nothing is kept there' }); if (q.do === 'drop') kept.delete(k); return '{"ok":true}'; };
  const s = storeFor({ platform: 'linux', run }); const e = { site: 'shop.test', user: 'sam' }; await s.put(e, 'hunter2 \u00fc'); assert.strictEqual(await s.get(e), 'hunter2 \u00fc'); await s.drop(e); await assert.rejects(() => s.get(e), /nothing is kept there/); assert.deepStrictEqual([...new Set(calls.map(String))], [`${bin},--secret`]);
  await assert.rejects(() => storeFor({ platform: 'linux', run: async () => '{"ok":false,"error":"no keyring answers on this desktop"}' }).put(e, 'x'), /no keyring answers/);
}));

test('linux: a yes in the approval window is only a click on "Allow"; without zenity it is asked with kdialog, and without both it is a no', async () => {
  const { askWithDialog } = require('../src/dialog'); const asked = []; const answers = (map) => (cmd, args) => { asked.push([cmd, args]); const p = program(); const a = map[cmd]; setImmediate(() => { if (!a) return p.emit('error', new Error('ENOENT')); p.stdout.write(a[1]); setImmediate(() => p.emit('close', a[0])); }); return p; }; const ask = (map) => askWithDialog({ title: 'T', lines: ['Send <this> & that?', 'C:\\new'] }, { platform: 'linux', run: answers(map) });
  assert.strictEqual(await ask({ zenity: [1, 'Allow\n'] }), true); assert.strictEqual(await ask({ zenity: [1, 'No\n'] }), false); assert.strictEqual(await ask({ zenity: [1, ''] }), false); assert.strictEqual(await ask({ zenity: [0, 'Allow'] }), false); assert.strictEqual(await ask({ zenity: [5, ''] }), false); // Escape, a changed program, the time
  assert.ok(asked[0][1].includes('--no-markup')); assert.ok(asked[0][1].some((x) => x === '--text=Send <this> & that?\nC:\\\\new')); assert.ok(!asked.some((a) => a[0] === 'kdialog')); assert.strictEqual(await ask({ kdialog: [0, ''] }), true); assert.strictEqual(await ask({ kdialog: [2, ''] }), false); assert.ok(asked[asked.length - 1][1].includes('Send &lt;this> &amp; that?<br>C:\\new')); assert.strictEqual(await ask({}), false);
});

test('linux: password managers are known by their Linux names, and their windows are named to the helper so that no picture shows them', async () => {
  const { createManagers } = require('../src/managers'); const m = createManagers({ platform: 'linux' }); const got = []; const native = m.wrap({ watchStart: async (a) => { got.push(a); return {}; } }); await native.watchStart({ fps: 15 }); for (const n of ['keepassxc', 'bitwarden', 'org.gnome.seahorse.application']) assert.ok(got[0].hide.includes(n), n);
  assert.deepStrictEqual(['KeePassXC', 'org.keepassxc.KeePassXC', 'firefox', 'gnome-text-editor'].map((bundleId) => m.of({ bundleId })), ['KeePassXC', 'KeePassXC', '', '']);
});

test('linux: starting with the desktop is a file in its autostart folder, for an AppImage with the file itself, and it goes away again', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-linux-')); try {
    const f = L.openAtLogin(true, { home, env: {}, exec: '/opt/My Apps/Swoop$100%.AppImage' }); assert.strictEqual(f, path.join(home, '.config', 'autostart', 'swoopdive.desktop')); const t = fs.readFileSync(f, 'utf8'); assert.match(t, /^\[Desktop Entry\]\nType=Application\nName=SwoopDive\n/); assert.ok(t.includes('\nExec="/opt/My Apps/Swoop\\\\$100%%.AppImage" --hidden\n'), t); assert.strictEqual(L.openAtLogin(false, { home, env: {} }), f); assert.ok(!fs.existsSync(f)); L.openAtLogin(false, { home, env: {} });
    assert.strictEqual(L.openAtLogin(false, { home, env: { XDG_CONFIG_HOME: '/else' } }), path.join('/else', 'autostart', 'swoopdive.desktop'));
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('linux: before the window comes: the paths of an AppImage are taken out, a keyring is named to Electron where it would not look for one, and on Wayland the app takes the X11 layer', () => {
  const env = { APPDIR: '/tmp/.mount_x', PATH: '/tmp/.mount_x:/tmp/.mount_x/usr/bin:/usr/bin', LD_LIBRARY_PATH: '/tmp/.mount_x/usr/lib' }; L.cleanPaths(env); assert.deepStrictEqual([env.PATH, env.LD_LIBRARY_PATH], ['/usr/bin', undefined]);
  const run = (o) => { const set = []; const app = { commandLine: { hasSwitch: () => false, appendSwitch: (...a) => set.push(a) } }; return [L.early(app, { platform: 'linux', argv: ['swoopdive', '--hidden'], image: '', keyring: () => true, ...o }), set]; };
  assert.deepStrictEqual(run({ env: { XDG_CURRENT_DESKTOP: 'openbox', DISPLAY: ':0' } }), [null, [['password-store', 'gnome-libsecret']]]); assert.deepStrictEqual(run({ env: { XDG_CURRENT_DESKTOP: 'ubuntu:GNOME', DISPLAY: ':0' } }), [null, []]); assert.deepStrictEqual(run({ env: { XDG_CURRENT_DESKTOP: 'openbox', DISPLAY: ':0' }, keyring: () => false })[1], []);
  assert.deepStrictEqual(run({ env: { XDG_CURRENT_DESKTOP: 'GNOME', DISPLAY: ':0', WAYLAND_DISPLAY: 'wayland-0' } })[0], { args: ['--hidden', '--ozone-platform=x11'] }); assert.strictEqual(run({ env: { XDG_CURRENT_DESKTOP: 'GNOME', DISPLAY: ':0', WAYLAND_DISPLAY: 'wayland-0' }, argv: ['swoopdive', '--ozone-platform=x11'] })[0], null); assert.strictEqual(L.early({}, { platform: 'darwin' }), null);
});

test('linux: a store that everybody can read counts as none, and the sentence says so', () => {
  const s = (backend, on = true) => L.unsafe({ isEncryptionAvailable: () => on, getSelectedStorageBackend: () => backend }); assert.strictEqual(s('gnome_libsecret'), ''); assert.strictEqual(s('kwallet6'), ''); for (const t of [s('basic_text'), s('unknown'), s('gnome_libsecret', false), L.unsafe({})]) assert.match(t, /no keyring that answers .* nothing secret is written to the disk/);
});

test('linux: where the mouse is comes from the helper, from the first question on; it is let go of when nobody asks, and after four starts in vain nobody tries again', () => withHelper(async () => {
  const made = []; const p = L.createPointer({ core: ROOT, rest: 40, start: (_bin, args) => { assert.deepStrictEqual(args, ['--pointer']); const c = program(); made.push(c); return c; } }); assert.strictEqual(p.at(), null); assert.strictEqual(made.length, 1); made[0].stdout.write('{"x":5,"y":6}\n{"x":7,"'); await tick(); assert.deepStrictEqual(p.at(), { x: 5, y: 6 }); made[0].stdout.write('y":8}\nrubbish\n'); await tick(); assert.deepStrictEqual(p.at(), { x: 5, y: 6 }); made[0].stdout.write('{"x":9,"y":1}\n'); await tick(); assert.deepStrictEqual(p.at(), { x: 9, y: 1 });
  await tick(90); assert.strictEqual(made[0].killed, 1); assert.strictEqual(p.at(), null); assert.strictEqual(made.length, 2); for (let i = 1; i < 5; i++) { assert.ok(p.works()); (made[i] || made[made.length - 1]).emit('close', 1); p.at(); } assert.strictEqual(p.works(), false); const n = made.length; p.at(); assert.strictEqual(made.length, n); p.stop();
}));

test('linux: the app is packed as AppImage and .deb for both processors, with the helper of its own processor and with what it needs', () => {
  const b = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'package.json'), 'utf8')).build; assert.deepStrictEqual(b.linux.target.map((t) => [t.target, ...t.arch]), [['AppImage', 'x64', 'arm64'], ['deb', 'x64', 'arm64']]); assert.deepStrictEqual(b.linux.extraResources, [{ from: '../build/computer-helper-linux/${arch}', to: H.DIR }]); assert.ok(b.linux.executableArgs.includes('--ozone-platform=x11')); assert.strictEqual(b.linux.desktop.entry.StartupWMClass, b.linux.executableName);
  assert.ok(b.deb.depends.some((d) => /libsecret/.test(d))); assert.ok(b.deb.recommends.some((d) => /at-spi2-core/.test(d))); const y = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'app.yml'), 'utf8'); for (const w of ['ubuntu-24.04-arm', 'dist-app/*.AppImage', 'dist-app/*.deb', 'test/linux-starts.sh']) assert.ok(y.includes(w), w);
});
