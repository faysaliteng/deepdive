'use strict';
/**
 * Draws icons the way they stand on a screen: 14 to 32 pixels, smoothed, in many colors, a little off the middle, on buttons
 * with and without a frame, some with a badge, some with a neighbour that reaches into the cut-out. And what is no icon at all:
 * check boxes, radio buttons, switches, sliders, lines, corners, tiles, bits of pictures. For making the model and for measuring it.
 */
const N = 72; // side of a drawing in masks.bin
/** The same numbers every time. */
function dice(seed) { let a = seed >>> 0; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.in = (a1, b) => a1 + (b - a1) * r(); r.int = (a1, b) => Math.floor(r.in(a1, b + 1)); r.of = (l) => l[Math.floor(r() * l.length)]; r.if = (p) => r() < p; return r; }
const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const gray = (r, a, b) => { const v = r.in(a, b); const t = r.if(0.4) ? r.in(-8, 8) : 0; return [v - t, v, v + t].map((x) => Math.max(0, Math.min(255, x))); };
const vivid = (r) => { const h = r.in(0, 6); const s = r.in(0.45, 1); const v = r.in(90, 250); const f = (n) => { const k = (n + h) % 6; return v - v * s * Math.max(0, Math.min(1, Math.min(k, 4 - k))); }; return [f(5), f(3), f(1)]; };
const ground = (r) => { const q = r(); return q < 0.45 ? gray(r, 236, 255) : q < 0.75 ? gray(r, 12, 62) : q < 0.85 ? gray(r, 190, 236) : vivid(r); };
/** A color that can be told from the ground, as a person needs it too. */
const inkFor = (r, g) => { for (let i = 0; i < 60; i++) { const c = r.if(0.65) ? (r.if(0.5) ? gray(r, 0, 130) : gray(r, 150, 255)) : vivid(r); if (far(c, g) >= (r.if(0.12) ? 110 : 200)) return c; } return g[0] + g[1] + g[2] > 380 ? [20, 20, 20] : [240, 240, 240]; };

function canvas(w, h, c) { const px = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) px.set(c, i * 3); return { w, h, px }; }
function blend(p, x, y, c, a) { if (x < 0 || y < 0 || x >= p.w || y >= p.h || a <= 0) return; const i = (y * p.w + x) * 3; for (let k = 0; k < 3; k++) p.px[i + k] += (c[k] - p.px[i + k]) * Math.min(1, a); }
/** Everything whose signed distance is below zero, with a soft edge. */
function paint(p, sdf, c, a = 1) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const d = sdf(x + 0.5, y + 0.5); if (d < 0.5) blend(p, x, y, c, Math.min(1, 0.5 - d) * a); } }
const box = (x, y, w, h, r) => { const rr = Math.min(r, w / 2, h / 2); return (px, py) => { const qx = Math.abs(px - x - w / 2) - w / 2 + rr; const qy = Math.abs(py - y - h / 2) - h / 2 + rr; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr; }; };
const disc = (x, y, r) => (px, py) => Math.hypot(px - x, py - y) - r;
const line = (x1, y1, x2, y2, t) => (px, py) => { const dx = x2 - x1; const dy = y2 - y1; const k = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - x1 - dx * k, py - y1 - dy * k) - t / 2; };
const rim = (f, t) => (x, y) => Math.abs(f(x, y) + t / 2) - t / 2;
const bitOf = (f, side) => (x, y) => Math.max(f(x, y), side(x, y));

