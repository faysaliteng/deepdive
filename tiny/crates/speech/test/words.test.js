'use strict';
/** The rules for words (a call, a stop, a whole order) give the same answers in the worker's own JavaScript engine as in Node: every quoted text of the voice tests, every word list, and what the names are put into sounds as. */
const { test } = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const path = require('path'); const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..', '..', '..', '..'); const lib = (f) => path.join(root, 'app', 'lib', f); const BIN = process.env.SPEECH_WORDS;
test('words: the same answers as in Node', { skip: !BIN && 'SPEECH_WORDS: the built example `words`' }, () => {
  const words = require(lib('words.js')); const texts = new Set(words.STOP);
  for (const f of fs.readdirSync(path.join(root, 'test')).filter((x) => /voice|own-name|quick|words|hear|correct|call/.test(x) && x.endsWith('.js')).concat(['../app/lib/words.js', '../app/lib/quick.js', '../app/lib/wording.js', '../app/lib/names.js'])) for (const m of fs.readFileSync(path.join(root, 'test', f), 'utf8').matchAll(/'((?:[^'\\\n]|\\.){1,160})'|"((?:[^"\\\n]|\\.){1,160})"|`([^`$\\\n]{1,160})`/g)) texts.add((m[1] || m[2] || m[3]).replace(/\\(.)/g, '$1'));
  const ask = []; const put = (f, n, ...a) => ask.push([f, n, a]); const names = [['SwoopDive', []], ['Minu', ['me new', 'menu']], ['Diva', []], ['Mein Freund', []]];
  for (const name of names) { put('/app/lib/words.js', 'nameIs', ...name); for (const t of texts) { for (const n of ['called', 'calledBoth', 'calledOther', 'isStop', 'nearlyStop', 'hasStop', ...(name === names[0] ? ['isBye', 'isPause', 'isGoOn', 'flat', 'sound', 'wantsShown'] : [])]) put('/app/lib/words.js', n, t); if (name === names[0]) for (const p of ['darwin', 'win32']) put('/app/lib/quick.js', 'heard', t, p); } }
  for (const n of ['Diva', 'Minu', 'Jane', 'Chloé', 'Zoë', 'Xavier', 'Маша', 'Mein Freund', 'SwoopDive', 'Bo']) put('/app/lib/spotter.js', 'lines', n);
  const r = spawnSync(BIN, [], { input: ask.map(([f, n, a]) => `${f}\t${n}\t${JSON.stringify(a)}\n`).join(''), encoding: 'utf8', maxBuffer: 1 << 28 }); assert.strictEqual(r.status, 0, r.stderr); const got = r.stdout.split('\n'); const wrong = []; let t = 0;
  ask.forEach(([f, n, a], i) => { const t0 = process.hrtime.bigint(); const want = JSON.stringify(require(path.join(root, f))[n](...a)) ?? 'undefined'; t += Number(process.hrtime.bigint() - t0); if (got[i] !== want) wrong.push(`${n}(${JSON.stringify(a)}): ${got[i]} instead of ${want}`); });
  console.log(`${texts.size} texts, ${ask.length} answers, ${wrong.length} different`); assert.deepStrictEqual(wrong.slice(0, 20), []);
});
