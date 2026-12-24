'use strict';
/** The live loop between two steps: what moves, stops or is taken over while a step is on its way. */
const test = require('node:test'); const assert = require('node:assert');
const { computer, button } = require('./helpers/computer');

const clicksOf = (pc) => pc.calls.filter((c) => c[0] === 'click').map((c) => [c[1].x, c[1].y]);

test('loop: a control found by its name is clicked where it stands when the pointer has arrived', async () => {
  let to = null; const hud = { cursor: (c) => { to = c; } }; let moved = false;
  const pc = computer({ controls: [button('Next', 50, 50), button('Save', 700, 400)], deps: { hud }, onSleep: (me) => { if (!moved && to && to.x === 700) { moved = true; me.controls = [button('Next', 50, 50), button('Archive', 700, 400), button('Save', 700, 440)]; } } });
  await pc.begin('save it'); await pc.do('click', { name: 'Next' });
  const r = await pc.do('click', { name: 'Save' }); assert.ok(moved, 'the page moved while the pointer was on its way'); assert.strictEqual(r.ok, true, r.reason);
  assert.deepStrictEqual(clicksOf(pc), [[50, 50], [700, 440]]); assert.strictEqual(r.under, 'button "Save"'); await pc.end();
});

test('loop: a control that is gone when the pointer arrives is not clicked, and one that runs away is given up', async () => {
  let to = null; const hud = { cursor: (c) => { to = c; } }; let gone = false; let y = 100; let runs = false;
  const pc = computer({ controls: [button('Next', 50, 50), button('Save', 700, 400)], deps: { hud }, onSleep: (me) => {
    if (runs) { y += 40; me.controls = [button('Next', 50, y)]; } else if (!gone && to && to.x === 700) { gone = true; me.controls = [button('Next', 50, 50), button('Archive', 700, 400)]; } } });
  await pc.begin('save it'); await pc.do('click', { name: 'Next' }); const r = await pc.do('click', { name: 'Save' }); assert.strictEqual(r.ok, false); assert.match(r.reason, /Save/);
  runs = true; const s = await pc.do('click', { name: 'Next' }); assert.strictEqual(s.ok, false); assert.match(s.reason, /moving/); assert.strictEqual(pc.clicks(), 1); await pc.end();
});