/** Another hand: the lines a little thicker or thinner, and the whole a little out of shape. For learning only: so three makers' gears stand for the gear of a fourth. */
function handOf(mask, r) {
  const out = Buffer.alloc(N * N); const how = r(); const R = r.of([1, 1, 1.5, 2]); const near = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= R * R) near.push([x, y]);
  const a = r.in(0, 2.6); const waves = [0, 1].map(() => ({ kx: r.in(-0.11, 0.11), ky: r.in(-0.11, 0.11), o: r.in(0, 6.3) })); let sum = 0; let was = 0; for (let i = 0; i < N * N; i++) was += mask[i];
  for (const weight of how < 0.3 ? [1, 0] : how < 0.55 ? [-1, 0] : [0]) {
    sum = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = Math.round(x + a * Math.sin(waves[0].kx * x + waves[0].ky * y + waves[0].o)); const w = Math.round(y + a * Math.sin(waves[1].kx * x + waves[1].ky * y + waves[1].o)); let v = u < 0 || w < 0 || u >= N || w >= N ? 0 : mask[w * N + u];
      if (weight) for (const [dx, dy] of near) { const X = u + dx; const Y = w + dy; const q = X < 0 || Y < 0 || X >= N || Y >= N ? 0 : mask[Y * N + X]; if (weight > 0 ? q > v : q < v) v = q; } out[y * N + x] = v; sum += v;
    }
    if (!weight || (weight > 0 ? sum < N * N * 255 * 0.62 : sum > was * 0.55)) break; // thin lines would be gone, narrow gaps closed
  }
  return out;
}
/** The drawing with its ink in a square of `s` pixels round cx, cy. `bend`: a little turned and stretched, for learning only. */
function drawing(p, mask, cx, cy, s, c, r, { bend = false, soft = 1, gain = 1, a = 1 } = {}) {
  if (bend) mask = handOf(mask, r);
  const k = N / s; const t = bend ? r.in(-0.11, 0.11) : 0; const sx = bend ? r.in(0.88, 1.12) : 1; const sy = bend ? r.in(0.88, 1.12) : 1; const sh = bend ? r.in(-0.07, 0.07) : 0; const co = Math.cos(t); const si = Math.sin(t); const S = 4;
  const R = s * 0.62 + 2;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    let v = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const dx = x + 0.5 + ((i + 0.5) / S - 0.5) * soft - cx; const dy = y + 0.5 + ((j + 0.5) / S - 0.5) * soft - cy; const u = ((dx * co + dy * si) / sx + dy * sh) * k + N / 2; const w = ((dy * co - dx * si) / sy) * k + N / 2;
      if (u >= 0 && w >= 0 && u < N && w < N) v += mask[Math.floor(w) * N + Math.floor(u)];
    }
    v /= S * S * 255; if (v > 0) blend(p, x, y, c, Math.min(1, v * gain) * a);
  }
}
const finish = (p, r) => { const n = r.if(0.3) ? r.in(1, 5) : 0; const px = Buffer.alloc(p.px.length); for (let i = 0; i < px.length; i++) px[i] = Math.max(0, Math.min(255, Math.round(p.px[i] + (n ? r.in(-n, n) : 0)))); return { w: p.w, h: p.h, px }; };
/** What reaches into the cut-out from beside it. */
function neighbour(p, f, r, page) {
  const c = inkFor(r, page); const q = r.int(0, 3); const m = Math.max(1, f.x - 1); const t = r.in(1, 3);
  if (q === 0) paint(p, box(-3, r.in(-2, p.h), m + 2, r.in(4, 20), 1), c); else if (q === 1) paint(p, box(p.w - m + 1, r.in(-2, p.h), m + 5, r.in(4, 20), 1), c); else if (q === 2) paint(p, line(-5, p.h - t, p.w + 5, p.h - t, t), c); else paint(p, line(-5, 0, p.w + 5, 0, t), c);
}
/** An icon on a screen. Returns the cut-out, and where the button or the shape lies in it. */
function iconScene(mask, r, { bend = false, size = 0 } = {}) {
  const M = r.int(4, 6); const B = size || r.in(14, 32); const s = B * r.in(0.72, 1); const how = r(); const page = ground(r); const jit = () => r.in(-1.2, 1.2); let g = page; let p; let f; let cx; let cy;
  const make = (w, h) => { f = { x: M, y: M, w, h }; p = canvas(w + 2 * M, h + 2 * M, page); cx = M + w / 2 + jit(); cy = M + h / 2 + jit(); };
  if (how < 0.38) { const pad = r.if(0.25) ? 0 : r.int(3, 13); make(Math.ceil(B) + 2 * pad, Math.ceil(B) + 2 * (r.if(0.7) ? pad : Math.max(0, pad - 3))); if (!pad) { cx = M + f.w / 2; cy = M + f.h / 2; } if (r.if(0.15)) { g = page.map((v) => Math.max(0, Math.min(255, v + r.in(-14, 14)))); paint(p, box(f.x, f.y, f.w, f.h, 4), g); } }
  else if (how < 0.62) { const pad = r.int(3, 11); make(Math.ceil(B) + 2 * pad, Math.ceil(B) + 2 * pad); for (let i = 0; i < 9 && far(g, page) < 45; i++) g = ground(r); paint(p, box(f.x, f.y, f.w, f.h, r.of([0, 2, 4, 6, 8, 99])), g); if (r.if(0.25)) paint(p, rim(box(f.x, f.y, f.w, f.h, 5), r.in(1, 2)), inkFor(r, g), r.in(0.3, 1)); }
  else if (how < 0.76) { const pad = r.int(4, 11); make(Math.ceil(B) + 2 * pad, Math.ceil(B) + 2 * pad); paint(p, rim(box(f.x, f.y, f.w, f.h, r.of([0, 2, 4, 6, 8, 99])), r.in(1, 2)), inkFor(r, page), r.in(0.3, 1)); }
  else { let x0 = N; let y0 = N; let x1 = 0; let y1 = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (mask[y * N + x] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } make(Math.max(3, Math.round((x1 - x0 + 1) / N * s)), Math.max(3, Math.round((y1 - y0 + 1) / N * s))); cx = M + f.w / 2; cy = M + f.h / 2; } // found as a shape: the frame is the drawing itself
  const c = inkFor(r, g); drawing(p, mask, cx, cy, s, c, r, { bend, soft: r.if(0.45) ? r.in(1.1, 1.7) : 1, gain: r.if(0.4) ? r.in(0.75, 1.5) : 1 });
  if (how < 0.76 && r.if(0.08)) { const R = s * r.in(0.16, 0.24); const x = cx + s * r.in(0.3, 0.46); const y = cy - s * r.in(0.3, 0.46); if (r.if(0.5)) paint(p, disc(x, y, R + 1.5), g); paint(p, disc(x, y, R), r.of([[220, 40, 40], [235, 60, 50], [40, 110, 230], [30, 160, 80]])); if (R > 4 && r.if(0.6)) paint(p, line(x, y - R * 0.45, x, y + R * 0.45, 1.3), [255, 255, 255]); }
  if (how >= 0.38 ? r.if(0.1) : r.if(0.18)) neighbour(p, f, r, page);
  return { p: finish(p, r), f, ring: how >= 0.62 && how < 0.76 };
}
const THINGS = {
  'check box': (p, f, r, c) => { paint(p, rim(box(f.x + 1, f.y + 1, f.w - 2, f.h - 2, r.of([0, 2, 3, 5])), r.in(1, 2.4)), c); },
  'radio button': (p, f, r, c) => { const R = Math.min(f.w, f.h) / 2 - 1; paint(p, rim(disc(f.x + f.w / 2, f.y + f.h / 2, R), r.in(1, 2.4)), c); if (r.if(0.5)) paint(p, disc(f.x + f.w / 2, f.y + f.h / 2, R * r.in(0.35, 0.6)), c); },
  switch: (p, f, r, c, g) => { const h = f.h * r.in(0.45, 0.62); const y = f.y + (f.h - h) / 2; const b = box(f.x, y, f.w, h, 99); const full = r.if(0.6); paint(p, full ? b : rim(b, 1.6), c); paint(p, disc(r.if(0.5) ? f.x + h / 2 : f.x + f.w - h / 2, y + h / 2, h / 2 - r.in(1.5, 3)), full ? g : c); },
  slider: (p, f, r, c) => { const y = f.y + f.h / 2; paint(p, line(f.x, y, f.x + f.w, y, r.in(1.5, 4)), c, 0.8); paint(p, disc(f.x + f.w * r.in(0.1, 0.9), y, f.h * r.in(0.15, 0.35)), c); },
  line: (p, f, r, c) => { const t = r.in(1, 3); if (r.if(0.5)) paint(p, line(f.x - (r.if(0.5) ? 20 : 0), f.y + f.h / 2, f.x + f.w + (r.if(0.5) ? 20 : 0), f.y + f.h / 2, t), c); else paint(p, line(f.x + f.w / 2, f.y - (r.if(0.5) ? 20 : 0), f.x + f.w / 2, f.y + f.h + (r.if(0.5) ? 20 : 0), t), c); },
  corner: (p, f, r, c) => { const x = f.x + f.w * r.in(0.1, 0.5); const y = f.y + f.h * r.in(0.1, 0.5); const w = r.if(0.5) ? 90 : f.w * r.in(0.3, 0.6); paint(p, (r.if(0.5) ? (q) => q : (q) => rim(q, r.in(1, 2.5)))(r.if(0.5) ? box(x, y, w, 90, r.in(0, 12)) : box(x - w, y - 90, w, 90, r.in(0, 12))), c); },
  tile: (p, f, r, c) => { paint(p, box(f.x, f.y, f.w, f.h * r.in(0.5, 1), r.in(0, 8)), c); },
  disc: (p, f, r, c) => { paint(p, disc(f.x + f.w / 2, f.y + f.h / 2, Math.min(f.w, f.h) / 2 * r.in(0.3, 1)), c); },
  arc: (p, f, r, c) => { const x = f.x + f.w / 2; const y = f.y + f.h / 2; const a = r.in(0, 6.3); paint(p, bitOf(rim(disc(x, y, Math.min(f.w, f.h) / 2 - 1), r.in(1.5, 3.5)), (px, py) => (Math.cos(a) * (px - x) + Math.sin(a) * (py - y)) - r.in(-3, 3)), c); },
  text: (p, f, r, c) => { for (let y = f.y + 2; y < f.y + f.h; y += r.in(5, 9)) for (let x = f.x + r.in(-3, 3); x < f.x + f.w; x += r.in(3, 7)) paint(p, r.if(0.5) ? line(x, y, x + r.in(1, 3), y + r.in(-3, 3), 1.2) : rim(disc(x, y, r.in(1.5, 2.6)), 1.1), c, r.in(0.5, 1)); },
  cells: (p, f, r, c) => { const k = r.in(7, 16); const ox = r.in(0, k); const oy = r.in(0, k); const t = r.in(1, 1.8); for (let x = ox; x < p.w; x += k) paint(p, line(x, -2, x, p.h + 2, t), c); for (let y = oy; y < p.h; y += k * r.in(0.8, 1.2)) paint(p, line(-2, y, p.w + 2, y, t), c); },
  strokes: (p, f, r, c) => { for (let i = r.int(1, 5); i > 0; i--) paint(p, line(f.x + r.in(0, f.w), f.y + r.in(0, f.h), f.x + r.in(0, f.w), f.y + r.in(0, f.h), r.in(1, 4)), c); },
  blobs: (p, f, r) => { for (let i = r.int(2, 7); i > 0; i--) paint(p, (r.if(0.5) ? disc(f.x + r.in(0, f.w), f.y + r.in(0, f.h), r.in(2, f.w / 2)) : box(f.x + r.in(-5, f.w), f.y + r.in(-5, f.h), r.in(3, f.w), r.in(3, f.h), r.in(0, 6))), r.if(0.6) ? vivid(r) : gray(r, 0, 255), r.in(0.4, 1)); },
  photo: (p, f, r) => { const w = Array.from({ length: 9 }, () => { const k = r.in(0.05, 0.9); const a = r.in(0, 6.3); return { x: Math.cos(a) * k, y: Math.sin(a) * k, o: r.in(0, 6.3), a: r.in(6, 34) / (0.4 + k * 2), c: [r.in(0.4, 1.2), r.in(0.4, 1.2), r.in(0.4, 1.2)] }; }); const base = r.if(0.5) ? vivid(r) : gray(r, 40, 210); const cut = r.if(0.5) ? disc(f.x + f.w / 2, f.y + f.h / 2, Math.min(f.w, f.h) / 2) : box(f.x, f.y, f.w, f.h, r.in(0, 6)); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const d = cut(x + 0.5, y + 0.5); if (d > 0.5) continue; const v = [...base]; for (const q of w) { const s = Math.sin(x * q.x + y * q.y + q.o) * q.a; for (let i = 0; i < 3; i++) v[i] += s * q.c[i]; } blend(p, x, y, v.map((q) => Math.max(0, Math.min(255, q))), Math.min(1, 0.5 - d)); } },
};
/** Something that is no icon. */
function thingScene(kind, r) {
  const M = r.int(4, 6); const w = r.int(12, 40); const h = kind === 'switch' || r.if(0.3) ? Math.max(9, Math.round(w * r.in(0.5, 1))) : w; const page = ground(r); const f = { x: M, y: M, w, h }; const p = canvas(w + 2 * M, h + 2 * M, page);
  THINGS[kind](p, f, r, inkFor(r, page), page); if (r.if(0.12)) neighbour(p, f, r, page); return { p: finish(p, r), f };
}
module.exports = { N, dice, iconScene, thingScene, THINGS: Object.keys(THINGS) };
