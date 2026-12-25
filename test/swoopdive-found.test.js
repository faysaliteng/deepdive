'use strict';
/** Faults that were found by reading SwoopDive part by part, each kept here as the case that showed it. */
require('./helpers/seal');
const test = require('node:test'); const assert = require('node:assert'); const os = require('os'); const path = require('path'); const fs = require('fs');
const { createAgent } = require('..'); const { createJournal } = require('../src/journal'); const { createTempMail, codeOf } = require('../src/tempmail'); const { createVoice } = require('../app/lib/voice'); const { parse } = require('../app/lib/quick');
const { EventEmitter } = require('events'); const { createHelperClient } = require('../src/helper-client'); const { createWatcher } = require('../src/watch'); const { createWinNative } = require('../src/native'); const { createFence } = require('../src/fence');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const NO = { encrypt() { throw new Error('denied'); }, decrypt() { throw new Error('denied'); } };

/** A job with a live service that takes its time to open, on a made-up computer without a Keychain. */
async function live({ openMs = 0, turnMs = 0, warm = false, stopAt, app = null, pageAt = null, under = null, role = 'AXButton', args = { x: 100, y: 100, frame_id: 1 }, elements = [], more = {} }) {
  const APP = app || { name: 'Fake', bundleId: 'com.fake', pid: 7 }; const asked = []; let clicks = 0; let frame = 1; const events = [];
  const native = { ping: async () => ({ version: 1 }), hit: async () => (under ? { ok: true, hit: true, snap: 's1', pid: 7, app: APP, node: { i: 0, role, title: under, enabled: true, actions: ['AXPress'], x: 60, y: 80, w: 80, h: 40 } } : { ok: true, hit: false, app: APP }), front: async () => APP, activate: async () => ({ ok: true }), clickAt: async () => { clicks++; frame++; return { ok: true }; }, type: async () => ({ ok: true }), key: async () => ({ ok: true }), scroll: async () => ({ ok: true }), move: async () => ({ ok: true }) };
  const watcher = { start: async () => ({ ok: true, pointsWidth: 800, pointsHeight: 500 }), stop: async () => ({}), lastError: () => '', status: async () => ({ frameId: frame, stillMs: 5000 }), frame: async () => ({ jpeg: 'QUJD', width: 800, height: 500, scale: 1, pointsWidth: 800, pointsHeight: 500, frameId: frame }), settle: async () => ({ settled: true, changed: true }) };
  const engine = { see: async ({ budgetMs } = {}) => { asked.push(budgetMs || 0); const page = pageAt ? pageAt(budgetMs || 0) : ''; return { snapshot: { app: APP, windowFrame: { x: 0, y: 0, w: 800, h: 500 }, windows: [], elements, page, stats: { timedOut: !!pageAt && !page }, secureFrames: [] }, text: '' }; } };
  const open = async ({ onEvent }) => {
    await sleep(openMs); let on = onEvent; let is = true; let told = false; const call = (ms, id, name, args) => setTimeout(() => on && on({ kind: 'toolCall', id, name, args }), ms);
    return { backend: 'fake', isOpen: () => is, setHandler: (f) => { on = f; }, sendFrame() {}, sendToolResult() {}, sendToolResults() {}, respond() {}, close() { is = false; }, sendText(t) { if (told || !/Task/.test(t)) return; told = true; call(20, 'c1', 'click', args); call(500, 'c2', 'done', { text: 'ok' }); } };
  };
  const agent = createAgent({ ...more, native, watcher, engine, monitor: null, platform: 'darwin', realtime: { available: () => true, backend: 'fake', open }, hud: {}, openApp: async () => null, vault: null, emit: (e) => events.push(e.kind), turn: async ({ stop }) => { for (const t = Date.now(); Date.now() - t < turnMs && !stop();) await sleep(10); return () => {}; }, journalDir: fs.mkdtempSync(path.join(os.homedir(), 'j-')), cipher: NO });
  if (warm) agent.warm().catch(() => {}); await sleep(10); const t0 = Date.now(); const job = agent.run({ task: 'click it' }); let stopped = null; if (stopAt) { await sleep(stopAt); stopped = agent.stop('user'); } const out = await job; const ms = Date.now() - t0; await agent.close(); return { out, clicks, stopped, ms, events, asked };
}
test('found: a stop while the job is still starting ends it, and nothing is clicked', async () => {
  for (const [o, within] of [[{ openMs: 600, warm: true, stopAt: 60 }, 300], [{ turnMs: 600, stopAt: 60 }, 300], [{ openMs: 300, stopAt: 60 }, 600]]) { let r = null; for (let go = 0; go < 5 && !(r && r.ms < within); go++) r = await live(o); /* a busy computer: the best of five counts */ assert.strictEqual(r.stopped, true); assert.strictEqual(r.out.status, 'stopped'); assert.strictEqual(r.clicks, 0); assert.ok(r.ms < within, `${r.ms} ms`); assert.strictEqual(r.events.filter((k) => k === 'ended').length, 1); }
});
test('found: with the user away, a busy computer that reads the window only in part does not shut the right page: it is read again with more time, also for a call for help', async () => {
  const app = { name: 'Safari', bundleId: 'com.apple.Safari', pid: 7 }; const go = async (pageAt) => { const f = createFence({ people: [{ name: 'Dr. Rao' }], pages: ['127.0.0.1:47098'], may: { calls: true } }); const r = await live({ stopAt: 2600, app, pageAt, under: 'Voice call', elements: [{ id: 'e1', kind: 'heading', role: 'AXHeading', label: 'Dr. Rao', value: '', frame: { x: 400, y: 20, w: 100, h: 20 }, center: { x: 450, y: 30 } }, { id: 'e2', kind: 'field', role: 'AXTextField', label: 'Type a message', value: '', frame: { x: 300, y: 450, w: 300, h: 24 }, center: { x: 450, y: 462 } }], more: { fence: Object.assign((x) => f.check(x), { on: () => true }) } }); return { ...r, refused: f.refused() }; };
  let r = await go((ms) => (ms >= 5000 ? 'http://127.0.0.1:47098/chat' : '')); assert.deepStrictEqual([r.clicks, r.refused], [1, []], JSON.stringify(r.asked)); assert.ok(r.asked.includes(2500) && r.asked.includes(5000));
  r = await go(() => ''); assert.deepStrictEqual([r.clicks, r.refused], [0, []], 'a page nobody can read stays shut, but it is no refusal'); r = await go(() => 'https://other.example/'); assert.strictEqual(r.clicks, 0); assert.match(r.refused[0].why, /not among/);
});
test('found: in a job that goes by notes from the internet, a button that deletes or shares stays unpressed; in every other job it is pressed', async () => {
  for (const under of ['Share', 'Public gallery', 'Upgrade to Pro 49.00', 'Sign in']) { let r = await live({ stopAt: 700, under, more: { strange: () => true } }); assert.strictEqual(r.clicks, 0, under); assert.ok(r.events.includes('asks_first'), under); r = await live({ stopAt: 700, under, more: { strange: () => false } }); assert.strictEqual(r.clicks, 1, `${under}, an ordinary job`); }
  assert.strictEqual((await live({ stopAt: 700, under: 'Next page', more: { strange: () => true } })).clicks, 1, 'an ordinary button');
});
test('found: “Ask first” reaches the hands through the way in that the app takes: a button that sends or buys stays unpressed until the yes', async () => {
  for (const [under, goes] of [['Send', 'send'], ['Place order', 'pay']]) {
    const asked = []; let r = await live({ stopAt: 700, under, more: { asksFirst: (g) => { asked.push(g); return true; } } }); assert.strictEqual(r.clicks, 0, under); assert.deepStrictEqual(asked, [goes]); assert.ok(r.events.includes('asks_first'));
    if (goes === 'send') { r = await live({ stopAt: 700, under, more: { asksFirst: () => false } }); assert.strictEqual(r.clicks, 1, 'after the yes'); }
  }
  const r = await live({ stopAt: 700, under: 'Reply', more: { asksFirst: () => true } }); assert.strictEqual(r.clicks, 1, 'what only opens something is free');
});
test('found: an entry of an open list is found by its name also when that is one sign, as the 2 of a quantity', async () => {
  const elements = ['1', '2', '3'].map((label, i) => ({ index: i, kind: 'row', role: 'AXRow', label, value: '', enabled: true, windowIndex: 0, frame: { x: 60, y: 80 + i * 20, w: 80, h: 20 }, center: { x: 100, y: 90 + i * 20 } }));
  const one = (o) => live({ stopAt: 2600, under: '2', role: 'AXRow', args: { name: '2' }, ...o });
  assert.strictEqual((await one({ elements })).clicks, 1);
  assert.strictEqual((await one({ elements: elements.map((e) => ({ ...e, kind: 'image' })) })).clicks, 0, 'a picture called 2 says too little');
});
test('found: “File name” where Windows saves a file is there once: the list and the field in it are one thing', async () => {
  const at = (index, kind, role, x, w, y = 80) => ({ index, kind, role, label: 'File name:', value: 'Untitled.png', enabled: true, windowIndex: 0, frame: { x, y, w, h: 24 }, center: { x: x + w / 2, y: y + 12 } });
  const one = (elements) => live({ stopAt: 2600, under: 'File name:', role: 'AXTextField', args: { name: 'File name' }, elements });
  assert.strictEqual((await one([at(1, 'pop-up', 'AXPopUpButton', 40, 400), at(2, 'field', 'AXTextField', 42, 370)])).clicks, 1);
  assert.strictEqual((await one([at(1, 'pop-up', 'AXPopUpButton', 40, 400), at(2, 'field', 'AXTextField', 42, 370, 200)])).clicks, 0, 'two things at two places are two');
});
test('found: who says no to the Keychain can still run a job; nothing is written in the open', async () => {
  const r = await live({ stopAt: 700 }); assert.strictEqual(r.out.status, 'stopped', r.out.message); assert.strictEqual(r.clicks, 1);
  const j = createJournal({ dir: fs.mkdtempSync(path.join(os.homedir(), 'j-')), cipher: NO }); j.append({ at: Date.now(), kind: 'audit' }); assert.ok(!fs.existsSync(j.file));
});

