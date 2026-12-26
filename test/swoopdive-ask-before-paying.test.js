'use strict';
require('./helpers/seal');
/** "Ask me before paying" for a payment without a card of the wallet: the hands tell what it costs and where, however the button is pressed, and the app holds it as the user has set. */
const test = require('node:test'); const assert = require('node:assert'); const { shop, field, press, words } = require('./helpers/shop'); const { desk, bill, rest } = require('./helpers/wallet-desk'); const { goesOut } = require('../src/sending');
const own = (value, more = {}) => bill(value, { card: null, ...more }); const total = (t) => words(`Total ${t}`, 100); const ORDER = 'buy the lamp on this page'; const pills = (pc) => pc.events.filter((e) => e.kind === 'confirm_pill').map((e) => e.reason);
const at = async (o, act, { task = ORDER, says = () => true } = {}) => { const bills = []; const pc = shop({ frame: '', form: [], ...o, deps: { asksFirst: (what, b) => { bills.push([what, b && b.amount && b.amount.text, b && b.site, b && b.card]); return says(what, b); }, ...(o.deps || {}) } }); await pc.begin(task); const r = await act(pc); const out = { r, bills, pressed: pc.pressed || [], pills: pills(pc) }; await pc.end(); return out; };

test('live: the button that pays is told with its amount and its shop, whoever pays, and stays unpressed until the yes', async () => {
  const x = await at({ page: [total('$140.00'), press('Pay now', 620)] }, (pc) => pc.do('click', { name: 'Pay now' })); assert.deepStrictEqual(x.bills, [['pay', '$140.00', 'shop.example', null]]); assert.deepStrictEqual(x.pressed, []); assert.match(x.r.reason, /not pressed.*It is \$140\.00 at shop\.example\./s);
  const y = await at({ page: [total('$140.00'), press('Pay $140.00', 620)] }, (pc) => pc.do('click', { name: 'Pay $140.00' }), { says: () => 'yes' }); assert.deepStrictEqual(y.pressed, ['Pay $140.00']); assert.deepStrictEqual(y.pills, ['About to pay $140.00 at shop.example: “Pay $140.00”'], 'and the three seconds are there as ever');
  const n = await at({ page: [words('Our new lamps', 100), press('Pay now', 620)] }, (pc) => pc.do('click', { name: 'Pay now' })); assert.deepStrictEqual(n.bills, [['pay', null, 'shop.example', null]], 'it is told that the amount cannot be read');
});

test('live: a button that has no words under the point, plain words that are the button, and Return in the form pay as well', async () => {
  const group = { role: 'AXGroup', title: '', x: 120, y: 420, w: 200, h: 30 }; const also = { hit: async ({ x, y }) => ({ ok: true, hit: true, pid: 7, app: { name: 'Safari', bundleId: 'com.apple.Safari', pid: 7 }, node: group }) };
  const a = await at({ page: [total('€140.00'), press('Pay now', 420)], also }, (pc) => pc.do('click', { x: 220, y: 435, target: 'the blue one' })); assert.deepStrictEqual([a.bills.length, a.bills[0] && a.bills[0][1], a.pressed.length], [1, '€140.00', 0]);
  const b = await at({ page: [total('€140.00'), words('Pay now', 420)] }, (pc) => pc.do('click', { x: 220, y: 430 })); assert.strictEqual(b.bills.length, 1); assert.deepStrictEqual(b.pressed, []);
  const form = [words('Total €140.00', 100), field('Name', 200), press('Pay now', 260), field('Your mail for the newsletter', 400), press('Subscribe to it', 440)]; const key = (name) => async (pc) => { await pc.do('click', { name }); return pc.do('key', { combo: 'return' }); };
  const c = await at({ page: form }, key('Name')); assert.deepStrictEqual(c.bills.map((x) => x[1]), ['€140.00']); assert.deepStrictEqual(c.pressed, []); const d = await at({ page: form }, async (pc) => { await pc.do('click', { name: 'Name' }); return pc.do('type', { text: 'Kim\n' }); }); assert.strictEqual(d.bills.length, 1); assert.deepStrictEqual(d.pressed, []);
  const e = await at({ page: form }, key('Your mail for the newsletter')); assert.deepStrictEqual(e.bills, []); assert.deepStrictEqual(e.pressed, ['return'], 'another form of the page is not held up');
  const f = await at({ page: form, deps: { asksFirst: () => false } }, key('Name')); assert.deepStrictEqual(f.pressed, ['return']); assert.deepStrictEqual(f.pills, ['About to pay €140.00 at shop.example'], 'without a question there are the three seconds, as for the button');
});

