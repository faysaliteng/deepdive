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

const drags = (pc) => pc.calls.filter((c) => c[0] === 'drag').map((c) => [c[1].x, c[1].y, c[1].x2, c[1].y2]);
/** A list in a window of 500 points: `places` say where its entries stand, and asking for one brings it into view, as far as the list has to be moved for that. */
function longList(places) {
  let up = 0; let pc = null; const lay = () => { const all = Object.entries(places).map(([n, y]) => button(n, 100, y - up)); pc.controls = all.filter((c) => c.y > 0 && c.y < 500); pc.away = all.filter((c) => c.y <= 0 || c.y >= 500).map((c) => ({ index: Object.keys(places).indexOf(c.label), kind: 'button', label: c.label, windowIndex: 1 })); };
  pc = computer({ native: { node: async (o) => { if (o.action === 'show') { up = Math.max(0, Object.values(places)[o.index] - 400); lay(); } return { ok: true }; } } }); lay(); return pc;
}

test('loop: a drag to something that has to be scrolled into view takes the thing itself where it stands then', async () => {
  const pc = longList({ Report: 300, Letter: 440, Photos: 580, Archive: 540 }); await pc.begin('put the report into the archive');
  const r = await pc.do('drag', { name: 'Report', onto: 'Archive' }); assert.strictEqual(r.ok, true, r.reason);
  assert.deepStrictEqual(drags(pc), [[100, 160, 100, 400]]); assert.strictEqual(r.under, 'button "Report"');
  const far = longList({ Report: 300, Letter: 440, Archive: 1500, Photos: 1360, Notes: 1400 }); await far.begin('put the report into the archive');
  const no = await far.do('drag', { name: 'Report', onto: 'Archive' }); assert.strictEqual(no.ok, false); assert.match(no.reason, /at the same time/); assert.deepStrictEqual(drags(far), []); await pc.end(); await far.end();
});

test('loop: a drag from a place of the picture is not done when the list was scrolled for its other end', async () => {
  const pc = longList({ Report: 300, Letter: 440, Archive: 540 }); await pc.begin('put the report into the archive');
  const r = await pc.do('drag', { x: 100, y: 300, onto: 'Archive' }); assert.strictEqual(r.ok, false); assert.strictEqual(r.stale, true); assert.match(r.reason, /scrolled/); assert.deepStrictEqual(drags(pc), []);
  const s = await pc.do('drag', { x: 100, y: 160, onto: 'Archive' }); assert.strictEqual(s.ok, true, s.reason); assert.deepStrictEqual(drags(pc), [[100, 160, 100, 400]]); await pc.end();
});

test('loop: a drag lets go where its goal stands when the pointer has arrived', async () => {
  let to = null; const hud = { cursor: (c) => { to = c; } }; let moved = false;
  const pc = computer({ controls: [button('Next', 50, 50), button('Report', 700, 400), button('Archive', 300, 100)], deps: { hud }, onSleep: (me) => { if (!moved && to && to.x === 700) { moved = true; me.controls = [button('Next', 50, 50), button('Report', 700, 400), button('Trash', 300, 100), button('Archive', 300, 140)]; } } });
  await pc.begin('put the report into the archive'); await pc.do('click', { name: 'Next' }); const r = await pc.do('drag', { name: 'Report', onto: 'Archive' }); assert.ok(moved); assert.strictEqual(r.ok, true, r.reason);
  assert.deepStrictEqual(drags(pc), [[700, 400, 300, 140]]); await pc.end();
});
