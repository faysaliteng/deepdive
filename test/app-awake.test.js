'use strict';
const { test } = require('node:test'); const assert = require('node:assert'); const fs = require('node:fs'); const path = require('node:path'); const { createAwake } = require('../app/lib/awake');
const made = (mode) => { const now = new Set(); let n = 0; const kinds = []; const a = createAwake({ mode, blocker: { start: (k) => { kinds.push(k); now.add(++n); return n; }, stop: (id) => { assert.ok(now.delete(id), 'only what it started'); } } }); return { a, now, kinds }; };

test('awake: while a job runs, and not a moment longer', () => {
  const { a, now, kinds } = made('job'); assert.strictEqual(now.size, 0); a.work('job', true); a.work('job', true); assert.strictEqual(now.size, 1, 'once, however often it is told'); assert.deepStrictEqual(kinds, ['prevent-display-sleep']);
  a.work('facts', true); a.work('job', false); assert.ok(a.on(), 'it still listens'); a.work('facts', false); assert.strictEqual(now.size, 0); a.work('job', false); assert.ok(!a.on());
});
test('awake: as long as SwoopDive is open, or never; changed in the middle of a job it counts at once', () => {
  const { a, now } = made('off'); a.work('job', true); assert.strictEqual(now.size, 0); a.choose('job'); assert.strictEqual(now.size, 1); a.choose('open'); a.work('job', false); assert.strictEqual(now.size, 1, 'the same one goes on'); a.choose('off'); assert.strictEqual(now.size, 0);
  a.choose('open'); assert.strictEqual(now.size, 1); a.close(); assert.strictEqual(now.size, 0, 'nothing is left when it is closed');
});
test('awake: it stands in the settings, with a value for each choice, and a wrong one is not taken', () => {
  const html = fs.readFileSync(path.join(__dirname, '../app/ui/index.html'), 'utf8'); const box = /<select id="awake">(.*?)<\/select>/s.exec(html)[1]; const { DEFAULTS } = require('../app/lib/store'); const allowed = /awake: \[([^\]]*)\]/.exec(fs.readFileSync(path.join(__dirname, '../app/lib/store.js'), 'utf8'))[1].match(/\w+/g); const values = [...box.matchAll(/value="(\w+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(values, allowed); assert.strictEqual(DEFAULTS.awake, 'job'); const ui = fs.readFileSync(path.join(__dirname, '../app/ui/app.js'), 'utf8'); const how = /awake: \{ job: '.*?' \} \}/s.exec(ui)[0]; for (const v of values) assert.ok(how.includes(`${v}: '`), v);
});
