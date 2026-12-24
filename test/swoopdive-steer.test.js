'use strict';
// Steering without a screen: a little world that moves by keys, seen only as colored shapes, 30 pictures a second.
const test = require('node:test'); const assert = require('node:assert'); const { createSteer } = require('../src/steer');
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const G = 50; const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
const box = (q, color, n = G - 2) => ({ x: 200 + q[0] * G, y: 150 + q[1] * G, w: n, h: n, fill: 1, color });
function play(world, { times = 1, keys, ms = 60000, start, goal, looks, goalLooks }) {
  const c = (q) => ({ x: 200 + q[0] * G + 24, y: 150 + q[1] * G + 24 }); const s = createSteer({ from: c(start), to: c(goal), looks, goalLooks, times, keys }); let t = 0; let shown = world.shapes(); const late = [];
  for (; t < ms; t += 33) { late.push(shown); shown = world.shapes(); world.tick(t); const v = s.see(late.length > 1 ? late[late.length - 2] : shown, t); if (v.end != null) return { ...v, t, got: s.done(), presses: s.presses() }; if (v.key) world.key(v.key, t); }
  return { ok: false, end: 'time', t, got: s.done(), presses: s.presses() };
}
function snake(r) {
  const int = (a, b) => a + Math.floor(r() * (b - a + 1)); const W = int(9, 13); const H = int(7, 9); const V = int(330, 520); let body; let d; let a; let on; let next = 0; const w = { eaten: 0, dead: 0 };
  const apple = () => { do a = [int(0, W - 1), int(0, H - 1)]; while (body.some((q) => q[0] === a[0] && q[1] === a[1])); }; const again = () => { body = [[3, 3], [2, 3]]; d = [1, 0]; on = false; }; again(); apple();
  return Object.assign(w, { start: [3, 3], goal: a, shapes: () => [{ x: 200, y: 150, w: W * G, h: H * G, fill: 0.8, color: [232, 238, 232] }, box(a, [217, 32, 32]), ...body.map((q, i) => box(q, i ? [90, 143, 90] : [11, 93, 30]))],
    key: (k) => { const m = DIR[k]; if (m[0] === -d[0] && m[1] === -d[1]) return; d = m; on = true; },
    tick: (t) => { if (!on || t < next) { if (!on) next = t + V; return; } next = t + V; const q = [body[0][0] + d[0], body[0][1] + d[1]]; if (q[0] < 0 || q[1] < 0 || q[0] >= W || q[1] >= H || body.some((z) => z[0] === q[0] && z[1] === q[1])) { w.dead++; again(); return; } body.unshift(q); if (q[0] === a[0] && q[1] === a[1]) { w.eaten++; apple(); } else body.pop(); } });
}
function maze(r, walls) {
  const W = 12; const H = 8; const at = [1, 1]; const goal = [W - 2, H - 2]; const no = new Set(); for (let i = 0; i < walls; i++) { const q = [Math.floor(r() * W), Math.floor(r() * H)]; if ((q[0] !== 1 || q[1] !== 1) && (q[0] !== goal[0] || q[1] !== goal[1])) no.add(q.join()); }
  const todo = [[1, 1]]; const seen = new Set(['1,1']); for (const q of todo) for (const m of Object.values(DIR)) { const n = [q[0] + m[0], q[1] + m[1]]; if (n[0] < 0 || n[1] < 0 || n[0] >= W || n[1] >= H || no.has(n.join()) || seen.has(n.join())) continue; seen.add(n.join()); todo.push(n); }
  const w = { bumps: 0, open: seen.has(goal.join()), start: [1, 1], goal, shapes: () => [{ x: 200, y: 150, w: W * G, h: H * G, fill: 0.8, color: [250, 250, 250] }, ...[...no].map((q) => box(q.split(',').map(Number), [60, 60, 70])), ...(at.join() === goal.join() ? [] : [box(goal, [30, 160, 60])]), box(at, [40, 80, 220])], tick() {}, key(k) { const m = DIR[k]; const n = [at[0] + m[0], at[1] + m[1]]; if (n[0] < 0 || n[1] < 0 || n[0] >= W || n[1] >= H || no.has(n.join())) w.bumps++; else { at[0] = n[0]; at[1] = n[1]; } } };
  return w;
}
test('something that goes on by itself eats what it is steered to and hits nothing', () => {
  let dead = 0; let fine = 0; for (let i = 1; i <= 200; i++) { const w = snake(rnd(i)); const x = play(w, { times: 5, start: w.start, goal: w.goal, ms: 120000 }); dead += w.dead; if (x.ok && w.eaten >= 4) fine++; }
  assert.ok(fine >= 196 && dead <= 6, `${fine} of 200 done, ${dead} deaths`);
});
test('step by step round walls, with arrows and with letters', () => {
  let open = 0; let fine = 0; let bumps = 0; for (let i = 1; i <= 200; i++) { const w = maze(rnd(i), 22); if (!w.open) continue; open++; const x = play(w, { start: w.start, goal: w.goal, keys: i % 2 ? 'arrows' : 'wasd' }); if (x.ok) fine++; bumps += w.bumps; }
  assert.ok(open > 100 && fine === open && bumps === 0, `${fine} of ${open}, ${bumps} bumps`);
});
test('the page goes on with the last one: that is done, not lost', () => {
  const w = snake(rnd(7)); const { shapes } = w; w.shapes = () => (w.eaten >= 3 ? [{ x: 0, y: 0, w: 900, h: 700, fill: 1, color: [255, 255, 255] }] : shapes()); const x = play(w, { times: 3, start: w.start, goal: w.goal }); assert.equal(x.ok, true, x.end); assert.equal(x.got, 3);
});
test('it says why when it cannot be done', () => {
  const still = { shapes: () => [box([1, 1], [40, 80, 220]), box([5, 1], [200, 0, 0])], tick() {}, key() {} }; assert.match(play(still, { start: [1, 1], goal: [5, 1] }).end, /do not move it/);
  assert.match(play({ ...still, shapes: () => [] }, { start: [1, 1], goal: [5, 1] }).end, /nothing to steer/);
});
test('the last one counts when the next page comes at once, also when that looks the same', () => {
  let fine = 0; let over = 0; for (let i = 1; i <= 120; i++) {
    const pages = [snake(rnd(i)), snake(rnd(i + 500))]; const need = 3; const now = () => (pages[0].eaten >= need ? pages[1] : pages[0]); const w = { shapes: () => now().shapes(), key: (k, t) => now().key(k, t), tick: (t) => now().tick(t) };
    const x = play(w, { times: need, start: pages[0].start, goal: pages[0].goal, ms: 120000 }); if (x.ok && x.got === need) fine++; if (pages[1].eaten || pages[1].dead) over++;
  }
  assert.ok(fine >= 118 && over <= 2, `${fine} of 120, ${over} played on`);
});
test('what has moved on since the look is found by its color; the ground is never taken for it', () => {
  const ground = { x: 200, y: 150, w: 600, h: 400, fill: 0.8, color: [232, 238, 232] }; const dark = [11, 93, 30]; const red = [217, 32, 32]; const at = (q) => ({ x: 200 + q[0] * G + 24, y: 150 + q[1] * G + 24 });
  const see = (shapes, o) => { const s = createSteer({ from: at([8, 6]), to: at([1, 1]), ...o }); let v = {}; for (let t = 0; t < 400 && v.end == null && !v.key; t += 30) v = s.see(shapes, t); return v; }; const there = [ground, box([3, 3], dark), box([2, 3], [90, 143, 90]), box([1, 1], red)];
  assert.match(see(there, {}).end, /nothing to steer at the first place/); assert.match(String(see(there, { looks: 'dark green', goalLooks: 'red' }).key), /up|left/); assert.match(see(there, { looks: 'dark blue' }).end, /nothing to steer/); // told as something that is not there
  assert.match(see([...there, box([5, 5], dark)], { looks: 'dark green' }).end, /nothing to steer/, 'two of them: nobody knows which');
});
test('when the page is gone, what was right before it has been reached', () => {
  const at = (q) => ({ x: 200 + q[0] * G + 24, y: 150 + q[1] * G + 24 }); const near = createSteer({ from: at([2, 1]), to: at([1, 1]) }); for (const t of [0, 30]) near.see([box([2, 1], [40, 80, 220]), box([1, 1], [200, 0, 0])], t); assert.equal(near.left(), 1);
  const far = createSteer({ from: at([6, 1]), to: at([1, 1]) }); for (const t of [0, 30]) far.see([box([6, 1], [40, 80, 220]), box([1, 1], [200, 0, 0])], t); assert.equal(far.left(), 0);
});
test('what goes by itself gets a key only to turn, what goes step by step gets one for each step', () => {
  const at = (q) => ({ x: 200 + q[0] * G + 24, y: 150 + q[1] * G + 24 }); let x = 1; let on = false; let keys = 0; const goal = box([11, 1], [200, 0, 0]); const go = (own) => {
    const s = createSteer({ from: at([1, 1]), to: at([11, 1]) }); x = 1; on = false; keys = 0; let next = 0; for (let t = 0; t < 30000; t += 30) { const v = s.see([box([x, 1], [40, 80, 220]), ...(x < 11 ? [goal] : [])], t); if (v.end != null) return { ...v, t, keys }; if (v.key) { keys++; assert.equal(v.key, 'right'); on = true; if (!own) x++; } if (own && on && t >= next) { next = t + 400; x++; } } return { end: 'time', keys };
  };
  let r = go(true); assert.ok(r.ok && r.keys <= 2, `${r.keys} keys, ${r.end}`); r = go(false); assert.ok(r.ok && r.keys === 10 && r.t < 4500, `${r.keys} keys in ${r.t} ms, ${r.end}`);
});
test('a page that stands still for a moment after the last one gets no key any more', () => {
  const at = (q) => ({ x: 200 + q[0] * G + 24, y: 150 + q[1] * G + 24 }); const s = createSteer({ from: at([1, 1]), to: at([6, 1]) }); let x = 1; let on = false; let next = 0; let late = 0; let end = null;
  for (let t = 0; t < 9000 && !end; t += 30) { const still = x === 5 && t > next; const v = s.see(x === 5 && on && t > next + 1500 ? [box([3, 3], [40, 80, 220]), box([9, 2], [200, 0, 0])] : [box([x, 1], [40, 80, 220]), box([6, 1], [200, 0, 0])], t); if (v.end != null) end = v; if (v.key) { if (x === 5 && still) late++; if (!on) next = t + 400; on = true; } if (on && t >= next && x < 5) { x++; next = t + 400; } }
  assert.ok(end && end.ok, JSON.stringify(end)); assert.equal(late, 0, 'no key after it stood still');
});
test('a picture of a half drawn page does not make it take something else for the thing', () => {
  let fine = 0; let dead = 0; for (let i = 1; i <= 120; i++) { // now and then its head is missing, and elsewhere stands something of nearly the same color
    const w = snake(rnd(i)); const { shapes } = w; const r = rnd(i + 900); w.shapes = () => [...shapes().filter((s) => s.color[1] !== 93 || r() > 0.04), { x: 1500, y: 20, w: 40, h: 40, fill: 1, color: [30, 70, 45] }, { x: 1500, y: 90, w: 40, h: 40, fill: 1, color: [30, 34, 33] }];
    const x = play(w, { times: 4, start: w.start, goal: w.goal, looks: 'dark green', goalLooks: 'red', ms: 120000 }); if (x.ok && w.eaten >= 3) fine++; dead += w.dead;
  }
  assert.ok(fine >= 118 && dead <= 2, `${fine} of 120, ${dead} deaths`);
});
