'use strict';
/**
 * Steering: something on the screen moves with the arrow keys, and it has to get to something else, round what is in its way. A model
 * cannot be asked for every move, so it says what goes where, and the hands do it picture by picture: find the thing, find the goal, plan
 * the way over the free ground, press one key, see what it did. Nothing here knows a game; it only sees colored shapes.
 */
const KEYS = { arrows: { u: 'up', d: 'down', l: 'left', r: 'right' }, wasd: { u: 'w', d: 's', l: 'a', r: 'd' } };
const WAYS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }; const BACK = { u: 'd', d: 'u', l: 'r', r: 'l' };
const mid = (s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 }); const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tint = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const holds = (s, p) => p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h;
/** The smallest shape at a place, or the one right beside it. */
function shapeAt(shapes, p) {
  const on = shapes.filter((s) => holds(s, p)).sort((a, b) => a.w * a.h - b.w * b.h)[0]; const near = shapes.filter((s) => s.w < 200 && s.h < 200).map((s) => ({ s, d: far(mid(s), p) })).sort((a, b) => a.d - b.d)[0];
  return on && on.w < 240 && on.h < 240 ? on : near && near.d < 60 ? near.s : on || null;
}
const kin = (s, m) => tint(s.color, m.color) <= 60 && s.w <= m.w * 1.6 && s.w >= m.w * 0.6 && s.h <= m.h * 1.6 && s.h >= m.h * 0.6;

function createSteer({ from, to, times = 1, keys = 'arrows', lostMs = 1500, slowMs = 600 }) {
  const names = KEYS[keys] || KEYS.arrows; let me = null; let goal = null; let got = 0; let heading = ''; let step = 0; let movedAt = 0; let alone = 0; let press = null; let lost = 0; let none = 0; let idle = 0; let presses = 0;
  /** The first move of the shortest way from the thing to the goal; without a way the move with the most room. */
  function plan(shapes, here, there, cell) {
    const field = shapes.filter((s) => s.w > cell * 2.5 && s.h > cell * 2.5 && holds(s, here) && holds(s, there)).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
    const walls = shapes.filter((s) => s !== me && s !== goal && !holds(s, here) && Math.max(s.w, s.h) >= cell * 0.35 && (!field || s.w * s.h < field.w * field.h * 0.7) && !kinGoal(s)).map((s) => ({ x: s.x + Math.min(s.w, cell) * 0.12, y: s.y + Math.min(s.h, cell) * 0.12, w: s.w - Math.min(s.w, cell) * 0.24, h: s.h - Math.min(s.h, cell) * 0.24 }));
    const half = cell * 0.36; const free = (i, j) => { const x = here.x + i * cell; const y = here.y + j * cell; if (field && (x < field.x + cell * 0.3 || y < field.y + cell * 0.3 || x > field.x + field.w - cell * 0.3 || y > field.y + field.h - cell * 0.3)) return false; return !walls.some((s) => x + half > s.x && x - half < s.x + s.w && y + half > s.y && y - half < s.y + s.h); };
    const order = [heading, 'r', 'l', 'u', 'd'].filter((w, i, a) => w && a.indexOf(w) === i && !(alone && w === BACK[heading])); const seen = new Set(['0,0']); const todo = []; const room = {};
    for (const w of order) { const [i, j] = WAYS[w]; if (free(i, j)) { seen.add(`${i},${j}`); todo.push({ i, j, w }); room[w] = 1; } }
    for (let k = 0; k < todo.length && k < 6000; k++) {
      const q = todo[k]; if (Math.abs(here.x + q.i * cell - there.x) <= cell * 0.55 && Math.abs(here.y + q.j * cell - there.y) <= cell * 0.55) return q.w;
      for (const w of [q.w, 'r', 'l', 'u', 'd']) { const i = q.i + WAYS[w][0]; const j = q.j + WAYS[w][1]; const id = `${i},${j}`; if (Math.abs(i) > 70 || Math.abs(j) > 70 || seen.has(id) || !free(i, j)) continue; seen.add(id); room[q.w]++; todo.push({ i, j, w: q.w }); }
    }
    return Object.keys(room).sort((a, b) => room[b] - room[a])[0] || '';
  }
  const kinGoal = (s) => !!goal && kin(s, goal) && !(me && kin(s, me));
  /** One picture: `{ key }` to press now, `{ end, ok }` when it is over, `{}` to go on watching. */
  function see(shapes, t) {
    if (!me) { me = shapeAt(shapes, from); goal = shapeAt(shapes, to); if (!me || !goal) return { end: `there is nothing to ${me ? 'reach at the second' : 'steer at the first'} place`, ok: false }; if (me === goal) return { end: 'both places are the same thing', ok: false }; movedAt = t; }
    const was = mid(me); const like = shapes.filter((s) => kin(s, me)).sort((a, b) => far(mid(a), was) - far(mid(b), was)); const next = like[0];
    if (!next) { // both are gone right after they met: that was the last one, and the page went on
      lost = lost || t; const met = far(was, mid(goal)) <= (step || Math.max(me.w, me.h) + 2) * 1.7; if (met && got + 1 >= times && t - lost > 120) { got++; return { end: '', ok: true }; }
      if (t - lost <= lostMs) return {}; if (met) got++; return { end: 'it is no longer on the screen', ok: false };
    } lost = 0;
    const here = mid(next); const jump = far(here, was); me = next; const size = Math.max(me.w, me.h);
    if (jump >= Math.max(3, size * 0.08)) {
      const dx = here.x - was.x; const dy = here.y - was.y; const way = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u';
      if (jump <= size * 2.2) { heading = way; if (jump > size * 0.6) step = step ? (step + jump) / 2 : jump; if (!press) alone++; } else { heading = ''; alone = 0; } // a longer jump: it was put back to the start
      movedAt = t; press = null; idle = 0;
    }
    const cell = step || size + 2; const old = mid(goal); const goals = shapes.filter((s) => s !== me && kin(s, goal) && !kin(s, me)); const same = goals.find((s) => far(mid(s), old) <= Math.max(6, cell * 0.2));
    if (same) { goal = same; none = 0; } else {
      if (far(here, old) <= cell * 1.7) { got++; if (got >= times) return { end: '', ok: true }; const n = goals.sort((a, b) => far(mid(a), here) - far(mid(b), here))[0]; if (n) goal = n; else { goal = { ...goal, x: -1e5, y: -1e5 }; none = t; } }
      else if (goals.length) { goal = goals.sort((a, b) => far(mid(a), old) - far(mid(b), old))[0]; none = 0; } else { none = none || t; if (t - none > lostMs) return got ? { end: 'there is no other one', ok: true } : { end: 'the goal is no longer on the screen', ok: false }; }
      if (none) return {};
    }
    const there = mid(goal); const want = plan(shapes, here, there, cell);
    if (press && t - press.at < (alone ? slowMs : 220)) return {}; // the key before has not shown yet what it does
    if (!want) return t - movedAt > 4000 ? { end: 'there is no free way', ok: false } : {};
    if (want === heading && alone && t - movedAt < slowMs * 1.6) return {}; // it goes there by itself
    if (press && press.way === want && ++idle > 14) return { end: `the ${keys === 'wasd' ? 'letters' : 'arrow keys'} do not move it`, ok: false };
    press = { way: want, at: t }; presses++; return { key: names[want] };
  }
  return { see, done: () => got, presses: () => presses };
}
module.exports = { createSteer, shapeAt };
