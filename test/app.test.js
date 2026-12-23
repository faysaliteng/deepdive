'use strict';
require('./helpers/seal');
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { parse } = require('../app/lib/quick'); const keys = require('../app/lib/keys'); const claude = require('../app/lib/claude');
const { createStore } = require('../app/lib/store'); const { baseOf } = require('../src/chat-driver'); const { createService } = require('../app/lib/service');

const KEY = `sk-${'x'.repeat(20)}wxyz`; // made up
const cipher = { encrypt: (s) => Buffer.from(s).reverse().toString('base64'), decrypt: (b) => Buffer.from(b, 'base64').reverse().toString() };
const temp = () => fs.mkdtempSync(path.join(os.homedir(), 'app-'));

test('app: simple commands are understood whole or not at all', () => {
  assert.deepStrictEqual(parse('open Calculator, type 12*34, press return', 'darwin'), [{ action: 'open', app: 'Calculator' }, { action: 'type', text: '12*34' }, { action: 'key', combo: 'return' }]);
  assert.deepStrictEqual(parse('Open Notes; wait 2 s, then type "milk, eggs and bread", press primary+s.', 'win32'), [{ action: 'open', app: 'Notes' }, { action: 'wait', ms: 2000, full: true }, { action: 'type', text: 'milk, eggs and bread' }, { action: 'key', combo: 'ctrl+s' }]);
  assert.deepStrictEqual(parse('press cmd+shift+page down'), [{ action: 'key', combo: 'cmd+shift+pagedown' }]);
  assert.strictEqual(parse('scroll up a lot')[0].dy, -60); assert.strictEqual(parse('scroll down a bit')[0].dy, 5);
  for (const t of ['open Notes and write a note titled Groceries', 'open the report and fix it', 'press the blue button', 'buy milk', '', 'open Notes, tidy it up', 'open https://example.org/x']) assert.strictEqual(parse(t), null, t);
});

test('app: a key is recognised, tried without sending anything, and never repeated in an error', async () => {
  assert.strictEqual(keys.whose(KEY).backend, 'openai'); assert.strictEqual(keys.whose('AIzaSy').backend, 'gemini'); assert.strictEqual(keys.whose('sk-ant-x').other, 'Anthropic'); assert.strictEqual(keys.whose('hello').backend, '');
  let closed = 0; const good = () => ({ model: 'm', open: async () => ({ close: () => { closed++; }, sendFrame: () => assert.fail('a picture'), sendText: () => assert.fail('a text') }) });
  assert.strictEqual((await keys.testKey({ backend: 'openai', key: ` ${KEY} `, createRealtime: good })).ok, true); assert.strictEqual(closed, 1);
  const bad = (m) => () => ({ open: async () => { throw new Error(m); } });
  const r = await keys.testKey({ backend: 'openai', key: KEY, createRealtime: bad(`Incorrect API key provided: ${KEY}`) }); assert.match(r.error, /does not accept this key/);
  assert.ok(!(await keys.testKey({ backend: 'openai', key: KEY, createRealtime: bad(`odd ${KEY}`) })).error.includes(KEY));
  assert.match((await keys.testKey({ backend: 'gemini', key: 'AIza1', createRealtime: bad('closed (1011 Your prepayment credits are depleted)') })).error, /no credit left/);
});

test('app: keys and jobs rest encrypted, the window sees four characters, and without a cipher nothing private is written', () => {
  const dir = temp(); const s = createStore({ dir, cipher }); s.setKey('openai', KEY); s.save({ task: 'secret job' }); s.past({ at: 1, task: 'past job' });
  for (const f of fs.readdirSync(dir)) { const t = fs.readFileSync(path.join(dir, f), 'utf8'); assert.ok(!/sk-x|secret job|past job/.test(t), f); if (process.platform !== 'win32') assert.strictEqual(fs.statSync(path.join(dir, f)).mode & 0o77, 0, f); }
  const again = createStore({ dir, cipher }); assert.strictEqual(again.key('openai'), KEY); assert.deepStrictEqual(again.keyInfo(), { openai: { saved: true, end: 'wxyz' }, gemini: { saved: false }, service: { saved: false } }); assert.strictEqual(again.jobs().saved[0].task, 'secret job');
  again.removeKey('openai'); assert.ok(!fs.existsSync(path.join(dir, 'keys.bin')));
  const open = temp(); const o = createStore({ dir: open }); o.setKey('gemini', 'AIza1'); o.past({ task: 'x' }); assert.strictEqual(o.key('gemini'), 'AIza1'); assert.deepStrictEqual(fs.readdirSync(open), []);
  o.set({ backend: 'nobody', approvals: 'never', speed: 'fast', more: 1 }); assert.deepStrictEqual([o.settings().backend, o.settings().approvals, o.settings().speed, o.settings().more], ['openai', 'task', 'fast', undefined]);
});

