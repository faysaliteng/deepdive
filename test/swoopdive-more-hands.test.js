'use strict';
require('./helpers/seal');
/** Resting the pointer, a long press, a pause before letting go, notes for later, a crowded window and a picture when there is a reason for one. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const path = require('path');
const { computer, button } = require('./helpers/computer'); const { readLine, createLineReader } = require('../src/hand-lines'); const { screenWords } = require('../src/screen-words'); const { buildSnapshot } = require('../src/ax-snapshot');
const { lasting } = require('../src/early'); const { wayOf, asLines } = require('../src/habits'); const { createChatDriver } = require('../src/chat-driver');
const steps = (l) => { const x = readLine(l); return x && x.steps; };

test('more hands: the words for resting, pressing long and letting go later', () => {
  for (const [l, want] of [
    ['hover Products', { action: 'click', name: 'Products', hover: true }], ['hover 511 413', { action: 'click', x: 511, y: 413, hover: true }],
    ['press Record = 1500', { action: 'click', name: 'Record', press: 1500 }], ['press 511 413 = 1.5 s', { action: 'click', x: 511, y: 413, press: 1500 }], ['press Record = 99999', { action: 'click', name: 'Record', press: 10000 }],
    ['press return', { action: 'key', combo: 'return' }], ['press Room 12', { action: 'click', name: 'Room 12' }],
    ['drag 100 200 > 300 400 rest 800', { action: 'drag', x: 100, y: 200, x2: 300, y2: 400, rest: 800 }], ['drag 100 200 > 300 400 and rest 2 s', { action: 'drag', x: 100, y: 200, x2: 300, y2: 400, rest: 2000 }],
  ]) assert.deepStrictEqual(steps(l), [want], l);
  const r = createLineReader(); r.feed('note Shop A 12.50\nclick Next\n', true); assert.deepStrictEqual([r.notes, r.steps.length, r.odd], [['Shop A 12.50'], 1, []]); assert.strictEqual(readLine('note'), null);
});

test('more hands: the pointer rests on a thing and nothing is pressed, whatever it is called', async () => {
  const moved = []; const pc = computer({ controls: [button('Delete account', 100, 100), button('Next', 300, 100)], native: { move: async (o) => { moved.push([o.x, o.y]); return { ok: true }; } } }); await pc.begin('what does Delete account say?');
  const r = await pc.do('click', { name: 'Delete account', hover: true }); assert.deepStrictEqual([r.ok, r.via, moved, pc.clicks(), pc.asked || 0], [true, 'hover', [[100, 100]], 0, 0]); assert.ok(!pc.events.some((e) => e.kind === 'confirm_pill'), 'nothing to wait for');
  assert.strictEqual((await pc.do('click', { x: 300, y: 100, target: 'Next', hover: true })).ok, true); assert.deepStrictEqual([moved[1], pc.clicks()], [[300, 100], 0]); assert.ok(pc.events.some((e) => e.kind === 'action' && e.command === 'hover 300 100')); await pc.end();
  // A hint that opens after 0.8 s is there with the next screen; where nothing opens it does not wait for ever.
  const times = []; for (const opens of [800, 0]) { let at = null; const slow = computer({ controls: [button('Products', 100, 100)], native: { move: async () => { at = slow.now(); return { ok: true }; } }, onSleep: (c, t) => { if (opens && at != null && t - at >= opens && c.frame === 1) { c.frame = 2; } } }); await slow.begin('what opens?'); await slow.do('click', { name: 'Products', hover: true }); times.push([slow.frame, slow.now() - at]); await slow.end(); }
  assert.strictEqual(times[0][0], 2, 'it was there'); assert.ok(times[0][1] >= 800 && times[1][1] >= 1000 && times[1][1] < 2500, JSON.stringify(times));
  assert.strictEqual(lasting({ action: 'click', x: 1, y: 2, hover: true }), false, 'nothing that lasts'); assert.strictEqual(lasting({ action: 'click', x: 1, y: 2 }), true);
});

test('more hands: a long press and a pause before letting go reach the hands, a plain click has neither', async () => {
  const pc = computer({ controls: [button('Record', 100, 100), button('Card', 300, 100)] }); await pc.begin('hold Record, then move the card'); const last = () => pc.calls[pc.calls.length - 1][1];
  assert.strictEqual((await pc.do('click', { name: 'Record', press: 1500 })).ok, true); assert.strictEqual(last().pressMs, 1500); await pc.do('click', { name: 'Record' }); assert.strictEqual(last().pressMs, undefined);
  assert.strictEqual((await pc.do('drag', { x: 300, y: 100, x2: 500, y2: 300, target: 'Card', rest: 800 })).ok, true); assert.strictEqual(last().restMs, 800); await pc.do('drag', { x: 300, y: 100, x2: 500, y2: 300, target: 'Card' }); assert.strictEqual(last().restMs, undefined); await pc.end();
  const mac = fs.readFileSync(['../native/computer-helper-mac', '../../native/computer-helper'].map((d) => path.join(__dirname, d, 'AkronComputerHelper.swift')).find((f) => fs.existsSync(f)), 'utf8'); const win = fs.readFileSync(path.join(__dirname, '../native/computer-helper-win/AkronWinHelper.cs'), 'utf8'); for (const s of [mac, win]) for (const w of ['pressMs', 'restMs']) assert.ok(s.includes(`"${w}"`), w);
  assert.deepStrictEqual(asLines(wayOf([{ action: 'click', name: 'Products', hover: true }, { action: 'click', name: 'Record', press: 900 }], 'x')), ['hover Products', 'press Record = 900'], 'remembered as what it was');
});

const FRAME = { originX: 0, originY: 0, scale: 1, width: 1000, height: 3000 }; const WIN = { x: 0, y: 0, w: 1000, h: 3000 };
const el = (kind, label, x, y, more = {}) => ({ kind, label, value: '', center: { x, y }, frame: { x: x - 20, y: y - 8, w: 40, h: 16 }, windowIndex: 1, enabled: true, ...more }); const snap = (elements, more = {}) => ({ app: { name: 'Shop' }, focusedWindow: 'All', windowFrame: WIN, secureFrames: [], elements, ...more });
test('more hands: in a crowded window the dialog, the field with the keyboard and the controls are told first; words of what was left out come as text', () => {
  const crowd = Array.from({ length: 120 }, (_, i) => el(i % 2 ? 'button' : 'text', i % 2 ? `Button ${i}` : '', 100, 20 + i * 20, i % 2 ? {} : { value: `Note ${i}` })); const all = [...crowd, el('field', 'Search', 500, 2500, { focused: true }), el('button', 'Yes, delete', 500, 2600, { over: true }), el('button', 'Under it', 500, 2700, { covered: true })];
  const lines = all.map((e) => ({ text: e.value || e.label, x: e.center.x - 20, y: e.center.y - 8, w: 40, h: 16 })); const v = screenWords({ frame: FRAME, snapshot: snap(all), lines }); const [controls, text] = v.text.split('Text in it:');
  assert.match(controls, /\(33 more\)/); for (const w of ['"Search" field', '"Yes, delete" button', '"Button 119" button']) assert.ok(controls.includes(w), w); assert.ok(!controls.includes('Under it'), 'what is under something else can wait'); assert.ok(text.includes('"Note 118"') && text.includes('"Under it"'), 'its words are not lost');
  assert.ok(controls.indexOf('Button 1"') < controls.indexOf('Search'), 'the order on the screen stays'); const few = screenWords({ frame: FRAME, snapshot: snap(crowd.slice(0, 20)), lines: lines.slice(0, 20) }); assert.ok(!few.text.includes('Text in it:'), 'nothing is said twice when all of it is told');
});

test('more hands: a snapshot that is cut keeps the sheet and the focus, and says where a large picture is', () => {
  const n = (i, p, role, title, y, o = {}) => ({ i, p, d: 1, role, title, x: 20, y, w: 80, h: 20, actions: ['Press'], ...o }); const nodes = [{ i: 0, p: -1, d: 0, role: 'AXWindow', title: 'W', x: 0, y: 0, w: 1000, h: 2000 }, ...Array.from({ length: 40 }, (_, k) => n(k + 1, 0, 'AXButton', `B${k}`, 20 + k * 30)), { i: 50, p: 0, d: 1, role: 'AXSheet', x: 300, y: 1500, w: 300, h: 200 }, n(51, 50, 'AXButton', 'Save', 1550), n(52, 0, 'AXTextField', 'Name', 1800, { focused: true }), { i: 60, p: 0, d: 1, role: 'AXImage', x: 0, y: 200, w: 1000, h: 1200 }];
  const v = buildSnapshot({ snap: 's', app: {}, focusedWindow: 'W', nodes }, { maxElements: 12 }); const l = v.elements.map((e) => e.label); assert.strictEqual(l.length, 12); assert.ok(l.includes('Save') && l.includes('Name')); assert.deepStrictEqual([l[0], l[9]], ['B0', 'B9']); assert.strictEqual(v.elements.find((e) => e.label === 'Save').over, true); assert.strictEqual(v.elements[0].over, undefined);
  assert.deepStrictEqual(v.pictures, [{ x: 0, y: 200, w: 1000, h: 1200 }]); const all = buildSnapshot({ snap: 's', app: {}, nodes }, {}); assert.strictEqual(all.elements.length, 42);
  const photo = [{ x: 0, y: 200, w: 1000, h: 1200 }]; const w = (items) => screenWords({ frame: FRAME, snapshot: snap(items, { pictures: photo }), lines: [] }).unseen; assert.ok(w([el('button', 'Zoom', 100, 100)])); assert.strictEqual(w([1, 2, 3].map((i) => el('button', `Pin ${i}`, 100 * i, 500))), undefined, 'enough is said of it');
});

test('more hands: a large picture that is new is sent along once, a name that is not there brings one too, and notes alone are no mistake', async () => {
  const PIC = { type: 'image', data: 'AAAA', mimeType: 'image/jpeg' }; const page = (more, said = 'Done.') => ({ content: [{ type: 'text', text: said }, PIC], screen: 'Screen 1, all of it:\n"Zoom" button 5,5', whole: true, rich: true, ...more });
  const says = [page({ unseen: 'Maps|1' }), page({ unseen: 'Maps|1' }), page({ unseen: 'Maps|2' }), page({ isError: true }, 'Step 1 of 1: Not done: no control named "Pin" can be clicked in the front window.'), page({}), { content: [{ type: 'text', text: 'Job ended (done): Oslo [1 action, 1.0 s]' }] }]; const asked = [];
  const answers = ['click A\n', 'note Oslo is north\n', 'click B\n', 'click Pin\n', 'click C\n', 'done Oslo | Found.']; const calls = []; const reply = async () => says.shift() || { content: [{ type: 'text', text: 'Stopped.' }] };
  const tools = { call: async (n, a) => { calls.push(n); return reply(); }, begin: () => ({ push: () => calls.push('line'), end: async () => reply(), drop: async () => reply() }) }; const fetchFn = async (u, q) => { asked.push(JSON.parse(q.body)); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: answers[Math.min(asked.length, answers.length) - 1] } }] })}\n\n`, { headers: { 'content-type': 'text/event-stream' } }); };
  const d = createChatDriver({ baseUrl: 'https://ai.example.org/v1', apiKey: 'svc_0123456789', model: 'm', tools: () => tools, hands: 'lines', retryMs: 1, fetchFn }); const r = await d.run({ task: 'where is Oslo?' }); assert.strictEqual(r.status, 'done');
  const last = asked.map((b) => JSON.stringify([].concat(b.messages.filter((m) => m.role === 'user')).slice(-1))); const pic = last.map((m) => /image_url/.test(m)); assert.deepStrictEqual(pic.slice(0, 5), [true, false, false, true, true], 'the first view, the second place, the name that is not there'); assert.match(last[2], /Kept\. Go on/);
});

test('more hands: names that look like a time, "over" before a name, notes in every spelling, JSON, and what belongs to the answer', () => {
  for (const [l, want] of [
    ['press Qty = 2', { action: 'click', name: 'Qty = 2' }], ['press Total = 100', { action: 'click', name: 'Total = 100' }], ['press Record = 2 s', { action: 'click', name: 'Record', press: 2000 }], ['press Record = 200', { action: 'click', name: 'Record', press: 200 }],
    ['hover over Products', { action: 'click', name: 'Products', hover: true }], ['hover on 511 413', { action: 'click', x: 511, y: 413, hover: true }], ['hover to 511 413', { action: 'click', x: 511, y: 413, hover: true }], ['hover Over 18', { action: 'click', name: 'Over 18', hover: true }], ['hover to do', { action: 'click', name: 'to do', hover: true }],
    ['drag 1 2 > 3 4 rest 2 seconds', { action: 'drag', x: 1, y: 2, x2: 3, y2: 4, rest: 2000 }],
    ['{"action":"press","name":"Record","ms":1500}', { action: 'click', name: 'Record', press: 1500 }], ['{"action":"press","x":5,"y":6,"value":1500}', { action: 'click', x: 5, y: 6, press: 1500 }], ['{"action":"longpress","name":"Record","ms":3000}', { action: 'click', name: 'Record', press: 3000 }], ['{"action":"longpress","name":"Record"}', { action: 'click', name: 'Record', press: 800 }], ['{"action":"press","name":"Total = 5"}', { action: 'click', name: 'Total = 5' }],
  ]) assert.deepStrictEqual(steps(l), [want], l);
  for (const l of ['rest 800', 'Rest of the form is empty.']) assert.strictEqual(readLine(l), null, l);
  for (const l of ['note Shop A 12.50', 'Note: Shop A 12.50', '1. note Shop A 12.50', '- note: Shop A 12.50', '{"action":"note","text":"Shop A 12.50"}']) assert.strictEqual(readLine(l).note, 'Shop A 12.50', l); assert.strictEqual(readLine('note -5 °C in Oslo').note, '-5 °C in Oslo');
  assert.strictEqual(readLine('[{"action":"note","text":"a"},{"action":"click","name":"B"}]'), null, 'a note in a list would be lost without a word');
  const r = createLineReader(); r.feed('done Total 9 | Two shops.\nnote the first closes at six\nrest is sold out\nclick Buy\n', true); assert.strictEqual(r.end.say, 'Two shops.\nnote the first closes at six\nrest is sold out'); assert.deepStrictEqual([r.notes, r.steps], [[], []]);
});

test('more hands: a long press that is stopped or taken over lets go at once', async () => {
  for (const [name, a] of [['click', { name: 'Record', press: 4000 }], ['drag', { x: 300, y: 100, x2: 500, y2: 300, target: 'Card', rest: 4000 }]]) {
    let free = null; let called = 0; const held = () => new Promise((done) => { free = () => { free = null; done({ ok: true }); }; setTimeout(() => { if (free) free(); }, 3000).unref(); }); const letGo = () => { called++; if (free) free(); return true; };
    const pc = computer({ controls: [button('Record', 100, 100), button('Card', 300, 100)], native: { letGo, ...(name === 'click' ? { clickAt: held } : { drag: held }) } }); await pc.begin('hold it'); const t = Date.now(); const going = pc.do(name, a); going.catch(() => {});
    for (let i = 0; i < 100 && !free; i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(free, `${name}: it is held`); pc.loop.stop('esc2'); await Promise.race([going.catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); for (let i = 0; i < 30 && !called; i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(called === 1 && !free, `${name}: let go once`); assert.ok(Date.now() - t < 1500, name); await pc.end().catch(() => {});
  }
  const { createHelperClient } = require('../src/helper-client'); const { EventEmitter } = require('events'); const wrote = []; const c = new EventEmitter(); c.stdin = Object.assign(new EventEmitter(), { write: (s) => { wrote.push(s); } , end() {} }); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.kill = () => {};
  const h = createHelperClient({ platform: 'darwin', binPath: '/x', spawnFn: () => c }); assert.strictEqual(h.letGo(), false, 'nothing is held'); const p = h.request('click', { x: 1, y: 2, pressMs: 4000 }); assert.strictEqual(h.letGo(), true); assert.strictEqual(wrote[1], '\n'); c.stdout.emit('data', `${JSON.stringify({ id: 1, ok: true })}\n`); assert.strictEqual((await p).ok, true); assert.strictEqual(h.letGo(), false); h.stop && h.stop();
});

test('more hands: a crowded window loses no text, no field, no sign that something lies over it, and the news are news', () => {
  const links = (n, from = 0) => Array.from({ length: n }, (_, i) => el('link', `Item number ${i + from}`, 100, 100 + i * 20)); const read = (l) => l.map((e) => ({ text: e.value || e.label, x: e.center.x - 20, y: e.center.y - 8, w: 40, h: 16 })); const words = (l, lines, more) => screenWords({ frame: FRAME, snapshot: snap(l, more), lines });
  const said = [el('text', '', 500, 20, { value: 'Your card was declined' }), el('heading', 'Order 4711', 500, 40)]; const blind = words([...said, ...links(95)], null).text; for (const w of ['Your card was declined', 'Order 4711']) assert.ok(blind.includes(w), `no word reader: ${w}`);
  const l = [el('text area', 'Your message', 500, 30), el('image', 'Settings', 600, 30), ...links(100)]; const t = words(l, read(l.slice(2))).text; for (const w of ['"Your message" text area', '"Settings" image']) assert.ok(t.includes(w), w);
  const under = links(110).map((e, i) => (i && i < 48 ? { ...e, covered: true } : e)); assert.match(words(under, read(under)).text, /Something lies over the page/); assert.doesNotMatch(t, /Something lies over/);
  const seven = [el('text', '', 700, 30, { value: '7' }), ...links(95)]; assert.match(words(seven, read(seven)).text.split('Text in it:')[1], /"7"/);
  const many = links(250); const last = { text: 'Payment failed: card expired', x: 400, y: 2990, w: 200, h: 8 }; assert.ok(words(many.map((e, i) => ({ ...e, center: { x: 100 + (i % 3) * 200, y: 20 + i * 10 } })), [...many.map((e, i) => ({ text: e.label, x: 80 + (i % 3) * 200, y: 12 + i * 10, w: 40, h: 8 })), last]).text.includes('Payment failed'), 'what nobody else says comes first');
  // A dialog opens over a long list: only the dialog is new, and only the dialog is gone.
  const { createScreenStream } = require('../src/screen-stream'); const s = createScreenStream(); const page = links(100); const box = [1, 2, 3].map((i) => el('button', `Choice ${i}`, 600, 100 + i * 40, { over: true })); s.next(words(page, read(page))); const plus = s.next(words([...page, ...box], read([...page, ...box]))).text; const minus = s.next(words(page, read(page))).text;
  assert.ok(plus.includes('+ "Choice 1"') && !/[+-] "Item number/.test(plus), plus); assert.ok(minus.includes('- "Choice 1"') && !/[+-] "Item number/.test(minus), minus);
  // What really turns from a button into a text is told as such.
  const few = [el('button', 'Send order', 500, 60), ...links(95)]; const then = [el('text', '', 500, 60, { value: 'Send order' }), ...links(95)]; const z = createScreenStream(); z.next(words(few, read(few))); assert.match(z.next(words(then, read(then))).text, /[+~] "?.*Send order/);
  const photo = (y, name) => words([el('button', 'A', 100, 100)], [], { pictures: [{ x: 0, y, w: 1000, h: 1200, name }] }).unseen; assert.strictEqual(photo(200, 'Beach'), photo(260, 'Beach'), 'scrolled, it is the same picture'); assert.notStrictEqual(photo(200, 'Beach'), photo(200, 'Harbour'));
});

test('more hands: a panel behind the window in front takes no place from it', () => {
  const n = (i, p, y) => ({ i, p, d: 1, role: 'AXButton', title: `F${i}`, x: 20 + (i % 20) * 40, y, w: 30, h: 10, actions: ['Press'] }); const nodes = [{ i: 0, p: -1, d: 0, role: 'AXWindow', title: 'Main', x: 0, y: 0, w: 900, h: 900 }, ...Array.from({ length: 60 }, (_, k) => n(k + 1, 0, 20 + k * 12)), { i: 100, p: -1, d: 0, role: 'AXWindow', subrole: 'AXDialog', title: 'Panel', x: 0, y: 0, w: 900, h: 900 }, ...Array.from({ length: 40 }, (_, k) => n(k + 101, 100, 26 + k * 12))];
  const v = buildSnapshot({ snap: 's', app: {}, focusedWindow: 'Main', nodes }, { maxElements: 70 }); assert.strictEqual(v.elements.filter((e) => /^F([1-9]|[1-5]\d|60)$/.test(e.label)).length, 60);
});

test('more hands: the pages of the test: an old draw stays as it was, and the small window has to be answered', () => {
  const { FIRST } = require('../bench/run'); const html = fs.readFileSync(path.join(__dirname, '../bench/pages/draw.html'), 'utf8'); const names = [...html.matchAll(/^ \[[1-5], '([^']+)'/gm)].map((m) => m[1]); assert.strictEqual(FIRST.length, 26); assert.deepStrictEqual(names.filter((x) => !FIRST.includes(x)), ['long press', 'under the pointer', 'crowded', 'lively']); assert.deepStrictEqual(names.filter((x) => FIRST.includes(x)), FIRST);
  assert.match(html, /x === w && !back\.isConnected \? win\(\)/);
});

/** A stand-in for the Mac helper: one request at a time, and while the button is held only an empty line is heard. */
function slowHelper({ cold = 0 } = {}) {
  const log = []; const { EventEmitter } = require('events'); const { createHelperClient } = require('../src/helper-client'); const t0 = Date.now(); const say = (w) => log.push([w, Date.now() - t0]);
  const helper = createHelperClient({ platform: 'darwin', binPath: '/made/up', spawnFn: () => {
    const c = new EventEmitter(); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.kill = () => {}; const lines = []; let wake = null; let busy = false;
    const next = async () => { if (busy) return; busy = true; for (;;) { const l = lines.shift(); if (l == null) break; if (!l.trim()) continue; const q = JSON.parse(l); if (cold && !log.length) await new Promise((r) => setTimeout(r, cold)); if (/^(click|drag)$/.test(q.cmd)) { say('down'); lines.splice(0, lines.length, ...lines.filter((x) => x.trim())); await new Promise((r) => { wake = r; setTimeout(r, q.pressMs || q.restMs || 5); }); wake = null; say('up'); } c.stdout.emit('data', `${JSON.stringify({ id: q.id, ok: true, front: { pid: 7 } })}\n`); } busy = false; };
    c.stdin = Object.assign(new EventEmitter(), { write: (s) => { lines.push(...s.split('\n').slice(0, -1)); if (wake && lines.some((x) => !x.trim())) wake(); next(); return true; }, end() {} }); return c;
  } }); return { helper, log, at: (w) => (log.find((x) => x[0] === w) || [])[1] };
}
test('more hands: beside the person their own hand ends a long press too, and a stop that comes too early is not lost', async () => {
  const { createMacNative } = require('../src/native-mac'); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const play = async ({ cold, name = 'click', a = { name: 'Record', press: 2500 }, then }) => {
    const { helper, log, at } = slowHelper({ cold }); let asked = 0; const mac = createMacNative({ helper, side: { call: async () => { asked++; return { front: { pid: 7 } }; } } }); let hand = null; const monitor = { start() {}, stop() {}, on: (f) => { hand = f; return () => {}; } };
    const pc = computer({ controls: [button('Record', 100, 100)], native: { clickAt: mac.clickAt, drag: mac.drag, letGo: mac.letGo, beside: mac.beside, isBeside: mac.isBeside, person: mac.person }, deps: { monitor, now: Date.now, sleep: wait } }); await pc.begin('hold Record'); const n = pc.results.length; const going = pc.do(name, a); going.catch(() => {}); await then({ pc, hand: (e) => hand(e), log, at, wait });
    for (let i = 0; i < 200 && at('up') == null; i++) await wait(10); for (let i = 0; i < 300 && pc.results.length === n && pc.loop.status().running; i++) await wait(10); const r = pc.results[n]; await pc.end().catch(() => {}); return { held: at('up') - at('down'), asked, r };
  };
  const down = async (x) => { for (let i = 0; i < 200 && x.at('down') == null; i++) await x.wait(5); await x.wait(100); };
  const [key, early, rest] = await Promise.all([
    play({ then: async (x) => { await down(x); x.hand({ type: 'input', kind: 'key', at: Date.now() }); } }),
    play({ cold: 300, then: async (x) => { await x.wait(60); x.pc.loop.stop('esc2'); } }),
    play({ name: 'drag', a: { x: 100, y: 100, x2: 300, y2: 300, target: 'Record', rest: 2500 }, then: async (x) => { await down(x); x.hand({ type: 'input', kind: 'key', at: Date.now() }); } }),
  ]);
  assert.ok(key.asked >= 1 && key.held < 1000, `their hand: ${key.held} ms`); assert.ok(!(early.held >= 1000), `an early stop: ${early.held} ms`); assert.ok(rest.held < 1000, `a rest: ${rest.held} ms`); assert.ok(rest.r && rest.r.ok === false && /took over/.test(rest.r.reason), 'a rest that was cut short is not reported as done');
});

