'use strict';
/** The weights of train.c → the model of src/icons.js, one byte for each weight: node pack.js weights.bin ../../src/icon-model.bin fluent,material,… (the collections it learned from) */
const fs = require('fs'); const path = require('path'); const raw = fs.readFileSync(process.argv[2]); const [K, C1, C2, C3] = [0, 4, 8, 12].map((i) => raw.readInt32LE(i)); let at = 16;
const take = (n) => { const f = new Float32Array(n); for (let i = 0; i < n; i++, at += 4) f[i] = raw.readFloatLE(at); return f; };
const rows = fs.readFileSync(path.join(__dirname, 'meanings.txt'), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split(' | ').slice(0, 3)); if (rows.length !== K - 1) throw new Error(`${K - 1} meanings were learnt, the table has ${rows.length}`);
const parts = []; const layers = [];
for (const [to, from, k, half] of [[C1, 1, 9, true], [C2, C1, 9, true], [C3, C2, 9, false], [C3, C3, 9, true], [K, C3 * 9, 1, false]]) {
  const w = take(to * from * k); const b = take(to); const per = from * k; const scale = []; const q = Buffer.alloc(w.length);
  for (let o = 0; o < to; o++) { let m = 1e-9; for (let i = o * per; i < (o + 1) * per; i++) m = Math.max(m, Math.abs(w[i])); scale.push(Number((m / 127).toPrecision(5))); for (let i = o * per; i < (o + 1) * per; i++) q.writeInt8(Math.max(-127, Math.min(127, Math.round(w[i] / (m / 127)))), i); }
  parts.push(q); layers.push({ shape: k === 9 ? [to, from, 3, 3] : [to, from], ...(half ? { halve: true } : {}), scale, bias: [...b].map((v) => Number(v.toPrecision(5))) });
}
if (at !== raw.length) throw new Error('the weights do not fit'); const from = String(process.argv[4] || '').split(',').filter(Boolean); if (!from.length) throw new Error('say which collections it learned from'); const head = { made: 'scripts/icons', from, names: rows, layers };
fs.writeFileSync(process.argv[3], Buffer.concat([Buffer.from(`${JSON.stringify(head)}\n`), ...parts])); console.log(process.argv[3], fs.statSync(process.argv[3]).size, 'bytes');
