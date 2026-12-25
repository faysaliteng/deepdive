'use strict';
require('./helpers/seal');
/** The files on the bar, the box and the window: from the drop to the job, to the next jobs, to the history, and gone with it. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const files = require('../src/files'); const { createStore } = require('../app/lib/store'); const { createService } = require('../app/lib/service'); const { createFiles } = require('../app/lib/files'); const WIN = process.platform === 'win32';
const cipher = { encrypt: (s) => Buffer.from(s).reverse().toString('base64'), decrypt: (b) => Buffer.from(b, 'base64').reverse().toString() };
const temp = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'app-files-'))); const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms)); const until = async (f) => { for (let i = 0; i < 300 && !f(); i++) await tick(); assert.ok(f()); };
const png = (w = 8, h = 4, more = '') => { const b = Buffer.alloc(40 + more.length); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); b.write(more, 40); return b; };
const peek = async (f) => { await tick(1); return f.kind === 'picture' ? { pictures: [{ mimeType: 'image/jpeg', data: Buffer.from(`P:${f.name}`).toString('base64') }], thumb: 'data:image/png;base64,QQ==', width: 8, height: 4 } : null; };

/** The service with a made-up Claude on it; `runs` are the jobs that reached it. */
function app({ dir = temp(), slow = null, sees = null } = {}) {
  const x = { dir, events: [], runs: [], told: [], made: null, store: createStore({ dir, cipher }) }; const place = temp(); x.put = (n, d = png()) => { const p = path.join(place, n); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, d); return p; };
  const driver = { installed: () => true, here: () => true, busy: () => !!x.end, warm() {}, close() {}, stop: () => x.end && x.end({ status: 'stopped', message: 'You stopped it.' }), steer: (t, pictures) => { x.told.push([t, pictures]); return { ok: true }; }, run: (o) => new Promise((res) => { x.toolsOf(); x.runs.push(o); o.onEvent({ kind: 'started', task: o.task }); x.end = (e = { status: 'done', message: 'Good.', actions: 1 }) => { x.end = null; o.onEvent({ kind: 'ended', ...e }); res(e); }; }) };
  const core = { files, secrets: require('../src/secrets'), services: require('../src/services'), createClaudeDriver: (o) => { x.toolsOf = o.tools; return driver; }, createCliLines: (o) => { x.toolsOf = o.tools; return driver; }, AGENTS: { grok: 'Grok' }, findAgent: () => '/x/grok', agentModels: async () => [], createAgent: (o) => { x.made = o; return {}; }, createRealtime: () => ({ available: () => true }) };
  const tools = { createBadge: () => ({ hide() {} }), createSign: (_b, f) => ({ hud: {}, emit: f }), askWithDialog: async () => false, createSwoopDiveTools: (o) => { x.hands = o.createAgent({}); return { call: async () => ({ content: [] }), warm() {}, close: async () => {} }; } };
  x.service = createService({ core, tools, store: x.store, cipher, dir, peek: slow || peek, emit: (e) => x.events.push(e), away: async () => {}, back: () => {}, access: { list: () => [], open() {} }, entry: { command: 'c', args: [], env: {} }, claudeFile: path.join(temp(), 'c.json') });
  x.store.set({ backend: 'claude', ...(sees === false ? { backend: 'plan', plan: 'grok', planModels: { grok: { id: 'g', sees: false } } } : {}) }); x.call = x.service.call; x.job = async (task) => { const n = x.runs.length; const r = await x.call('run', { task }); assert.ok(r.ok, JSON.stringify(r)); await until(() => x.runs.length > n); return x.runs[n]; }; x.done = async (e) => { x.end(e); await until(() => !x.service.busy()); }; x.pasted = () => { try { return fs.readdirSync(path.join(dir, 'pasted')); } catch (_) { return []; } }; return x;
}
const names = (x) => x.service.call('state').then((s) => s.files.files.map((f) => f.name));

