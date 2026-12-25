'use strict';
/**
 * Sounds that are no words, heard on this computer without an AI: when something begins to sound, and which tone it is. It runs beside the speech model on the same samples.
 * A sound is told as { from: seconds, fresh: after silence?, tone: its height in half steps or null, loud }. What is made of it (a beat, a tune) stands in src/tunes.js.
 */
const RATE = 16000; const HOP = 128; const SIZE = 512; const LONG = 1536; // a look every 8 ms; so many samples say how high a tone is
const SILENT = 0.0012; const GAP = 0.07; const FRESH = 1; // softer than this is silence; two sounds are at least so many seconds apart; after so much silence one is fresh

/** The size of each part of the sound, low to high. */
function createSpectrum(n = SIZE) {
  const cos = new Float32Array(n / 2); const sin = new Float32Array(n / 2); const win = new Float32Array(n); const back = new Uint16Array(n); const bits = Math.log2(n);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); } for (let i = 0; i < n; i++) { win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); back[i] = r; }
  const re = new Float32Array(n); const im = new Float32Array(n);
  return (x) => {
    for (let i = 0; i < n; i++) { re[back[i]] = x[i] * win[i]; im[i] = 0; }
    for (let s = 2; s <= n; s *= 2) for (let i = 0; i < n; i += s) for (let k = 0; k < s / 2; k++) { const w = (k * n) / s; const a = i + k; const b = a + s / 2; const tr = re[b] * cos[w] + im[b] * sin[w]; const ti = im[b] * cos[w] - re[b] * sin[w]; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; }
    const out = new Float32Array(n / 2); for (let i = 1; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]); return out;
  };
}
/** How high a tone is, in half steps (69 is the a of 440 Hz), or null when it is a noise. By how well the sound fits itself when it is moved by one swing (the YIN way). */
function toneOf(x) {
  const n = Math.floor(x.length / 2); const most = Math.min(n, Math.floor(RATE / 70)); const least = Math.floor(RATE / 1600); const d = new Float32Array(most + 1); let sum = 0;
  for (let t = 1; t <= most; t++) { let s = 0; for (let i = 0; i < n; i++) { const q = x[i] - x[i + t]; s += q * q; } sum += s; d[t] = sum > 0 ? (s * t) / sum : 1; }
  let at = -1; for (let t = least; t < most; t++) if (d[t] < 0.15) { while (t + 1 < most && d[t + 1] < d[t]) t++; at = t; break; } if (at < 1 || at >= most) return null;
  const [a, b, c] = [d[at - 1], d[at], d[at + 1]]; const by = a - 2 * b + c ? (a - c) / (2 * (a - 2 * b + c)) : 0; return 69 + 12 * Math.log2(RATE / (at + by) / 440);
}

/** @param {object} o { emit({ kind: 'sound', … }) } */
function createSounds({ emit }) {
  const spectrum = createSpectrum(); let ring = new Float32Array(LONG + SIZE); let held = 0; let rest = new Float32Array(0); let was = null; let flux = []; let at = 0; let last = -9; let heard = -9; let open = null;
  const loud = (x) => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };
  function tell(o) { const tones = o.tones.filter((t) => t != null).sort((a, b) => a - b); const mid = tones[Math.floor(tones.length / 2)]; const steady = tones.length >= 2 && tones.filter((t) => Math.abs(t - mid) < 0.6).length >= Math.max(2, o.tones.length * 0.6); emit({ kind: 'sound', from: Math.round(o.from * 1000) / 1000, fresh: o.fresh, tone: steady ? Math.round(mid * 100) / 100 : null, loud: Math.round(o.loud * 1000) / 1000 }); }
  function hop(x) {
    ring.copyWithin(0, HOP); ring.set(x, ring.length - HOP); held = Math.min(ring.length, held + HOP); at += HOP; const now = at / RATE; const seen = ring.subarray(ring.length - SIZE); const l = loud(seen.subarray(SIZE - HOP * 2)); const parts = spectrum(seen); let up = 0;
    if (was) for (let i = 2; i < parts.length; i++) { const q = Math.log1p(parts[i] * 40) - Math.log1p(was[i] * 40); if (q > 0) up += q; } was = parts;
    const calm = [...flux].sort((a, b) => a - b)[Math.floor(flux.length / 2)] || 0; flux.push(up); if (flux.length > 50) flux.shift();
    if (l > SILENT && up > Math.max(9, calm * 2.6 + 4) && now - last > GAP) { if (open) tell(open); open = { from: now - (HOP * 1.5) / RATE, fresh: now - heard > FRESH, tones: [], loud: l, till: now + 0.12, next: now + 0.045 }; last = now; } // before it is measured how high it is, the stroke itself has to be over
    if (l > SILENT) heard = now;
    if (open && !open.stays && now >= open.next) { if (loud(ring.subarray(ring.length - HOP * 2)) < open.loud * 0.4) { open = null; last = -9; } else open.stays = true; } // the click of a tone that is cut off is an end, no beginning
    if (open) { open.loud = Math.max(open.loud, l); if (now >= open.next) { open.tones.push(toneOf(ring.subarray(ring.length - Math.min(LONG, Math.max(640, Math.round((now - open.from) * RATE)))))); open.next = now + 0.025; } if (now >= open.till) { const o = open; open = null; tell(o); } }
  }
  return { hear(samples) { let x = samples; if (rest.length) { x = new Float32Array(rest.length + samples.length); x.set(rest); x.set(samples, rest.length); } let i = 0; for (; i + HOP <= x.length; i += HOP) hop(x.subarray(i, i + HOP)); rest = x.slice(i); } };
}
module.exports = { createSounds, toneOf, createSpectrum };