test('app: the Keychain is asked only when there is something to read or to save; a no loses nothing', () => {
  const asked = []; let no = false; const c = { encrypt: (s) => { asked.push('save'); if (no) throw new Error('denied'); return cipher.encrypt(s); }, decrypt: (b) => { asked.push('read'); if (no) throw new Error('denied'); return cipher.decrypt(b); } };
  const dir = temp(); const s = createStore({ dir, cipher: c }); s.keyInfo(); s.jobs(); s.set({ speed: 'fast' }); assert.deepStrictEqual(asked, []); s.setKey('openai', KEY); s.save({ task: 'my job' }); assert.deepStrictEqual(asked, ['save', 'save']);
  no = true; const t = createStore({ dir, cipher: c }); assert.strictEqual(t.key('openai'), ''); t.setKey('gemini', 'AIza1'); assert.deepStrictEqual([t.key('gemini'), t.sealed], ['AIza1', false], 'kept until the app quits'); const again = createStore({ dir, cipher }); assert.deepStrictEqual([again.key('openai'), again.jobs().saved[0].task], [KEY, 'my job'], 'nothing was written over');
  no = false; t.save({ task: 'new job' }); assert.strictEqual(t.sealed, true); assert.strictEqual(createStore({ dir, cipher }).jobs().saved[0].task, 'new job'); assert.ok(fs.existsSync(path.join(dir, 'jobs.bin.unread')), 'the old one is still there');
});

test('app: Claude gets one more tool, keeps its other settings and a copy of the old file; a broken file is left alone', () => {
  const file = path.join(temp(), 'claude.json'); const entry = { command: '/a b/Deepdive', args: ['/x/deepdive.js', 'mcp'], env: { ELECTRON_RUN_AS_NODE: '1' } };
  fs.writeFileSync(file, JSON.stringify({ theme: 'dark', mcpServers: { other: { command: 'x' } } }));
  claude.connect(entry, file); let c = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepStrictEqual(c, { theme: 'dark', mcpServers: { other: { command: 'x' }, deepdive: entry } }); assert.ok(!fs.readFileSync(`${file}.before-deepdive`, 'utf8').includes('deepdive'));
  assert.strictEqual(claude.status(entry, file).current, true); assert.strictEqual(claude.status({ ...entry, command: '/new' }, file).current, false);
  claude.disconnect(file); c = JSON.parse(fs.readFileSync(file, 'utf8')); assert.deepStrictEqual(c, { theme: 'dark', mcpServers: { other: { command: 'x' } } });
  fs.writeFileSync(file, '{ broken'); assert.throws(() => claude.connect(entry, file), /left as it is/); assert.strictEqual(fs.readFileSync(file, 'utf8'), '{ broken'); assert.strictEqual(claude.status(entry, file).broken, true);
  assert.strictEqual(claude.commandLine(entry, 'darwin'), "claude mcp add --scope user deepdive --env ELECTRON_RUN_AS_NODE=1 -- '/a b/Deepdive' '/x/deepdive.js' 'mcp'");
});

function setup({ on = true, answer = null, chat = null } = {}) {
  const x = { events: [], calls: [], runs: [], stops: [], made: [], away: 0, back: 0 };
  x.store = createStore({ dir: temp(), cipher });
  const core = {
    createRealtime: (o) => ({ ...o, model: o.model || 'usual', available: () => true, open: async () => { if (/bad/.test(o.apiKey)) throw new Error('invalid api key'); return { close() {} }; } }),
    createAgent: (o) => { x.made.push(o); return { native: { ping: async () => ({ version: 1 }) }, see: async () => ({ snapshot: { app: { name: 'Notes' }, elements: [1, 2] } }), run: async (r) => { x.runs.push({ ...r, backend: o.realtime().backend }); o.emit({ kind: 'started', task: r.task }); o.emit({ kind: 'frame' }); const end = await new Promise((res) => { x.finish = res; }); o.emit({ kind: 'ended', ...end }); return end; }, stop: (why) => { x.stops.push(why); x.finish({ status: 'stopped', message: 'stopped' }); }, steer: (t) => ({ ok: true, t }), resume: () => true, close: async () => {} }; },
  };
  if (chat) Object.assign(core, { baseOf, createChatDriver: (o) => { baseOf(o.baseUrl); const d = { o, name: new URL(o.baseUrl).hostname, model: o.model, busy: () => !!d.end, warm() {}, close() {}, stop: () => { d.end({ status: 'stopped', message: 'You stopped it.' }); }, steer: (t) => { x.word = t; return { ok: true }; }, test: async () => chat(o), run: ({ task, onEvent }) => new Promise((res) => { x.chat = d; onEvent({ kind: 'started', task }); d.end = (e) => { d.end = null; onEvent({ kind: 'ended', ...e }); res(e); }; }) }; x.chat = x.chat || d; return d; } });
  const tools = { createBadge: () => ({ hide() {} }), createSign: (_b, f) => ({ hud: {}, emit: f }), askWithDialog: async () => false,
    createDeepdiveTools: () => ({ call: async (name, a) => { x.calls.push([name, a]); return (answer && answer(name, a)) || { content: [{ type: 'text', text: 'Done. Picture 3, 1000×600 pixels.' }] }; }, close: async () => {} }) };
  x.service = createService({ core, tools, store: x.store, cipher, dir: temp(), emit: (e) => x.events.push(e), away: async () => { x.away++; }, back: () => { x.back++; }, access: { list: () => [{ id: 'screen', name: 'Screen Recording', needed: true, on, why: 'why' }], open() {} }, entry: { command: 'c', args: [], env: {} }, claudeFile: path.join(temp(), 'c.json') });
  return x;
}
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(f()); };

