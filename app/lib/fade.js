'use strict';
/**
 * The bar when nobody uses it: invisible, and the mouse goes through it to what lies beneath. It is there again when the mouse rests at its place, with the
 * shortcut, when SwoopDive is called by its name, and when there is something to tell. While it is written in, spoken to, asks, works or stands by, it stays.
 *
 * on() the user wants that · used() it is in use now · seen() the window is there · at() where the mouse is in it, or null · show(away) does it ·
 * first() the first time: tells what is about to happen, and for how long that is to be read
 */
function makeFade({ on, used, seen, at, show, first = () => 0, now = Date.now, after = 3000, looks = 2 }) {
  let away = false; let until = now() + after; let rests = 0; let was = null;
  const go = (a) => { rests = 0; was = null; if (a !== away) { away = a; show(a); } };
  const stay = (ms = 0) => { until = Math.max(until, now() + after + ms); };
  return {
    away: () => away, at,
    /** Something happens in it: it is there, and `ms` longer than usual when there is something to read. */
    use(ms = 0) { stay(ms); go(false); },
    /** Asked about three times a second. */
    look() {
      if (!seen()) { stay(); go(false); return; }
      if (!on() || used()) { stay(); go(false); return; }
      const p = at();
      // Under a mouse on its way to something else it does not turn up: only where the mouse stays.
      if (away) { rests = p && was && Math.abs(p.x - was.x) < 4 && Math.abs(p.y - was.y) < 4 ? rests + 1 : 0; was = p; if (rests >= looks) { stay(); go(false); } return; }
      if (p) { stay(); return; }
      if (now() < until) return; const ms = first(); if (ms) { stay(ms - after); return; } go(true);
    },
  };
}
module.exports = { makeFade };
