'use strict';
// Steering without a screen: a little world that moves by keys, seen only as colored shapes, 30 pictures a second.
const test = require('node:test'); const assert = require('node:assert'); const { createSteer } = require('../src/steer');
const rnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const G = 50; const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
const box = (q, color, n = G - 2) => ({ x: 200 + q[0] * G, y: 150 + q[1] * G, w: n, h: n, fill: 1, color });
function play(world, { times = 1, keys, ms = 60000, start, goal }) {
  const c = (q) => ({ x: 200 + q[0] * G + 24, y: 150 + q[1] * G + 24 }); const s = createSteer({ from: c(start), to: c(goal), times, keys }); let t = 0; let shown = world.shapes(); const late = [];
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