test('app: a job needs a key and access; the engine runs it, the windows step aside, and it lands in the history', async () => {
  const x = setup(); const c = x.service.call;
  assert.strictEqual((await c('run', { task: 'tidy my desktop' })).needsKey, true); assert.strictEqual((await c('saveKey', { key: 'sk-bad' })).ok, false); assert.strictEqual(x.store.keyInfo().openai.saved, false);
  assert.strictEqual((await c('saveKey', { key: KEY })).ok, true);
  assert.strictEqual((await c('run', { task: 'tidy my desktop' })).ok, true); await until(() => x.runs.length);
  assert.match((await c('run', { task: 'another' })).error, /already working/); assert.deepStrictEqual([x.runs[0].task, x.runs[0].mode, x.runs[0].backend], ['tidy my desktop', 'drive', 'openai']);
  x.finish({ status: 'done', message: 'Tidy.', actions: 4, ms: 900 }); await until(() => !x.service.busy());
  assert.deepStrictEqual(x.events.map((e) => e.kind), ['started', 'ended', 'idle']); assert.strictEqual(x.away, 1); assert.strictEqual(x.back, 1); assert.strictEqual(x.store.jobs().past[0].message, 'Tidy.');
  await c('run', { task: 'again please' }); await until(() => x.runs.length === 2); await c('stop'); await until(() => !x.service.busy()); assert.strictEqual(x.store.jobs().past[0].status, 'stopped');
  await c('set', { approvals: 'ask' }); await c('run', { task: 'with questions' }); await until(() => x.runs.length === 3); assert.strictEqual(x.made[1].approvals, 'ask'); await c('stop');
  assert.ok(!JSON.stringify(await c('state')).includes(KEY)); assert.strictEqual((await c('constructor')).ok, false);
  assert.strictEqual((await setup({ on: false }).service.call('run', { task: 'scroll down' })).needsAccess, true);
});

test('app: simple commands run without a key through the tools Claude uses; a refusal ends them', async () => {
  const x = setup(); assert.strictEqual((await x.service.call('run', { task: 'open Calculator, scroll down, press return' })).quick, true); await until(() => !x.service.busy());
  assert.deepStrictEqual(x.calls.map((c) => [c[0].slice(9), c[1] && c[1].action]), [['start', undefined], ['step', 'open'], ['step', 'scroll'], ['step', 'key'], ['finish', undefined]]);
  assert.deepStrictEqual([x.calls[2][1].x, x.calls[2][1].y], [500, 300]); assert.strictEqual(x.store.jobs().past[0].status, 'done'); assert.strictEqual(x.runs.length, 0);
  const y = setup({ answer: (n, a) => (a && a.action === 'open' ? { isError: true, content: [{ type: 'text', text: 'Not done: no app named "Nope". Picture 2, 10×10 pixels.' }] } : null) });
  await y.service.call('run', { task: 'open Nope, press return' }); await until(() => !y.service.busy());
  assert.deepStrictEqual([y.store.jobs().past[0].status, y.store.jobs().past[0].message], ['failed', 'no app named "Nope".']); assert.ok(!y.calls.some((c) => c[1] && c[1].action === 'key'));
});

