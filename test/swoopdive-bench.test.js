'use strict';
/** The random test's own arithmetic and its little server; the pages themselves are tried with `npm run bench`. */
const test = require('node:test'); const assert = require('node:assert'); const { serve, pagesOf, officeOf, inFront, TASKS } = require('../bench/run');

test('bench: it begins only when its page is the window in front', () => {
  assert.strictEqual(inFront([]), false, 'a page that says nothing is not in front'); assert.strictEqual(inFront([{ k: 'page' }, { k: 'behind' }]), false);
  assert.strictEqual(inFront([{ k: 'behind' }, { k: 'front' }, { k: 'm' }]), true); assert.strictEqual(inFront([{ k: 'front' }, { k: 'behind' }]), false, 'what it said last counts');
});

test('bench: both pages a run can open with say whether they are in front', async () => {
  const s = await serve(); const vm = require('node:vm');
  try {
    const at = `http://127.0.0.1:${s.port}`; const front = await (await fetch(`${at}/front.js`)).text();
    for (const p of ['start', 'work']) {
      const page = await (await fetch(`${at}/${p}.html?seed=a`)).text(); const own = page.search(/const tell =|<script src="common\.js">/); const i = page.indexOf('<script src="front.js"></script>');
      assert.ok(own > 0 && i > own, `${p}.html loads front.js after its own tell`);
    }
    const told = []; let again; const document = { hidden: false, focus: false, hasFocus() { return this.focus; } };
    vm.runInNewContext(front, { document, tell: (k) => told.push(k), setInterval: (f) => { again = f; } });
    again(); document.focus = true; again(); again(); document.hidden = true; again();
    assert.deepStrictEqual(told, ['behind', 'front', 'behind'], 'at once, and then only what changes');
  } finally { s.close(); }
});

test('bench: the pages come from this computer only, and what they tell is heard', async () => {
  const s = await serve();
  try {
    const at = `http://127.0.0.1:${s.port}`;
    for (const p of ['start', 'draw', 'end', 'work']) { const r = await fetch(`${at}/${p}.html?seed=a`); assert.strictEqual(r.status, 200, p); assert.match(await r.text(), /<title>Test row<\/title>/); }
    for (const p of ['/nothing.html', '/../run.js', '/%2e%2e/run.js']) assert.strictEqual((await fetch(at + p)).status, 204, p);
    const heard = s.wait((x) => x.k === 'all', 3000); await fetch(`${at}/log?run=x`, { method: 'POST', body: 'no json' }); await fetch(`${at}/log?run=x`, { method: 'POST', body: JSON.stringify([{ t: 1, k: 'all' }]) });
    assert.strictEqual(await heard, true); assert.strictEqual(s.told.length, 1); assert.strictEqual(await s.wait((x) => x.k === 'never', 30), false);
  } finally { s.close(); }
});
test('bench: a page that was loaded anew counts from its first moment, one that ran out of time is not solved', () => {
  const told = [{ k: 'task', n: 0, t: 1000 }, { k: 'over', how: 'done', task: 'button', level: 1, n: 0, ms: 1500, bad: 0, t: 2500 }, { k: 'task', n: 1, t: 3000 }, { k: 'task', n: 1, t: 7000 }, { k: 'over', how: 'done', task: 'pairs', level: 4, n: 1, ms: 2000, bad: 2, t: 9000 }, { k: 'over', how: 'late', task: 'snake', level: 5, n: 2, ms: 60000, bad: 1, t: 70000 }];
  assert.deepStrictEqual(pagesOf(told), [{ page: 'button', level: 1, solved: true, seconds: 1.5, wrong: 0 }, { page: 'pairs', level: 4, solved: true, seconds: 6, wrong: 2 }, { page: 'snake', level: 5, solved: false, seconds: 60, wrong: 1 }]);
  assert.strictEqual(officeOf([{ k: 'down' }]), null); assert.deepStrictEqual(officeOf([{ k: 'down' }, { k: 'finish', ms: 33640, jobs: ['spam', 'sum'], bad: ['sum'] }]), { jobs: ['spam', 'sum'], right: 1, seconds: 33.6, wrong: ['sum'], clicks: 1 });
  const bad = ['setting sound: true instead of false', 'setting volume: 21 instead of 59', 'mail Prize Office 39: in/ instead of gone/', 'mail Prize Office 73: in/ instead of gone/']; assert.strictEqual(officeOf([{ k: 'finish', ms: 1, jobs: ['spam', 'sum', 'settings'], bad }]).right, 1, 'one task that went wrong counts once');
});
test('bench: what SwoopDive is told names no page and no answer', () => { for (const t of Object.values(TASKS)) assert.doesNotMatch(t, /drag|snake|pair|tile|maze|slider|colou?r|mail|board/i); });

test('bench: --help only tells how it is used, and nothing is started', () => {
  const r = require('node:child_process').spawnSync(process.execPath, [require('node:path').join(__dirname, '../bench/run.js'), '--help'], { encoding: 'utf8', timeout: 10000 });
  assert.strictEqual(r.status, 0); assert.match(r.stdout, /npm run bench -- --office/); assert.doesNotMatch(r.stdout, /Draw /);
});