test('more hands: numbers, notes and answers in the ways a model writes them', () => {
  for (const [l, want] of [['press Record = 1,500', { action: 'click', name: 'Record', press: 1500 }], ['press 511 413 = 150', { action: 'click', x: 511, y: 413, press: 150 }], ['press Qty = 2', { action: 'click', name: 'Qty = 2' }]]) assert.deepStrictEqual(steps(l), [want], l);
  const kept = asLines(wayOf([{ action: 'click', name: 'Record', press: 150 }], 'x')); assert.deepStrictEqual([kept, steps(kept[0])], [['press Record = 150 ms'], [{ action: 'click', name: 'Record', press: 150 }]], 'remembered so that it is read as the same');
  assert.strictEqual(readLine('{"action":"note","text":"Shop A 12.50\\nShop B 9.90"}').note, 'Shop A 12.50; Shop B 9.90');
  const r = createLineReader(); r.feed('done Total 12.50 | The total is 12.50 EUR,\nhover over it to see the tax,\n', true); assert.strictEqual(r.end.say, 'The total is 12.50 EUR,\nhover over it to see the tax,');
});

test('more hands: in a crowded window wide links, long headlines and three dots do not pass for news', () => {
  const { createScreenStream } = require('../src/screen-stream'); const page = (f, wide) => Array.from({ length: 100 }, (_, i) => el('link', f(i), wide ? 170 : 100, 20 + i * 20, wide ? { frame: { x: 20, y: 12 + i * 20, w: 300, h: 16 } } : {})); const dialog = ['Delete it?', 'Keep it', 'Help', 'Later'].map((t, i) => el('button', t, 700, 2500 + i * 30, { over: true })); const name = (i) => `Entry ${String.fromCharCode(65 + (i % 26))}${i}`;
  for (const [what, l, read = (t) => t] of [['wide links', page(name, true)], ['long headlines', page((i) => `${name(i)}: what the town council said about the new bridge over the river last night`)], ['three dots', page((i) => `${name(i)}…`), (t) => t.replace('…', '...')]]) {
    const words = (all) => screenWords({ frame: FRAME, snapshot: snap(all), lines: all.map((e) => ({ text: read(e.label), x: e.frame.x, y: e.center.y - 8, w: 60, h: 16 })) }); const s = createScreenStream(); s.next(words(l)); const plus = s.next(words([...l, ...dialog])).text; const minus = s.next(words(l)).text;
    assert.ok(plus.includes('+ "Keep it"') && !/^[+-] .*Entry/m.test(plus), `${what}: ${plus}`); assert.ok(minus.includes('- "Keep it"') && !/^[+-] .*Entry/m.test(minus), `${what}: ${minus}`);
  }
});
