'use strict';
/** What the user named exactly, before something is saved or exported, and a path in the Mac's own save window. All on a made-up computer. */
const { test } = require('node:test'); const assert = require('node:assert');
const { computer, button } = require('./helpers/computer');
const { namesIn, keeps } = require('../src/named');

const field = (label, x, y, value = '', o = {}) => ({ kind: 'text field', role: 'AXTextField', label, value, x, y, ...o });
const form = (o = {}) => [field('Title of the poster', 100, 100, 'Harvest Fair'), field('File name', 100, 140, 'untitled'), button('Export', 100, 200), button('Zoom in', 200, 200)].map((c) => ({ ...c, ...(o[c.label] || {}) }));

test('named: only what is certainly a name is taken out of a job', () => {
  const same = (job, names) => assert.deepStrictEqual(namesIn(job), names, job);
  same('Make the poster and export it as fair_poster-v2.', ['fair_poster-v2']); same('Speichere es als “Kosten Herbst” und exportiere es als herbst-plan', ['Kosten Herbst', 'herbst-plan']); same('open budget.xlsx and put a copy into /Users/kim/Work/plan.odt', ['budget', 'plan']); same('इसे harbor-map नाम से निर्यात करो', ['harbor-map']);
  for (const job of ['save it as PDF', 'send it as soon as possible, by e-mail', 'export it as read-only', "it's late, don't save", 'see https://example.org/a-b.html and mail kim_b@mail.example', 'sign up with my up-to-date address']) same(job, []);
});

test('named: a button that saves or exports at once is told from one that opens a window, or that keeps something else', () => {
  for (const l of ['Export', 'Save', 'Speichern', 'Exporter', 'Export video', '导出', 'Сохранить']) assert.ok(keeps(button(l, 1, 1)), l);
  for (const l of ['Export…', 'Save as...', 'Save password', 'Save for later', 'Cancel', 'Exposure', 'Next']) assert.ok(!keeps(button(l, 1, 1)), l); assert.ok(!keeps({ kind: 'menu item', label: 'Export' })); assert.ok(!keeps({ kind: 'text', label: 'Export' }));
});

test('live: a name from the job that was typed nowhere is told before the export, once; then the button is pressed', async () => {
  const pc = computer({ controls: form() }); await pc.begin('title it "Harvest Fair" and export it as fair_poster-v2'); const no = await pc.do('click', { name: 'Export' });
  assert.strictEqual(no.ok, false); assert.strictEqual(pc.clicks(), 0, 'nothing was exported'); assert.match(no.reason, /"fair_poster-v2" from the job was not typed so far/); assert.match(no.reason, /"File name" = "untitled"/); assert.ok(!/"Harvest Fair" and/.test(no.reason), 'what stands there is not asked for');
  assert.strictEqual((await pc.do('click', { name: 'Export' })).ok, true, 'meant so: the second press goes through'); assert.strictEqual(pc.clicks(), 1); await pc.end();
});

test('live: nothing is held when the names are typed, when they stand there, when the job names none, or when no field could take one', async () => {
  const run = async (task, controls, before = async () => {}) => { const pc = computer({ controls }); await pc.begin(task); await before(pc); const n = pc.clicks(); const r = await pc.do('click', { name: 'Export' }); await pc.end(); return [r.ok, pc.clicks() - n]; }; const job = 'export it as fair_poster-v2';
  assert.deepStrictEqual(await run(job, form({ 'File name': { value: 'fair_poster-v2.png' } })), [true, 1], 'it stands there'); assert.deepStrictEqual(await run('export the poster', form()), [true, 1], 'no name'); assert.deepStrictEqual(await run(job, [button('Export', 100, 200), field('Search', 100, 60)]), [true, 1], 'the program asks for the name later');
  assert.deepStrictEqual(await run(job, form(), async (pc) => { await pc.do('type', { text: 'fair_poster-v2' }); }), [true, 1], 'typed before, wherever'); assert.deepStrictEqual(await run('open “Old plan” and export it', form(), async (pc) => { pc.title = 'Old plan'; await pc.do('click', { name: 'Zoom in' }); pc.title = 'Export'; }), [true, 1], 'the title of a window was that name');
  const pc = computer({ controls: form() }); await pc.begin(job); assert.strictEqual((await pc.do('click', { name: 'Zoom in' })).ok, true, 'other buttons are not held'); await pc.end();
});
