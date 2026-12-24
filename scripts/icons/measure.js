'use strict';
/**
 * How well are icons named that the model has never seen? node measure.js <model> <folder>... --known a,b,c [--other d] [--letters e] [--each 4]
 * Known: drawings with a meaning of the table. Other: icons with a meaning the table does not have. Whatever is no icon comes from scene.js.
 */
const fs = require('fs'); const path = require('path'); const { votes, readModel } = require('../../src/icons'); const { N, dice, iconScene, thingScene, THINGS } = require('./scene');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const [file, ...dirs] = process.argv.slice(2).filter((a, i, l) => !a.startsWith('--') && !(l[i - 1] || '').startsWith('--')); const model = readModel(fs.readFileSync(file)); const NONE = model.names.length; const idOf = new Map(model.names.map((n, i) => [n[0], i])); const r = dice(Number(arg('seed', 99)));
const known = arg('known', '').split(',').filter(Boolean); const other = arg('other', arg('known', '')).split(',').filter(Boolean); const letters = arg('letters', 'letters-test').split(','); const each = Number(arg('each', 4));
const rows = []; for (const d of dirs) { const masks = fs.readFileSync(path.join(d, 'masks.bin')); for (const l of fs.readFileSync(path.join(d, 'index.tsv'), 'utf8').trim().split('\n')) { const [i, c, name, style, m] = l.split('\t'); rows.push({ c, name, style, m, mask: masks.subarray(i * N * N, i * N * N + N * N) }); } }
let ms = 0; let n = 0; const seen = [];
const look = (s, want, group, name) => { const t = process.hrtime.bigint(); const v = votes(model, s.p, s.f); ms += Number(process.hrtime.bigint() - t) / 1e6; n++; seen.push({ v, want, group, name }); };
for (const q of rows) {
  if (q.m !== '-' && known.includes(q.c)) for (let i = 0; i < each; i++) { const size = 14 + 18 * (i + r()) / each; look(iconScene(q.mask, r, { size }), idOf.get(q.m), size < 18 ? '14-18' : size < 24 ? '18-24' : '24-32', `${q.c}:${q.name}/${q.style}`); }
  if (q.m === '-' && other.includes(q.c)) for (let i = 0; i < Math.max(1, each >> 1); i++) look(iconScene(q.mask, r), NONE, 'other icons', `${q.c}:${q.name}/${q.style}`);
  if (letters.includes(q.c)) for (let i = 0; i < each; i++) look(iconScene(q.mask, r), NONE, 'letters', q.name);
}
for (const k of THINGS) for (let i = 0; i < 60 * each; i++) look(thingScene(k, r), NONE, k, k);
fs.writeFileSync(arg('out', '/dev/null'), JSON.stringify(seen));
const { decide } = require('../../src/icons'); const pc = (a, b) => `${b ? (100 * a / b).toFixed(1) : '-'}%`.padStart(6);
const icons = seen.filter((s) => s.want !== NONE); const first = (s) => { let b = null; for (const x of s.v) { const [i, p] = x.i === NONE ? [x.next, x.q] : [x.i, x.p]; if (!b || p > b[1]) b = [i, p]; } return b ? b[0] : -1; };
console.log(`${icons.length} cut-outs with a known icon, ${seen.length - icons.length} without; ${(ms / n).toFixed(2)} ms each`); console.log(`the first answer is right: ${pc(icons.filter((s) => first(s) === s.want).length, icons.length)}`, ['14-18', '18-24', '24-32'].map((g) => { const l = icons.filter((s) => s.group === g); return `${g} px ${pc(l.filter((s) => first(s) === s.want).length, l.length)}`; }).join('  '));
const groups = ['other icons', 'letters']; const rest = (s) => s.want === NONE && !groups.includes(s.group);
console.log('sure from | named right | named wrong | of 100 names wrong || a name for: other icons | letters | what is no icon');
for (const t of (arg('at', '0.5,0.6,0.7,0.8,0.85,0.9,0.93,0.95')).split(',').map(Number)) {
  const say = new Map(seen.map((s) => [s, decide(s.v, NONE, t)])); const ok = icons.filter((s) => say.get(s) === s.want).length; const bad = icons.filter((s) => say.get(s) != null && say.get(s) !== s.want).length; const f = (l) => pc(l.filter((s) => say.get(s) != null).length, l.length);
  console.log(String(t).padEnd(9), '|', pc(ok, icons.length), '     |', pc(bad, icons.length), '     |', pc(bad, ok + bad), '            ||', f(seen.filter((s) => s.group === 'other icons')), '                 |', f(seen.filter((s) => s.group === 'letters')), '  |', f(seen.filter(rest)));
}
if (arg('why')) {
  const t = Number(arg('why')); const c = new Map(); const o = new Map(); const th = new Map(); for (const s of seen) { const a = decide(s.v, NONE, t); if (a == null || a === s.want) continue; const m = s.want === NONE ? (rest(s) ? th : o) : c; const k = `${s.want === NONE ? s.name.replace(/\/.*/, '') : model.names[s.want][0]} -> ${model.names[a][0]}`; m.set(k, (m.get(k) || 0) + 1); }
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => `${a} ${b}`).join(', '); console.log('\nmixed up:', top(c, 70)); console.log('\nother icons and letters:', top(o, 50)); console.log('\nno icons:', top(th, 40));
  const miss = new Map(); for (const s of icons) { const m = miss.get(s.want) || [0, 0]; m[1]++; if (decide(s.v, NONE, t) === s.want) m[0]++; miss.set(s.want, m); } console.log('\nseldom named:', [...miss].sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 50).map(([i, m]) => `${model.names[i][0]} ${m[0]}/${m[1]}`).join(', '));
}
