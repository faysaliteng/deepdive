'use strict';
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const path = require('path');
const { load, compute, figures, page } = require('../scripts/paper'); const ROOT = path.join(__dirname, '..'); const lines = (t) => t.replace(/\r\n/g, '\n'); const read = (...f) => lines(fs.readFileSync(path.join(ROOT, ...f), 'utf8')); // git on Windows writes other line ends
const D = load(); const C = compute(D); const sum = (a) => a.reduce((x, y) => x + y, 0); const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);

test('the figures and the abstract on the website are those of the numbers', () => {
  for (const [f, svg] of Object.entries(figures(D, C))) assert.equal(read('site', 'img', f), lines(svg), `${f}: run node scripts/paper.js`);
  assert.equal(lines(page(C)), read('site', 'paper.html'), 'site/paper.html: run node scripts/paper.js'); assert.ok(!/[{}]/.test(C.abstract));
});

test('the seconds of the single pages add up to the time of the run, and so do the solved ones', () => {
  for (const [race, by] of [[D.race24, 0.6], [D.race25, 0.6]]) for (const p of race.programs) if (p.pages) { near(sum(p.pages.seconds), p.seconds, by, `${p.name} ${p.version}`); assert.equal(p.pages.solved.filter(Boolean).length, p.solved, p.name); }
  for (const r of D.draw30.runs) if (r.pageSeconds) { near(sum(r.pageSeconds), r.seconds, 0.6, r.id); assert.equal([...r.pageSolved].filter((x) => x === '1').length, r.solved, r.id); }
  const J = D.jobs101; assert.deepEqual([sum(J.groups.map((g) => g.n)), sum(J.groups.map((g) => g.first)), sum(J.groups.map((g) => g.newest))], [J.of, J.first, J.newest]);
});

test('the jobs of the paper are those of the website', () => {
  const { about, jobs } = JSON.parse(read('site', 'scenarios.json')); assert.deepEqual([about.firstTry.right, about.sum.right, about.sum.of, about.void], [D.jobs101.first, D.jobs101.newest, D.jobs101.of, D.jobs101.plays.void]); assert.equal(jobs.filter((j) => j.first.good).length, D.jobs101.first);
});

test('the main table of the page is made of the numbers of the paper', () => {
  const rows = JSON.parse(read('site', 'tables.json')).paper.rows.map((r) => (r.cells || r).map((c) => c.replace(/<\/?b>/g, ''))); const time = (s) => `${Math.round(s).toLocaleString('en-US')} s`;
  const want = [...D.race24.programs.filter((p) => p.pages && p.pages.seconds.length === 26).map((p) => [`${p.name} ${p.version}`, p]), ...D.skydive.rows.map((r) => [r.program, r])]; assert.equal(rows.length, want.length);
  want.forEach(([name, p], i) => { assert.ok(rows[i][0].startsWith(name), `${rows[i][0]}: ${name}`); assert.deepEqual(rows[i].slice(2), [`${p.solved} of 26`, time(p.seconds), String(p.wrong)], name); });
});

test('what has not been measured is not shown, and a half-filled row stops the building', () => {
  if (!D.arena.show) { assert.equal(D.arena.swoopdive, null); assert.ok(!('SwoopDive' in C.arena)); } else assert.equal(D.arena.swoopdive.length, 13);
  if (!D.duels.show) assert.deepEqual(D.duels.rows, []); else for (const r of D.duels.rows) for (const k of ['program', 'version', 'ai', 'solved', 'of', 'seconds', 'wrong']) assert.ok(r[k] !== undefined, k);
  assert.throws(() => compute({ ...D, arena: { ...D.arena, show: true, swoopdive: [1, 2, 3] } }), /13 numbers/);
});

test('the paper names nobody and praises nothing', () => {
  const text = ['paper.typ', 'abstract.txt', 'numbers.md', 'data.json'].map((f) => read('docs', 'paper', f)).join('\n') + read('site', 'paper.html');
  assert.ok(!/\/Users\/|\/private\/|\b(?:sk|key)-[a-z0-9]{12}|\b(?:best|perfect|bug[- ]free|guaranteed)\b/i.test(text), (/.{30}(?:\/Users\/|\/private\/|\b(?:best|perfect|bug[- ]free|guaranteed)\b).{20}/i.exec(text) || [])[0]);
  assert.ok(fs.statSync(path.join(ROOT, 'docs', 'paper', 'swoopdive-paper.pdf')).size < 2 * 1024 * 1024);
});
