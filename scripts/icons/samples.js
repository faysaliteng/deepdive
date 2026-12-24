'use strict';
/**
 * Makes the pictures the network learns from: node samples.js <folder with index.tsv and masks.bin>... --collections a,b,c --out file
 * Every picture goes the way it goes in the product: a scene, a cut-out, `drawings` of src/icons.js.
 */
const fs = require('fs'); const path = require('path'); const { drawings, SIDE } = require('../../src/icons'); const { N, dice, iconScene, thingScene, THINGS } = require('./scene');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const dirs = process.argv.slice(2).filter((a, i, l) => !a.startsWith('--') && !(l[i - 1] || '').startsWith('--')); const want = new Set(arg('collections', '').split(',')); const out = arg('out'); const k = Number(arg('times', 1)); const seed = Number(arg('seed', 1));
const names = fs.readFileSync(path.join(__dirname, 'meanings.txt'), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split(' | ')[0]); const NONE = names.length; const r = dice(seed);
const by = names.map(() => []); const other = []; const letters = [];
for (const d of dirs) {
  const masks = fs.readFileSync(path.join(d, 'masks.bin'));
  for (const l of fs.readFileSync(path.join(d, 'index.tsv'), 'utf8').trim().split('\n')) { const [i, c, , , m] = l.split('\t'); if (!want.has(c)) continue; const mask = masks.subarray(i * N * N, i * N * N + N * N); if (m !== '-') by[names.indexOf(m)].push(mask); else (c.startsWith('letters') ? letters : other).push(mask); }
}
const fd = fs.openSync(out, 'w'); const REC = 2 + SIDE * SIDE; let buf = Buffer.alloc(REC * 4096); let at = 0; let n = 0; const count = new Array(NONE + 1).fill(0);
const put = (pic, label) => { buf.writeUInt16LE(label, at); for (let i = 0; i < SIDE * SIDE; i++) buf[at + 2 + i] = Math.max(0, Math.min(255, Math.round(pic[i] * 255))); at += REC; n++; count[label]++; if (at === buf.length) { fs.writeSync(fd, buf); at = 0; } };
const scene = (s, label) => { for (const q of drawings(s.p, s.f)) { if (/inside/.test(q.how) && !s.ring && label !== NONE) continue; if (/whole/.test(q.how) && label !== NONE && r.if(0.4)) continue; put(q.pic, label); } };
const jobs = []; by.forEach((l, m) => { const most = Math.round(Math.min(900, Math.max(260, l.length * 30)) * k); for (let i = 0; i < most && l.length; i++) jobs.push([l, m]); });
for (let i = 0; i < other.length * 9 * k; i++) jobs.push([other, NONE]); for (let i = 0; i < letters.length * 10 * k; i++) jobs.push([letters, NONE]); for (let i = 0; i < 30000 * k; i++) jobs.push([null, NONE]);
for (const [l, m] of jobs) scene(l ? iconScene(r.of(l), r, { bend: r.if(0.8) }) : thingScene(r.of(THINGS), r), m);
fs.writeSync(fd, buf, 0, at); fs.closeSync(fd); console.log(`${n} pictures, ${NONE} meanings, ${count[NONE]} of none; without any drawing: ${names.filter((_, i) => !by[i].length).join(' ') || 'nothing'}`);
