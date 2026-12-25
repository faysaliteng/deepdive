'use strict';
/**
 * What is made of sounds that are no words: a beat, and a tune that was heard before. All of it is reckoned here, no AI is asked in between.
 * A tune is told by its steps and its rhythm, not by how high or how fast it is played: another instrument, another key and another speed are still the same tune.
 */
const mid = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

/** The beat of what was heard last: { ms: from one beat to the next, next(t): the first beat after t, sure: 0 to 1 } or null. `at`: when each sound began, in ms. */
function beatOf(at, { least = 300, most = 1100 } = {}) {
  const l = at.slice(-24); if (l.length < 4) return null; let best = null;
  for (let ms = least; ms <= most; ms += 2) { // the beat on whose lines the most sounds lie; of two that fit alike the one of a middle speed
    let x = 0; let y = 0; for (const t of l) { const a = (2 * Math.PI * t) / ms; x += Math.cos(a); y += Math.sin(a); } const fit = Math.hypot(x, y) / l.length; const gaps = l.slice(1).map((t, i) => (t - l[i]) / ms); const on = gaps.filter((g) => g > 0.75 && Math.abs(g - Math.round(g)) < 0.12).length / gaps.length; const s = fit * 0.7 + on * 0.3 - Math.abs(Math.log2(ms / 550)) * 0.04;
    if (!best || s > best.s) best = { s, ms, phase: (Math.atan2(y, x) / (2 * Math.PI)) * ms, fit };
  }
  if (!best || best.fit < 0.8) return null; const { ms, phase, fit } = best; return { ms, sure: Math.round(fit * 100) / 100, next: (t) => t + ((((phase - t) % ms) + ms) % ms || ms) };
}

/** How little two rows of tones are alike, as a tune: 0 is the same. Steps in half steps, lengths as parts of their middle. */
function apart(a, b) {
  const n = Math.min(a.length, b.length); if (n < 3) return Infinity; const tone = mid(a.slice(0, n).map((x, i) => x.tone - b[i].tone)); let steps = 0; for (let i = 0; i < n; i++) steps += Math.min(4, Math.abs(a[i].tone - b[i].tone - tone));
  const long = (l) => { const g = l.slice(1, n).map((x, i) => x.at - l[i].at); const m = g.reduce((p, q) => p + q, 0) / g.length || 1; return g.map((x) => x / m); }; const [g, h] = [long(a), long(b)]; let beat = 0; for (let i = 0; i < g.length; i++) beat += Math.min(1, Math.abs(Math.log2(Math.max(0.05, g[i]) / Math.max(0.05, h[i])))); return steps / n + (beat / g.length) * 0.9;
}
/** Does the end of what was heard sound like one of the tunes? One tone too many or too few in between is forgiven when enough of them are there. { name, off, notes } or null; `clear`: how much better than the next one it has to be. */
function tuneIn(heard, tunes, { least = 4, off = 0.55, clear = 0.25 } = {}) {
  const tones = heard.filter((x) => x.tone != null); const all = [];
  for (const [name, t] of Object.entries(tunes)) {
    const own = t.filter((x) => x.tone != null); if (own.length < 3) continue; let best = Infinity; let n = 0;
    for (let k = Math.min(own.length, tones.length); k >= Math.min(own.length, least); k--) { const end = tones.slice(-k); const d = apart(end, own.slice(0, k)); if (d < best - 0.02) { best = d; n = k; } if (k > 5) for (let skip = 1; skip < k - 1; skip++) { const e = apart(end.filter((_, i) => i !== skip), own.slice(0, k - 1)) + 0.12; if (e < best - 0.02) { best = e; n = k; } } }
    all.push({ name, off: Math.round(best * 100) / 100, notes: n });
  }
  all.sort((a, b) => a.off - b.off); const [one, two] = all; return one && one.off <= off && (!two || two.off - one.off >= clear) ? one : null;
}
module.exports = { beatOf, tuneIn, apart };