test('app: the check says what works, and the windows cannot run scripts from elsewhere', async () => {
  const x = setup(); x.store.setKey('openai', KEY); const list = await x.service.call('check'); assert.deepStrictEqual(list.map((l) => l.ok), [true, true, true, true]); assert.match(list[2].note, /2 controls in Notes/);
  const dir = path.join(__dirname, '..', 'app');
  for (const f of ['index.html', 'bar.html']) { const t = fs.readFileSync(path.join(dir, 'ui', f), 'utf8'); assert.match(t, /default-src 'none'; script-src 'self'/); assert.ok(!/<script(?! src="(app|bar)\.js")|\son\w+=/.test(t), f); }
  for (const f of ['ui/app.js', 'ui/bar.js']) assert.ok(!/innerHTML|insertAdjacentHTML|eval\(/.test(fs.readFileSync(path.join(dir, f), 'utf8')), f);
  const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8'); assert.match(main, /contextIsolation: true, nodeIntegration: false, sandbox: true/); assert.ok(!/createServer|\.listen\(/.test(main));
});

test('app: another AI service: address, key and model are tried and saved as one, and the key never goes to another address', async () => {
  const seen = []; const x = setup({ chat: (o) => { seen.push([o.baseUrl, o.apiKey, o.model]); if (o.model === 'blind') throw new Error('This model does not see pictures, so it cannot work a computer. Choose one with vision.'); if (/wrong/.test(o.apiKey)) throw new Error('401 invalid api key'); return { ok: true, model: o.model, ms: 5 }; } }); const c = (op, p) => x.service.call(op, p); const url = 'https://ai.example/v1';
  assert.match((await c('saveService', { url, key: KEY, model: 'blind' })).error, /does not see pictures/); assert.match((await c('saveService', { url, key: 'wrong', model: 'm' })).error, /ai\.example does not accept this key/); assert.match((await c('saveService', { url: 'http://ai.example', key: KEY, model: 'm' })).error, /https/); assert.match((await c('saveService', { url, key: KEY, model: ' ' })).error, /Choose a model/);
  assert.deepStrictEqual([x.store.key('service'), x.store.settings().serviceUrl, (await c('state')).who], ['', '', ''], 'nothing of a bad one is kept'); const r = await c('saveService', { url: `${url}/chat/completions`, key: KEY, model: 'm' }); assert.deepStrictEqual([r.ok, r.name], [true, 'ai.example']);
  let s = await c('state'); assert.deepStrictEqual([s.who, s.service, s.settings.serviceUrl, s.keys.service], ['service', { name: 'ai.example', model: 'm' }, url, { saved: true, end: 'wxyz' }]); assert.ok(!JSON.stringify(s).includes(KEY));
  await c('set', { serviceUrl: 'https://evil.example/v1' }); assert.strictEqual(x.store.settings().serviceUrl, url, 'the address alone cannot be changed'); seen.length = 0; await c('saveService', { url, model: 'm2' }); await c('saveService', { url: 'https://evil.example/v1', model: 'blind' }); assert.deepStrictEqual(seen, [[url, KEY, 'm2'], ['https://evil.example/v1', '', 'blind']]);
  await c('run', { task: 'tidy my desktop' }); await until(() => x.chat.end); assert.ok((await c('steer', { text: 'the files too' })).ok); assert.strictEqual(x.word, 'the files too'); x.chat.end({ status: 'done', message: 'Tidy.', actions: 2 }); await until(() => !x.service.busy()); assert.deepStrictEqual([x.store.jobs().past[0].status, x.store.jobs().past[0].by, x.runs.length], ['done', 'service', 0]);
  await c('run', { task: 'tidy it again' }); await until(() => x.chat.end); await c('stop'); await until(() => !x.service.busy()); assert.strictEqual(x.store.jobs().past[0].status, 'stopped'); await c('run', { task: 'once more, please' }); await until(() => x.chat.end); x.chat.end({ status: 'failed', message: 'ai.example: 402 no credit', code: 'live_error' }); await until(() => !x.service.busy()); assert.strictEqual(x.events.filter((e) => e.kind === 'ended').pop().message, 'The ai.example account has no credit left.');
  await c('saveService', { url: 'http://localhost:11434/v1', model: 'local' }); assert.deepStrictEqual([x.store.key('service'), (await c('state')).who], ['', 'service'], 'a new address has no key until it gets its own'); await c('removeService'); s = await c('state'); assert.deepStrictEqual([s.who, s.service, s.settings.serviceUrl], ['', null, '']);
});

test('app: the bar grows with a long answer, so that the question at its end is seen', () => {
  const dir = path.join(__dirname, '..', 'app'); const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  assert.match(read('ui/bar.js'), /ResizeObserver\(\(\) => api\.call\('fit'/); assert.match(read('main.js'), /op === 'fit'.*payload && payload\.height.*bar\.setBounds/); assert.match(read('ui/style.css'), /#bar p \{[^}]*overflow: auto/);
});