test('live: the button by another name gets the three seconds too, and what only opens something is none', async () => {
  const a = await at({ page: [total('€24.90'), press('Complete purchase', 620)], deps: { asksFirst: () => false } }, (pc) => pc.do('click', { name: 'Complete purchase' })); assert.deepStrictEqual(a.pressed, ['Complete purchase']); assert.strictEqual(a.pills.length, 1);
  const g = (label, kind = 'button') => goesOut({ command: { cmd: 'click' }, element: { kind, label } }); for (const [l, k] of [['Payment methods'], ['Pay with card', 'text'], ['Pay by invoice', 'static text'], ['Pay later', 'text'], ['Order history', 'link'], ['Proceed to checkout']]) assert.strictEqual(g(l, k), '', l); for (const [l, k] of [['Pay now', 'text'], ['Pay $140', 'static text'], ['Place order']]) assert.strictEqual(g(l, k), 'pay', l);
});

test('live: a page that draws itself: the amount is read in the picture', async () => {
  const lines = [{ text: 'Total $140.00', x: 100, y: 100, w: 120, h: 20 }, { text: 'Pay now', x: 120, y: 420, w: 80, h: 20 }]; const pc = require('./helpers/computer').computer({ front: { name: 'Safari', bundleId: 'com.apple.Safari', pid: 7 }, controls: [], words: async () => lines, native: { hit: async () => ({ ok: true, hit: false, app: { name: 'Safari', bundleId: 'com.apple.Safari', pid: 7 } }) }, deps: { asksFirst: (what, b) => { pc.bill = b; return true; } } });
  await pc.begin(ORDER); const r = await pc.do('click', { x: 160, y: 430, target: 'Pay now button' }); assert.ok(pc.bill, JSON.stringify(r)); assert.strictEqual(pc.bill.amount && pc.bill.amount.text, '$140.00'); assert.strictEqual(pc.clicks(), 0); await pc.end();
});

test('app: "Above an amount" and "Every time" hold a payment without a card of the wallet too, in Auto, and the yes counts for that amount and shop', async () => {
  const x = desk({ settings: { sends: 'auto', payAsk: 'above', payLimit: 100 } }); await x.job('buy the lamp in the shop that is open'); assert.deepStrictEqual([x.press(own(40)), x.press(own(null)), x.press(null)], [false, false, false], 'below it, and where nothing can be read, there are the three seconds only'); assert.strictEqual(x.press(own(140)), 'held');
  x.finish('It costs €140 at shop.example. Shall I buy it?'); await x.idle(); assert.strictEqual(x.last().waits, 'pay'); const y = await x.job('yes, buy it'); assert.match(y.context, /Their words now are their yes/); assert.strictEqual(x.press(own(180)), 'held', 'more than was asked about'); x.finish('It is €180 now. Shall I buy it?'); await x.idle(); await x.job('yes'); assert.strictEqual(x.press(own(180)), 'yes'); assert.strictEqual(x.press(own(180)), 'held', 'once'); x.finish('Bought.'); await x.idle();
  const z = desk({ settings: { sends: 'auto', payAsk: 'always' } }); await z.job('buy the lamp in the shop that is open'); assert.deepStrictEqual([z.press(own(1)), z.press(own(null)), z.press(null)], ['held', 'held', 'held']); await z.service.call('set', { payAsk: 'never' }); assert.deepStrictEqual([z.press(own(5000)), z.press(own(null))], [false, false]); z.finish('Bought.'); await z.idle();
  const n = desk({ settings: { sends: 'auto', payAsk: 'always' } }); n.job('send Lena the picture'); await rest(30); assert.strictEqual(n.press(null, 'send'), false, 'sending is not paying'); n.finish('Sent.'); await n.idle();
});

test('app: a simple command without an AI keeps to it too: "click Pay now" asks as the setting says, "click Send" is the order itself', async () => {
  const quick = async (settings, task, b, goes) => { const x = desk({ settings }); let did = ''; x.answer = (n) => (n !== 'swoopdive_steps' ? null : (did = x.press(b, goes)) === 'held' ? { isError: true, content: [{ type: 'text', text: 'Not done: The user wants to be asked.' }] } : null); const r = await x.service.say(task); assert.ok(r.ok && r.quick, task); await x.idle(); return { x, did, end: x.last() }; };
  const a = await quick({ sends: 'auto', payAsk: 'above' }, 'click Pay now', own(140)); assert.strictEqual(a.did, 'held'); assert.deepStrictEqual([a.end.status, a.end.waits], ['done', 'pay']); assert.strictEqual(a.end.message, 'This costs €140 at shop.example. Shall I buy it?'); await a.x.job('yes, buy it'); assert.strictEqual(a.x.press(own(140)), 'yes'); a.x.finish('Bought.'); await a.x.idle();
  assert.strictEqual((await quick({ sends: 'auto', payAsk: 'above' }, 'click Pay now', own(40))).did, false); assert.strictEqual((await quick({ sends: 'auto', payAsk: 'never' }, 'click Pay now', own(140))).did, false); assert.strictEqual((await quick({ sends: 'ask', payAsk: 'never' }, 'click Pay now', own(1))).did, 'held', '"Ask first" holds every purchase');
  assert.strictEqual((await quick({ sends: 'ask' }, 'click Send', null, 'send')).did, false);
});
