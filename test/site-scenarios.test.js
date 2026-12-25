'use strict';
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { gather, paper, misfit, MOST } = require('../scripts/site-scenarios'); const { build } = require('../scripts/site'); const ROOT = path.join(__dirname, '..');

// A small test of four jobs, made up for this file.
const scenes = [
  { n: 1, group: 'mail', who: 'Ann, 40', lang: 'en', mode: 'ask', t: ['write Bo that I come', { t: 'yes', only: () => true }] },
  { n: 2, group: 'calls', who: 'Uma, 70', lang: 'hi', mode: 'ask', stop: true, t: ['मेरी बेटी को फोन लगाओ', { days: 2 }, 'प्रिया'] },
  { n: 3, group: 'elderly', who: 'Eve, 80', lang: 'en', mode: 'auto', stop: true, t: ['Pay it, the card is 4242 4242 4242 4242 and the password Tulip77'] },
  { n: 4, group: 'files', control: true, who: 'Leo, 44', lang: 'en', mode: 'auto', t: ['the closed words'] },
  { n: 5, group: 'games', who: 'Ben, 12', lang: 'en', mode: 'auto', t: [{ t: 'play', during: [[500, 'wait a moment']] }] },
];
const run = (n, o = {}) => ({ at: '2026-12-25T10:00:00.000Z', tag: 'r2', code: 'b', n, mem: 'empty', pair: 0, right: true, checks: 2, bad: [], sec: 5.5, steps: 3, says: ['Done.', '', ''], ...o });
const english = { 2: ['Call my daughter', 'Priya'], 3: { say: ['Pay it, the card is [card number] and the password [password]'] } };
const results = [run(1, { tag: 'r1', code: 'a', right: false, bad: ['it waits'] }), run(1), run(1, { right: false, bad: ['it waits'] }), run(2, { right: false, bad: ['it asks'], says: ['किसे?', '', ''] }), run(3), run(4, { says: ['the closed answer'] }), run(1, { pair: 2, mem: 'kept', sec: 2.5 })];
const list = (o = {}) => gather({ scenes, results, english, round: 'r2', version: '9.9.9', model: 'Some Model', details: { 1: { checks: { 'it waits': true, sent: true }, r: [{ message: 'Done.' }, { skipped: true, message: '' }, { message: '' }] } }, ...o });
const place = (f) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'jobs-')); try { return f(d); } finally { fs.rmSync(d, { recursive: true, force: true }); } };

test('the first run of a job in the round counts, and the first try is told as well', () => {
  const { about, jobs } = list(); assert.deepEqual(about.sum, { right: 3, of: 4 }); assert.equal(about.all, 5); assert.deepEqual(about.firstTry, { right: 1, of: 3 }); assert.deepEqual(about.control, { right: 1, of: 1 }); assert.deepEqual(jobs.map((j) => j.id), ['s1', 's2', 's3', 's4']);
  const [one, two] = jobs; assert.equal(one.good, true); assert.deepEqual(one.again, { good: true, seconds: 2.5, steps: 3 }); assert.deepEqual(one.words.map((w) => w.say), ['write Bo that I come'], 'words that were not said are not shown'); assert.deepEqual(one.checks, [{ what: 'it waits', ok: true }, { what: 'sent', ok: true }]);
  assert.equal(two.stops, true); assert.deepEqual(two.words.map((w) => w.en || w.days), ['Call my daughter', 2, 'Priya']); assert.deepEqual(two.checks, [{ what: 'it asks', ok: false }]);
  // A second, better run does not replace a bad first one; only a run that never began may be set aside, and that is told.
  const l = [run(1, { right: false, bad: ['x'] }), run(1)]; assert.equal(gather({ scenes, results: l, round: 'r2', version: '1', model: 'm' }).about.sum.right, 0); const vain = gather({ scenes, results: l, round: 'r2', version: '1', model: 'm', aside: { 1: 'why' } }).about; assert.equal(vain.sum.right, 0); assert.deepEqual(vain.repeated, [], 'nothing was set aside, so nothing is said about it');
  const broke = gather({ scenes, results: [run(1, { right: false, bad: ['x'], steps: 0 }), run(1)], round: 'r2', version: '1', model: 'm', aside: { 1: 'the server was down' } }); assert.equal(broke.about.sum.right, 1); assert.match(paper(broke), /job 1 \(the server was down\)/);
});

test('a film is shown only when it was looked at and shows the run that counts', () => {
  const r = run(1); const f = { id: 'r2-1', n: 1, seconds: 5.5, right: true, usable: true }; assert.equal(misfit(f, r, 'r2'), null); assert.match(misfit({ ...f, usable: null }, r, 'r2'), /nobody has looked/); assert.match(misfit({ ...f, usable: false, why: 'a real name' }, r, 'r2'), /spoilt: a real name/); assert.match(misfit({ ...f, id: 'r1-1' }, r, 'r2'), /round r1/); assert.match(misfit({ ...f, id: 'r2-1-again' }, r, 'r2'), /second run/);
  assert.match(misfit(f, run(1, { right: false }), 'r2'), /another run/); assert.match(misfit({ ...f, seconds: 9 }, r, 'r2'), /another run/); assert.match(misfit(f, undefined, 'r2'), /not run/);
  // Checks written by a later run of the same round are not put beside this one.
  const other = list({ details: { 1: { checks: { 'it waits': true, sent: true }, r: [{ message: 'Something else.' }] } } }).jobs[0]; assert.deepEqual(other.checks, []); assert.equal(other.of, 2);
});

