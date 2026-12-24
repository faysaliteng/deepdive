'use strict';
/** The box beside the work: it tells the next moves, and while the user writes in it SwoopDive's hands rest, so that no key of its own lands there. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const path = require('path');
const { computer, button, until } = require('./helpers/computer'); const W = require('./helpers/world'); const { B, T, sleep } = W; const k = W();
const SHOP = () => [B('Cart', 100, 100), B('Reviews', 100, 200), T('Welcome to the shop', 300, 50)]; const clicks = (w) => w.did.filter((d) => d[0] === 'click').map((d) => d[1]);

test('box: while the user writes to it nothing is clicked or typed, however long that takes; then the job goes on by itself', async () => {
  const pc = computer({ controls: [button('Go', 100, 100)] }); pc.maxMs = 30000; await pc.begin('press go'); assert.strictEqual(await pc.loop.hold(true), true); await until(() => pc.events.some((e) => e.kind === 'paused'), 20000);
  assert.strictEqual(pc.events.find((e) => e.kind === 'paused').writing, true, 'the box can say that it waits for them'); const t0 = pc.now(); await until(() => pc.now() - t0 > 120000, 20000); assert.ok(pc.loop.status().running && pc.loop.status().paused, 'two minutes of writing do not end a job of half a minute');
  assert.ok(!pc.events.some((e) => e.still), 'and nobody asks them to let go of the keyboard'); assert.strictEqual(pc.clicks(), 0);
  assert.strictEqual(await pc.loop.hold(false), true); await until(() => pc.events.some((e) => e.kind === 'resumed'), 20000); const r = await pc.do('click', { name: 'Go' }); assert.strictEqual(r.ok, true, r.reason); assert.strictEqual(pc.clicks(), 1); await pc.end();
  assert.strictEqual(await pc.loop.hold(true), false, 'without a job there is nothing to hold');
});

test('box: a word written during a job reaches the AI, and the step that was cut off is done afterwards', async () => {
  const w = k.screen(SHOP(), { stepMs: 1500 }); w.parts.resumeAfterMs = 80; const told = []; w.onDid = (kind, hit) => { if (hit && hit.label === 'Reviews') w.set([...SHOP(), T('All reviews are open', 300, 90)]); else w.touch(); };
  let n = 0; const asked = []; let d = null; const write = async () => { await w.tools.hold(true); told.push(clicks(w).length); setTimeout(async () => { told.push(clicks(w).length); d.steer('take the reviews, not the cart'); await w.tools.hold(false); }, 400); };
  d = k.createChatDriver({ baseUrl: 'https://ai.example.org/v1', apiKey: 'svc_0123456789', model: 'm', tools: () => w.tools, hands: 'lines', retryMs: 1, fetchFn: async (u, q) => {
    asked.push(JSON.stringify(JSON.parse(q.body).messages.slice(-1))); if (n++ === 0) await write(); const line = clicks(w).includes('Reviews') ? 'done All reviews are open | They are open.\n' : asked.some((x) => /not the cart/.test(x)) ? 'click Reviews\n' : 'click Cart\n';
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: line }, finish_reason: 'stop' }] })}\n\n`, { headers: { 'content-type': 'text/event-stream' } }); } });
  const r = await d.run({ task: 'open what I need', onEvent() {} }); await w.tools.close(); assert.strictEqual(r.status, 'done', r.message); assert.deepStrictEqual(told, [0, 0], 'not a click while they wrote'); assert.ok(asked.some((x) => /not the cart/.test(x))); assert.ok(clicks(w).includes('Reviews'));
});

test('box: what is written already and not begun yet is told as the next moves, never with the text that is typed', async () => {
  const next = []; const w = k.screen(SHOP(), { onEvent: (e) => { if (e.kind === 'next') next.push(e.commands); } }); w.onDid = () => w.touch(); await w.tools.call('swoopdive_start', { task: 'look around' });
  const run = w.tools.begin('swoopdive_steps', {}); run.push({ action: 'click', name: 'Cart' }); run.push({ action: 'click', name: 'Reviews' }); run.push({ action: 'type', text: 'my secret words' }); await sleep(20); await run.end({}); await w.tools.close();
  assert.ok(next.some((l) => l.includes('click Reviews')), JSON.stringify(next)); assert.deepStrictEqual(next[next.length - 1], [], 'at the end nothing is left'); assert.ok(next.some((l) => l.includes('type 15 characters'))); assert.ok(!JSON.stringify(next).includes('secret'));
});

const app = (f) => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8'); const part = (from, to) => { const m = app('main.js'); return m.slice(m.indexOf(from), m.indexOf(to, m.indexOf(from))); };

test('box: one floating thing with a place to write, a microphone, the next move, a stop, settings and a cross, and it gets the keyboard only when that is wanted', () => {
  const page = app('ui/box.html'); for (const id of ['now', 'next', 'done', 't', 'talk', 'stop', 'set', 'hide']) assert.match(page, new RegExp(`id="${id}"`)); assert.ok(!fs.existsSync(path.join(__dirname, '..', 'app', 'ui', 'bar.html')), 'the bar and the box are one window');
  const js = app('ui/box.js'); assert.match(js, /api\.call\('write', \{ on: true \}\)/); assert.match(js, /api\.call\('listen', \{ from: 'bar' \}\)/); assert.match(js, /api\.call\('tell', \{ text \}\)/);
  const f = part('async function write(on', 'function toBox(e)'); assert.ok(f.indexOf('service.writing(true)') < f.indexOf('box.focus()'), 'the hands rest before the keyboard goes there'); assert.ok(f.indexOf('box.showInactive()') < f.indexOf('service.writing(false)'), 'and work again only when the app has it back'); assert.ok(f.indexOf('await handBack()') < f.indexOf('service.writing(false)') && f.indexOf('await handBack()') > 0, 'the app the user was in is in front again before anything else is done');
  assert.match(app('main.js'), /box = new BrowserWindow\(\{[^;]*focusable: false, acceptFirstMouse: true/); const css = app('ui/style.css'); assert.match(css, /#box\.work form \{ grid-template: "logo state time stop hide" auto "field field field field talk"/, 'the field stands above the list, where it does not move'); assert.match(css, /#box\.work #set \{ display: none/); assert.match(css, /#box\.work \{ min-height: 380px/, 'as tall from the first step as with a full list, so nothing jumps'); assert.match(css, /body\.box \{[^}]*position: fixed/, 'the page cannot scroll: a field that gets the keyboard would push its top out of the window'); assert.match(css, /#box\.bar :is\([^)]*#done[^)]*\) \{ display: none/);
});

test('box: it goes to the right when a job begins and back when it is over; it stays on the screen when the app steps aside, and does not bring the window back', () => {
  const t = part('function toBox(e)', '/** What floats over'); assert.match(t, /'started' && !e\.quick\) \|\| e\.kind === 'switched'\) become\('box'\)/); assert.match(t, /'ended'\).*become\('bar'\)/);
  const f = part('async function away()', 'function back()'); assert.ok(f.indexOf('win.hide()') > 0 && f.indexOf('win.hide()') < f.indexOf('await handBack()'), 'the window by itself first: showing the bar again would bring it back'); assert.match(part('async function handBack()', 'async function away()'), /app\.isActive\(\)[^\n]*app\.hide\(\);[^\n]*app\.isHidden\(\)[^\n]*box\.showInactive\(\)/, 'macOS hides the app a moment later: that is waited for');
  assert.match(part('function become(kind)', 'async function write(on'), /^[^/]*if \(kind === 'box' && was !== kind\) putAt\.box = null; toBoxWindow\(\{ kind: 'shape', shape: kind \}\);/m, 'where it was dragged to counts for that job, and the page is told its new shape');
});