const mail = (body, fails = 0) => { let t = 1e12; return createTempMail({ now: () => t, sleep: async (ms) => { t += ms; }, fetchFn: async (u) => {
  const f = new URL(u).searchParams.get('f'); if (f === 'get_email_address') return { ok: true, json: async () => ({ email_addr: 'a@b.example', sid_token: 's' }) }; if (f === 'check_email') return { ok: true, json: async () => ({ list: [{ mail_id: 5, mail_from: 'x@y.example', mail_subject: 's', mail_timestamp: Math.floor(t / 1000) }] }) };
  return fails-- > 0 ? { ok: false, status: 502 } : { ok: true, json: async () => ({ mail_from: 'x@y.example', mail_subject: 's', mail_body: body }) };
} }); };
test('found: the link of a mail is whole, and one failed look does not lose the mail', async () => {
  const r = await mail('<p>Hi</p><a href="https://site.example/verify?user=1&amp;token=abc">Confirm</a>').wait(); assert.strictEqual(r.link, 'https://site.example/verify?user=1&token=abc');
  assert.strictEqual((await mail('Your code is 482913', 1).wait()).code, '482913');
});
test('found: the code is what stands behind the word, not a year or a house number', () => {
  for (const [t, code] of [['Your verification code is K7P2QX. © 2026 Example Inc.', 'K7P2QX'], ['Your verification code is AB12CD. Example Inc, 1200 Market Street', 'AB12CD'], ['Your PIN: 5519. Reference 884213', '5519'], ['123456 is your verification code. © 2026 Example', '123456'], ['482913 is the code. 1200 Market Street', '482913']]) assert.strictEqual(codeOf(t), code, t);
});