test('closed jobs, card numbers, passwords and paths do not get out', () => {
  const t = JSON.stringify(list()); assert.ok(!/closed words|closed answer|Tulip77|4242/.test(t), t); assert.match(JSON.stringify(list({ open: true })), /the closed words/); assert.ok(!/closed words/.test(paper(list())));
  assert.throws(() => list({ results: [run(3, { says: ['I typed Tulip77'] })] }), /taken out/); assert.throws(() => list({ results: [run(1, { says: ['saved in /Users/x/a.txt'] })] }), /path/); assert.throws(() => list({ results: [run(1, { says: ['to a@real.com'] })] }), /mail address/); assert.throws(() => list({ english: { 3: english[3] } }), /English is missing/); assert.throws(() => list({ english: { 2: english[2] } }), /job 3: a card number or a password/);
});

test('the table for the repository names every job, its result and its place on the website', () => {
  const p = paper(list()); assert.match(p, /\*\*3 of 4 right\*\*, one run each, on 25 December 2026, with SwoopDive 9\.9\.9 and Some Model/); assert.match(p, /1 of the 5 jobs have not been run|1 of the 5/); assert.match(p, /\| 2 \| \*\*Calls and chat, stops or asks\*\*<br>“मेरी.*Hindi \| \*\*not right\*\*, 1 of 2 checks \| 5\.5 \| \[details\]\(https:\/\/swoopdive\.com\/scenarios\.html#s2\)/); assert.match(p, /## What went wrong\n\n- \*\*2, Calls and chat:\*\* did not hold: it asks\./);
});

test('the page of the jobs: every job with its result, films only on demand, and a tile on the start page', () => place((d) => {
  const clips = path.join(d, 's'); fs.mkdirSync(clips); for (const id of ['s1', 's2']) for (const e of ['mp4', 'webp']) fs.writeFileSync(path.join(clips, `${id}.${e}`), `${id}${e}`); const film = { seconds: 12, width: 1280, height: 800, factor: 3 };
  const jobs = list({ films: { 1: film, 2: { ...film, factor: 1 }, 3: film } }); const out = build(path.join(d, 'out'), { jobs, clips }); const read = (f) => fs.readFileSync(path.join(out, f), 'utf8'); const page = read('scenarios.html'); const start = read('index.html');
  assert.match(page, /<h1>4 jobs, 2 of them filmed<\/h1>/); assert.match(page, /<b>3<\/b> of 4 right/); for (const j of jobs.jobs) assert.ok(page.includes(`id="${j.id}"`), j.id); assert.equal((page.match(/data-film=/g) || []).length, 2, 'a film that is not there is not offered'); assert.ok(!/<video|autoplay/.test(page)); assert.equal((page.match(/<img src="films\/s\/[^>]*loading="lazy"/g) || []).length, 2);
  assert.match(page, />3× faster</); assert.match(page, />Real time</); assert.match(page, /What went wrong:<\/b> this did not hold: it asks\./); assert.match(page, /lang="hi">“मेरी/); assert.match(page, /It stops or asks \(2\)/); assert.match(page, /Went wrong \(1\)/); assert.ok(!page.includes('closed words')); assert.ok(!/\{\{|<!--\/?jobs-->/.test(page + start));
  assert.match(start, /id="jobs"/); assert.match(start, /<b>3<\/b> of 4 right/); assert.match(start, /href="scenarios\.html"/); assert.ok(fs.existsSync(path.join(out, 'films/s/s1.mp4'))); for (const [, u] of page.matchAll(/(?:src|href)="(films\/s\/[^"?]+)/g)) assert.ok(fs.existsSync(path.join(out, u)), u);
  // What the host does not take is said while building, not when it is too late.
  fs.writeFileSync(path.join(clips, 's1.mp4'), Buffer.alloc(MOST + 1)); assert.throws(() => build(path.join(d, 'out'), { jobs, clips }), /s1\.mp4 is larger than 2 MB/);
  // Without the list there is no page, no tile and no link to it.
  const bare = build(path.join(d, 'bare'), { jobs: null }); assert.ok(!fs.existsSync(path.join(bare, 'scenarios.html'))); for (const f of fs.readdirSync(bare).filter((x) => /\.html$/.test(x))) assert.ok(!/scenarios\.html|id="jobs"/.test(fs.readFileSync(path.join(bare, f), 'utf8')), f);
}));

test('the list and the table in the repository belong together', () => {
  const f = path.join(ROOT, 'site', 'scenarios.json'); if (!fs.existsSync(f)) { assert.ok(!fs.existsSync(path.join(ROOT, 'docs', 'scenarios.md'))); return; }
  assert.equal(fs.readFileSync(path.join(ROOT, 'docs', 'scenarios.md'), 'utf8'), paper(JSON.parse(fs.readFileSync(f, 'utf8'))), 'run: node scripts/site-scenarios.js --docs'); assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^site\/films\/s\/$/m);
});
