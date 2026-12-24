'use strict';
/** A check that a person is there is done by a person: SwoopDive waits, and goes on when it is done. */
require('./helpers/seal');
const test = require('node:test'); const assert = require('node:assert'); const fs = require('node:fs'); const path = require('node:path');
const gate = require('../src/gate');
const { computer, button } = require('./helpers/computer');
const BOX = { kind: 'checkbox', role: 'AXCheckBox', label: "I'm not a robot", x: 100, y: 100 };
const says = (command, more = {}) => gate.decide({ command, app: { name: 'Safari', bundleId: 'com.apple.Safari' }, ...more });

test('gate: the box, its pictures and its keys are the user\'s; passwords, codes and the rest of the page are not', () => {
  const box = { label: "I'm not a robot", kind: 'checkbox' };
  for (const c of [{ cmd: 'click', id: 'e1' }, { cmd: 'press', id: 'e1' }, { cmd: 'double', id: 'e1' }]) assert.deepStrictEqual([says(c, { element: box }).verdict, says(c, { element: box }).rule], ['handover', 'human-check'], c.cmd);
  for (const combo of ['space', 'return']) assert.strictEqual(says({ cmd: 'key', combo }, { focused: box }).verdict, 'handover', combo);
  assert.strictEqual(says({ cmd: 'key', combo: 'tab' }, { focused: box }).verdict, 'allow', 'going past it is no answer to it');
  for (const words of ['Select all images with traffic lights', 'Select all squares with motorcycles', 'Click each image containing a bus', 'Press & hold to confirm you are a human (and not a bot)', 'Wählen Sie alle Bilder mit Ampeln aus']) for (const c of [{ cmd: 'click', x: 5, y: 5 }, { cmd: 'drag', x: 5, y: 5 }, { cmd: 'type', text: 'a' }, { cmd: 'key', combo: 'space' }]) assert.strictEqual(says(c, { screenText: words }).verdict, 'handover', `${words} / ${c.cmd}`);
  assert.strictEqual(says({ cmd: 'scroll', direction: 'down' }, { screenText: 'Select all images with cars' }).verdict, 'allow');
  assert.strictEqual(says({ cmd: 'click', x: 5, y: 5 }, { said: 'the reCAPTCHA checkbox' }).verdict, 'handover', 'also when only the model has a name for it');
  assert.strictEqual(says({ cmd: 'click', id: 'e2' }, { element: button('Next', 1, 1), screenText: 'This site is protected by reCAPTCHA' }).verdict, 'allow', 'a page that only speaks of one');
  assert.strictEqual(says({ cmd: 'click', id: 'e2' }, { element: button('Next', 1, 1), screenText: 'Select all' }).verdict, 'allow');
  assert.strictEqual(says({ cmd: 'type', text: '123456' }, { element: { label: 'Verification code', kind: 'text field' } }).verdict, 'allow');
  assert.strictEqual(says({ cmd: 'type', text: 'secret' }, { element: { label: 'Password', kind: 'secure field', secure: true } }).rule, 'secure-field');
  const web = (g) => gate.decide({ command: { cmd: 'press', id: 'e1' }, element: { kind: 'button', label: 'Verify' }, app: { kind: 'web', name: 'Akron Browser', url: 'https://a.b/login', gate: g } }).verdict;
  assert.strictEqual(web({ captcha: true }), 'handover'); assert.strictEqual(web({ twoFactor: true }), 'allow');
});

test('live: SwoopDive does not touch the box; when the user has done it the job goes on', async () => {
  let hand = null; const monitor = { start() {}, stop() {}, on: (f) => { hand = f; return () => {}; } };
  const pc = computer({ controls: [BOX, button('Next', 200, 100)], deps: { handoverMs: 30000, monitor }, onSleep: (p) => { if (hand && !p.helped && p.events.some((e) => e.kind === 'your_turn')) { p.helped = true; hand({ type: 'input', kind: 'mouse' }); } } });
  await pc.begin('fill in the form'); const r = await pc.do('click', { x: 100, y: 100 });
  assert.strictEqual(pc.clicks(), 0, 'not clicked by SwoopDive'); assert.strictEqual(r.theirs, true, JSON.stringify(r));
  assert.match(pc.events.find((e) => e.kind === 'your_turn').what, /person/); assert.ok(pc.loop.status().running);
  assert.strictEqual((await pc.do('click', { x: 200, y: 100 })).ok, true); assert.strictEqual(pc.clicks(), 1); await pc.end();
});

test('live: nobody there: the job ends as the user\'s, and nothing was clicked, also in the pictures of the puzzle', async () => {
  for (const controls of [[BOX], [{ kind: 'text', role: 'AXStaticText', label: 'Select all images with bicycles', x: 300, y: 50 }, button('', 100, 100), button('Verify', 200, 100)]]) {
    const pc = computer({ controls }); await pc.begin('open an account'); await pc.do('click', { x: 100, y: 100 }); const out = await pc.run;
    assert.strictEqual(out.status, 'handover', JSON.stringify(out)); assert.strictEqual(pc.clicks(), 0);
  }
});

test('nothing tells a model to solve a check, and there are no throw-away addresses', () => {
  const root = path.join(__dirname, '..'); const all = fs.readdirSync(path.join(root, 'src')).map((f) => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
  assert.doesNotMatch(all, /tiles it asks for|pictures it asks for|temporary (?:e-?mail|address)|guerrilla/i);
  assert.ok(!require('../src/mcp').TOOLS || !/"mail"/.test(JSON.stringify(require('../src/mcp').TOOLS)));
});