test('app files: dropped files lie there with what the AI gets to see, go with the next words, and are gone from the bar then', async () => {
  const x = app(); const a = x.put('Käse "und" नमस्ते.png'.replace(/"/g, WIN ? '' : '"')); const b = x.put('list.csv', 'Mina;4'); const r = await x.call('addFiles', { paths: [a, b, a] }); assert.strictEqual(r.ok, true); assert.strictEqual(r.files.length, 2); assert.ok(x.service.holds()); await until(() => x.events.some((e) => e.kind === 'files' && e.files.length === 2 && e.files[0].thumb));
  const s = await x.call('state'); assert.match(s.files.note, /^The AI sees a small copy of the picture, the beginning of the text and their names, places and sizes, not the files themselves\.$/); assert.ok(!JSON.stringify(s.files).includes(path.dirname(a)), 'the page is told names, not places');
  const o = await x.job('Put them into my letter'); assert.deepStrictEqual(await names(x), []); assert.ok(o.files.own); assert.ok(o.files.text.includes(a) && o.files.text.includes(b) && o.files.text.includes('> Mina;4')); assert.strictEqual(o.files.pictures.length, 1); assert.ok(x.events.find((e) => e.kind === 'started').files.includes('list.csv')); await x.done();
});

test('app files: the job waits for the closer look, and a stop meanwhile is a stop', async () => {
  let go = null; const slow = (f) => new Promise((r) => { go = () => r({ pictures: [{ data: 'QQ==' }] }); }); const x = app({ slow }); await x.call('addFiles', { paths: [x.put('a.png')] }); const p = x.call('run', { task: 'Use it' }); await tick(40); assert.strictEqual(x.runs.length, 0); go(); await p; await until(() => x.runs.length); assert.strictEqual(x.runs[0].files.pictures.length, 1); await x.done();
  await x.call('addFiles', { paths: [x.put('b.png')] }); await x.call('run', { task: 'Use it' }); await tick(20); x.service.stop('user'); go(); await until(() => !x.service.busy()); assert.strictEqual(x.runs.length, 1, 'nothing began');
});

test('app files: files alone are no job; a job that cannot begin gives them back; taken out is out', async () => {
  const x = app(); await x.call('addFiles', { paths: [x.put('a.png'), x.put('b.png')] }); const r = await x.service.say(''); assert.strictEqual(r.ok, false); assert.match(r.error, /what to do with it/); assert.strictEqual(x.runs.length, 0);
  const id = (await x.call('state')).files.files[0].id; await x.call('dropFile', { id }); assert.deepStrictEqual(await names(x), ['b.png']); await x.job('Use it'); const busy = await x.call('run', { task: 'And another' }); assert.strictEqual(busy.ok, false); await x.done();
  const bad = await x.call('addFiles', { paths: [path.join(x.dir, 'nope.png'), x.dir] }); assert.strictEqual(bad.ok, false); assert.match(bad.why, /not there any more.*is a folder/); assert.deepStrictEqual(await names(x), []); assert.strictEqual((await x.call('addFiles', { paths: 'x'.repeat(9) })).ok, false); assert.strictEqual((await x.call('addFiles', {})).ok, true);
});

test('app files: the photo from before is known in the next job, may be opened there, and is shown again', async () => {
  const x = app(); const a = x.put('me.png'); const other = x.put('secret.png'); await x.call('addFiles', { paths: [a] }); await x.job('Show me this photo'); assert.deepStrictEqual(x.made.files(), [a]); await x.done(); const o = await x.job('Now put the photo from before into a letter');
  assert.strictEqual(o.files.own, false); assert.match(o.files.text, /earlier in this talk/); assert.ok(o.files.text.includes(a)); assert.strictEqual(o.files.pictures.length, 1); assert.match(o.context, /with me\.png/); assert.deepStrictEqual(x.made.files(), [a]); assert.ok(!x.made.files().includes(other), 'only what the user gave'); await x.done();
  fs.unlinkSync(a); const g = await x.job('And once more'); assert.match(g.files.text, /“me\.png” is not there any more/); await x.done();
});

test('app files: one that comes while a job runs goes to that job, with words or without', async () => {
  const x = app(); await x.job('Write the letter'); const a = x.put('me.png'); await x.call('addFiles', { paths: [a] }); await x.service.say('put this in at the top'); await until(() => x.told.length); assert.match(x.told[0][0], /^put this in at the top\n\n/); assert.ok(x.told[0][0].includes(a)); assert.strictEqual(x.told[0][1].length, 1); await x.call('addFiles', { paths: [x.put('two.png')] }); await x.service.say(''); await until(() => x.told.length > 1); assert.match(x.told[1][0], /^Here is a file for this job\./); assert.deepStrictEqual(await names(x), []); await x.done(); assert.deepStrictEqual(x.store.jobs().past[0].files.map((f) => f.name), ['me.png', 'two.png']);
});

test('app files: an AI that takes no pictures gets the words, and the user is told so', async () => {
  const x = app({ sees: false }); await x.call('addFiles', { paths: [x.put('me.png')] }); await until(() => x.events.some((e) => e.kind === 'files' && e.files.length && e.files[0].thumb)); assert.match((await x.call('state')).files.note, /It takes no pictures/); const o = await x.job('Use the photo'); assert.strictEqual(o.files.pictures.length, 0); assert.match(o.files.text, /cannot be shown what is in it/); assert.match(x.events.filter((e) => e.kind === 'say').map((e) => e.text).join(), /takes no pictures of files/); await x.done();
});

test('app files: the history keeps names and places, no words and no pictures; again takes the same files, and says when they are gone', async () => {
  const x = app(); const a = x.put('list.csv', 'Mina;4'); await x.call('addFiles', { paths: [a] }); await x.job('Read it'); await x.done(); const past = x.store.jobs().past[0]; assert.deepStrictEqual(past.files.map((f) => [f.path, f.name, f.kind]), [[a, 'list.csv', 'text']]); assert.ok(!JSON.stringify(past.files).includes('Mina'));
  const n = x.runs.length; assert.ok((await x.call('run', { task: past.task, from: past.at })).ok); await until(() => x.runs.length > n); assert.ok(x.runs[n].files.own && x.runs[n].files.text.includes('Mina;4')); await x.done(); fs.unlinkSync(a); const r = await x.call('run', { task: past.task, from: past.at }); assert.strictEqual(r.ok, false); assert.match(r.error, /not there any more/);
});

test('app files: a pasted picture is kept for this user only, for as long as something speaks of it', async () => {
  const x = app(); const paste = (more, name = 'image.png') => { const b = png(8, 4, more); return x.call('pasteFile', { bytes: b.buffer.slice(b.byteOffset, b.byteOffset + b.length), type: 'image/png', name }); }; assert.strictEqual((await paste('one')).ok, true); assert.strictEqual((await paste('one')).ok, true); assert.deepStrictEqual(await names(x), ['Pasted picture.png'], 'the same picture twice counts once'); assert.strictEqual(x.pasted().length, 1);
  const file = path.join(x.dir, 'pasted', x.pasted()[0], 'Pasted picture.png'); if (!WIN) { assert.strictEqual(fs.statSync(file).mode & 0o77, 0); assert.strictEqual(fs.statSync(path.dirname(file)).mode & 0o77, 0); } await x.call('dropFile', { id: (await x.call('state')).files.files[0].id }); assert.strictEqual(x.pasted().length, 0, 'taken out: deleted');
  await paste('two'); await x.job('Use it'); assert.strictEqual(x.pasted().length, 1); await x.done(); assert.strictEqual(x.pasted().length, 1, 'the history speaks of it'); const again = app({ dir: x.dir }); assert.strictEqual(again.pasted().length, 1, 'also after a new start'); again.call('unpast', { at: x.store.jobs().past[0].at }); assert.strictEqual(again.pasted().length, 0, 'gone with its entry');
  await paste('three'); await x.job('Use it'); await x.done(); await x.call('forget'); assert.strictEqual(x.pasted().length, 0, 'gone with the history'); await paste('four', '../../evil/..\\x.png'); assert.ok((await names(x))[0].endsWith('.png')); assert.strictEqual(x.pasted().length, 1); assert.ok(!fs.existsSync(path.join(x.dir, 'evil')));
  assert.strictEqual((await x.call('pasteFile', { bytes: new ArrayBuffer(0), type: 'image/png' })).ok, false); assert.strictEqual((await x.call('pasteFile', { bytes: new ArrayBuffer(9), type: 'application/x-odd', name: '' })).ok, false); assert.strictEqual((await x.call('pasteFile', {})).ok, false);
});

test('app files: with the history switched off a pasted picture goes with the talk', async () => {
  const x = app(); await x.call('set', { historyDays: 0 }); const b = png(8, 4, 'x'); await x.call('pasteFile', { bytes: new Uint8Array(b), type: 'image/png' }); await x.job('Use it'); await x.done(); await x.call('forget'); assert.strictEqual(x.pasted().length, 0);
});

test('app files: nothing but its own folders is ever deleted', () => {
  const dir = temp(); const keep = path.join(dir, 'pasted', 'mine'); fs.mkdirSync(keep, { recursive: true }); fs.writeFileSync(path.join(keep, 'a.txt'), 'x'); const f = createFiles({ files, dir }); f.sweep(); assert.ok(fs.existsSync(path.join(keep, 'a.txt'))); const p = path.join(dir, 'photo.png'); fs.writeFileSync(p, png()); return f.add([p]).then(() => { f.drop(f.list()[0].id); f.sweep(); assert.ok(fs.existsSync(p), 'the user\'s file stays'); });
});

test('app files: two handfuls at the same time are not more than the most, and a pasted picture that went away meanwhile does no harm', async () => {
  const x = app(); const some = (k) => Array.from({ length: 15 }, (_, i) => x.put(`${k}${i}.txt`, 'x')); const [a, b] = await Promise.all([x.call('addFiles', { paths: some('a') }), x.call('addFiles', { paths: some('b') })]); assert.strictEqual((await names(x)).length, files.MOST); assert.match(`${a.why || ''} ${b.why || ''}`, /too many/);
  const dir = temp(); const desk = createFiles({ files, dir }); assert.ok((await desk.paste({ bytes: png(), type: 'image/png' })).ok); fs.unlinkSync(desk.waiting()[0].path); assert.ok((await desk.paste({ bytes: png(), type: 'image/png' })).ok, 'the same picture once more');
  const full = path.join(temp(), 'a file'); fs.writeFileSync(full, 'x'); const no = await createFiles({ files, dir: full }).paste({ bytes: png(), type: 'image/png' }); assert.strictEqual(no.ok, false); assert.match(no.why, /could not be kept/);
});
