'use strict';
require('./helpers/seal');
/** The settings "One window only" and "Which screen" in the app: what there is to choose from, what is kept, and what an AI is no longer told while one window only is open to it. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const real = require('..'); const { createChoice } = require('../src/choice'); const { createReach } = require('../app/lib/reach'); const { createStore } = require('../app/lib/store'); const { createService } = require('../app/lib/service');
const temp = () => fs.mkdtempSync(path.join(os.homedir(), 'reach-')); const rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const cipher = { encrypt: (s) => Buffer.from(s).toString('hex'), decrypt: (s) => Buffer.from(s, 'hex').toString() };
const W = (id, app, bundle, title) => ({ id, pid: id * 10, began: 5, app, bundle, title, x: 0, y: 0, w: 800, h: 600 });
const OPEN = [W(1, 'Safari', 'com.apple.Safari', 'Orders'), W(2, 'Terminal', 'com.apple.Terminal', 'zsh'), W(3, '1Password', 'com.1password.1password', 'Vault of Ana'), W(4, 'Notes', 'com.apple.Notes', 'List')];
const A = { key: 'A', name: 'Built-in', main: true, x: 0, y: 0, w: 1440, h: 900, scale: 2 }; const B = { key: 'B', name: 'Desk', x: -1920, y: 0, w: 1920, h: 1080, scale: 1 };

function reach({ platform = 'darwin', open = OPEN, screens = [A], managers = () => true } = {}) {
  const s = { open, screens, is: 'there', asked: [], events: [] }; s.choice = createChoice({ file: path.join(temp(), 'c.json'), keepMs: 0 });
  const native = { windows: async (a) => { s.asked.push(a); return { ok: true, windows: s.open, is: a.is ? s.is : undefined }; }, screens: async () => ({ ok: true, screens: s.screens }) };
  s.reach = createReach({ core: real, platform, native, pid: 77, managers, choice: s.choice, emit: (e) => s.events.push(e) }); s.look = () => s.reach.press({}); return s;
}
test('the list: open windows of programs, without a Terminal and without what is hidden from the AI', async () => {
  const s = reach(); const r = await s.look(); assert.deepStrictEqual(r.windows.map((w) => w.app), ['Safari', 'Notes']); assert.deepStrictEqual([r.offered, r.on, r.window, r.gone, r.screen], [true, false, null, false, '']); assert.deepStrictEqual(s.asked[0].not, [77], 'nor the windows of SwoopDive');
  assert.deepStrictEqual((await reach({ managers: () => false }).look()).windows.map((w) => w.app), ['Safari', '1Password', 'Notes'], 'the tick for password managers counts here too');
});
test('switched on, nothing is open to the AI before a window is chosen; then that one, until it is switched off', async () => {
  const s = reach(); assert.strictEqual(s.reach.alone(), false); await s.reach.press({ action: 'window', on: true }); assert.strictEqual(s.reach.alone(), true); let r = await s.look(); assert.deepStrictEqual([r.on, r.window, r.gone], [true, null, true]);
  assert.deepStrictEqual(await s.reach.press({ action: 'window', id: 4 }), { ok: true }); r = await s.look(); assert.deepStrictEqual([r.on, r.window, r.gone], [true, { id: 4, pid: 40, app: 'Notes', title: 'List' }, false]); assert.strictEqual(s.choice.read().window.began, 5); assert.ok(s.events.length >= 2);
  s.is = 'gone'; assert.strictEqual((await s.look()).gone, true, 'closed: the settings say so'); assert.strictEqual(s.reach.alone(), true, 'and it stays on'); await s.reach.press({ action: 'window', on: false }); assert.strictEqual(s.reach.alone(), false);
  assert.strictEqual((await s.reach.press({ action: 'window', id: 2 })).ok, false, 'a Terminal cannot be chosen'); assert.strictEqual((await s.reach.press({ action: 'window', id: 99 })).ok, false); assert.strictEqual((await s.reach.press({ action: 'toString' })).ok, false); assert.strictEqual(s.reach.alone(), false);
});
test('where the promise cannot be kept the switch is not offered, and the lists do without a helper that fails', async () => {
  for (const platform of ['win32', 'linux']) { const s = reach({ platform }); const r = await s.look(); assert.deepStrictEqual([r.offered, r.windows], [false, []], platform); assert.strictEqual((await s.reach.press({ action: 'window', id: 1 })).ok, false); assert.strictEqual(s.reach.alone(), false); }
  const s = reach(); s.reach = createReach({ core: real, platform: 'darwin', native: { windows: async () => { throw new Error('no'); }, screens: async () => { throw new Error('no'); } }, choice: s.choice }); const r = await s.look(); assert.deepStrictEqual([r.ok, r.windows, r.screens], [true, [], []]);
});
test('the screens: by name and place, one of them or automatic', async () => {
  const s = reach({ screens: [A, B] }); let r = await s.look(); assert.deepStrictEqual(r.screens, [{ key: 'A', label: 'Built-in (main screen)' }, { key: 'B', label: 'Desk (left)' }]); await s.reach.press({ action: 'screen', key: 'B' }); assert.deepStrictEqual(s.choice.read().screen, { key: 'B', name: 'Desk' }); r = await s.look(); assert.strictEqual(r.screen, 'B');
  await s.reach.press({ action: 'screen', key: '' }); assert.strictEqual(s.choice.read().screen, null); assert.strictEqual((await s.reach.press({ action: 'screen', key: 'Z' })).ok, false); s.choice.write({ window: { id: 1 }, screen: { key: 'B', name: 'Desk' } }); s.reach.reset(); assert.deepStrictEqual(s.choice.read(), { window: null, screen: null });
});

/** The app without windows; Claude Code is made up and only writes down what it is given. */
function desk({ alone }) {
  const x = { runs: [] }; const dir = temp(); x.store = createStore({ dir, cipher }); let end = null; let on = null; x.alone = alone; const core = { secrets: require('../src/secrets'), memory: require('../src/memory'), gate: { isBrowser: () => false }, createAgent: () => ({ native: {}, close: async () => {} }),
    createClaudeDriver: (o1) => ({ installed: () => true, here: () => true, warm() {}, close() {}, busy: () => !!end, steer: () => ({ ok: true }), stop: () => true, run: (o) => { o1.tools(); x.runs.push({ context: o.context, memory: o.memory, hint: o.before() }); on = o.onEvent; on({ kind: 'started', task: o.task }); return new Promise((r) => { end = r; }); } }) };
  x.finish = (e) => { const f = end; end = null; const r = { actions: 2, ms: 900, status: 'done', message: 'Done.', ...e }; on({ kind: 'ended', ...r }); f(r); };
  const tools = { createBadge: () => ({ hide() {} }), createSign: () => ({ hud: {} }), askWithDialog: async () => false, createSwoopDiveTools: () => ({ call: async () => ({ content: [{ type: 'text', text: 'Done. Picture 1, 100×100 pixels.' }] }), close: async () => {} }) };
  x.service = createService({ core, tools, store: x.store, cipher: null, dir, platform: 'darwin', browserMs: 20, installed: async () => true, reach: { alone: () => x.alone, press: async (p) => ({ ok: true, got: p }), reset() {} }, emit() {}, access: { list: () => [], open() {} }, entry: { command: 'c', args: [], env: {} }, claudeFile: path.join(dir, 'c.json') });
  x.job = async (t, e) => { const n = x.runs.length; const r = await x.service.say(t); assert.ok(r.ok, r.error); while (x.runs.length === n) await rest(2); x.finish(e); for (let i = 0; i < 400 && x.service.busy(); i++) await rest(3); return x.runs[n]; }; return x;
}
test('while one window only is open to it, the AI is told nothing of earlier jobs, of the memory or of known ways', async () => {
  const x = desk({ alone: false }); await x.service.say('Remember that I sign my mails with Best, Sam.'); const way = Array.from({ length: 4 }, (_, i) => ({ action: 'click', name: `B${i}` })); await x.job('export the sales report of Lamberti', { way, message: 'It is on the desktop.' });
  const before = await x.job('export the sales report of Lamberti', {}); assert.match(before.context, /Lamberti/); assert.match(before.memory.told, /Best, Sam/); assert.strictEqual(before.hint.length, 1);
  x.alone = true; const now = await x.job('export the costs report', {}); assert.doesNotMatch(String(now.context), /Lamberti|desktop|From your history|Your talk with the user/); assert.strictEqual(now.memory, null); assert.deepStrictEqual(now.hint, []);
  x.alone = false; assert.match((await x.job('export the sales report of Lamberti', {})).context, /Lamberti/, 'switched off, all of it is there again');
});
test('the page asks through one operation of the service', async () => { const x = desk({ alone: false }); assert.deepStrictEqual(await x.service.call('reach', { action: 'look' }), { ok: true, got: { action: 'look' } }); });