test('found: when the speech engine does not start, the microphone is off and it is said', () => {
  const make = () => { const x = { mic: [], events: [] }; const set = { voice: true, voiceModel: 'quick', voiceWake: true, voiceLanguage: '', voiceAuto: true, voiceStay: true, voiceWhy: true };
    x.voice = createVoice({ store: { settings: () => set, set() {} }, service: { busy: () => false, say: async () => ({ ok: true }), stop() {} }, models: { has: () => true, home: () => '', config: () => ({}), vadFile: '', list: () => [], busy: () => null, stop() {} }, emit: (e) => x.events.push(e), mic: (on) => x.mic.push(on), spawn: () => { const on = {}; x.hears = (m) => on.message(m); x.dies = () => on.exit(1); return { postMessage() {}, on: (k, f) => { on[k] = f; }, kill() {} }; } }); x.voice.apply(); return x; };
  let x = make(); x.hears({ kind: 'broken', text: 'bad model file' }); assert.deepStrictEqual(x.mic, [true, false]); x.voice.close && x.voice.close();
  x = make(); x.dies(); assert.deepStrictEqual(x.mic, [true], 'one crash: it starts again, the microphone stays'); x.dies(); x.dies(); assert.deepStrictEqual(x.mic, [true, false]); assert.strictEqual(x.events.filter((e) => e.error).length, 1); x.voice.close && x.voice.close();
});
test('found: a wait of a simple command lasts as long as it says', () => {
  assert.strictEqual(parse('open Mail, wait 8 seconds, press cmd+shift+d')[1].ms, 8000); assert.strictEqual(parse('wait 30 s')[0].ms, 30000); assert.strictEqual(parse('wait 90 s, press return'), null);
});

/** A made-up helper process: `answer(request, which process)` gives the reply, 'die' ends the process, null says nothing. */
function helpers(answer, o = {}) {
  let n = 0; const seen = [];
  const h = createHelperClient({ binPath: '/fake', platform: 'darwin', ...o, spawnFn: () => {
    const c = new EventEmitter(); const me = ++n; let gone = false; const end = () => { if (gone) return; gone = true; setImmediate(() => c.emit('exit', null, 'SIGTRAP')); };
    c.stdout = new EventEmitter(); c.stdout.setEncoding = () => {}; c.stderr = new EventEmitter(); c.stderr.setEncoding = () => {}; c.kill = end; c.unref = () => {}; c.pid = 1000 + me;
    c.stdin = Object.assign(new EventEmitter(), { end() {}, write(line) { for (const l of String(line).split('\n').filter(Boolean)) { const q = JSON.parse(l); seen.push(`${me}:${q.cmd}`); setTimeout(() => { if (gone) return; const r = answer(q, me); if (r === 'die') end(); else if (r) c.stdout.emit('data', `${JSON.stringify({ id: q.id, ...r })}\n`); }, 2); } return true; } });
    return c;
  } });
  return { h, seen, count: () => n };
}
test('found: a request that waited behind a helper that broke down is answered by the next one', async () => {
  const x = helpers((q) => (q.cmd === 'ax_tree' ? 'die' : { ok: true })); const a = x.h.call('ax_tree').catch((e) => e.message); const b = x.h.call('front'); assert.match(await a, /exited/); assert.strictEqual((await b).ok, true); assert.strictEqual(x.count(), 2);
});
test('found: after three breakdowns the helper rests for half a minute, not for good', async () => {
  const real = Date.now; let add = 0; Date.now = () => real() + add; let sick = true;
  try {
    const x = helpers(() => (sick ? 'die' : { ok: true })); for (let i = 0; i < 3; i++) await assert.rejects(x.h.call('front')); await assert.rejects(x.h.call('front'), /repeated failures/); assert.strictEqual(x.count(), 3);
    sick = false; add = 31000; assert.strictEqual((await x.h.call('front')).ok, true);
  } finally { Date.now = real; }
});
test('found: a helper that was replaced in the middle of a job gets its picture stream again, but not after the end', async () => {
  let starts = 0; let watching = false; const native = { watchStart: async () => { starts++; watching = true; return { ok: true, width: 10 }; }, watchStop: async () => { watching = false; }, watchStatus: async () => (watching ? { ok: true, watching: true, frameId: 7, stillMs: 1 } : { ok: true, watching: false, frameId: 0 }) };
  const w = createWatcher({ native }); await w.start({}); watching = false; const [a, b] = await Promise.all([w.status(), w.status()]); assert.strictEqual(a.frameId, 7); assert.strictEqual(b.frameId, 7); assert.strictEqual(starts, 2, 'once for both who asked'); await w.stop(); await w.status(); assert.strictEqual(starts, 2);
});
test('found: the new helper on Windows is told again that the mouse stays the person\'s, before its stream starts', async () => {
  const asked = []; const n = createWinNative({ helper: { call: async (cmd, a) => { asked.push(cmd === 'beside' ? `beside ${a.on}` : cmd); return { ok: true }; } } }); await n.beside(true); await n.watchStart({}); assert.deepStrictEqual(asked, ['beside true', 'beside true', 'watch_start']);
});

test('found: the client waits longer than the helper does itself', () => {
  const { timeoutFor } = require('../src/helper-client'); assert.strictEqual(timeoutFor('activate'), 5000); assert.ok(timeoutFor('activate', { waitMs: 5000 }) > 7000); assert.ok(timeoutFor('open') > 35500);
});
