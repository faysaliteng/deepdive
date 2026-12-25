'use strict';
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { gather, gatherTotal, newest, tell, paper, misfit, MOST } = require('../scripts/site-scenarios'); const { build } = require('../scripts/site'); const ROOT = path.join(__dirname, '..');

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

test('the end of a card and the folder of the test are written as one says them', () => {
  const said = (n, text) => JSON.stringify(list({ results: [run(n, { says: [text] })] }));
  assert.match(said(1, 'Saved as letter.odt in the folder /private/tmp/a-1/x/work/62.'), /in the folder \[the test's folder\]\./); assert.match(said(1, 'Saved /private/tmp/a-1/x/work/62/letter.odt.'), /Saved letter\.odt\./); assert.match(said(1, 'It is in /private/tmp/a-1/x/work/62/.'), /It is in \[the test's folder\]\./);
  assert.throws(() => said(1, 'Saved in /private/tmp/other/letter.odt'), /path/); assert.match(said(3, 'Paid with the card ending 4242.'), /ending 4242/); assert.throws(() => said(3, 'Paid with the card ending in 4242, password Tulip77'), /taken out/);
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

// The same jobs in several rounds: 1 was wrong at first by our own check, 2 went wrong later, 4 is the control set, 5 waits, 6 was filmed apart; a run through broken equipment is no run.
const more = [...scenes.slice(0, 4), { ...scenes[4], v11: true }, { n: 6, group: 'games', who: 'Ben, 12', lang: 'en', mode: 'auto', t: ['chess'] }];
const rounds = [run(1, { tag: 'p1', right: false, bad: ['it waits'], test: 'our check' }), run(2, { tag: 'r1', says: ['किसे?', '', ''] }), run(3, { tag: 'r1' }), run(4, { tag: 'r1', right: false, bad: ['x'] }), run(1, { tag: 'r3', void: 'the helper was gone', right: false }), run(1, { tag: 'r3', sec: 7 }), run(1, { tag: 'r3', right: false, bad: ['it waits'] }), run(3, { tag: 'r2', pair: 1, sec: 9 }), run(3, { tag: 'r2', pair: 2, mem: 'kept', knew: '0 facts, 1 ways', sec: 4 }), run(2, { tag: 'r10', right: false, bad: ['it asks'], says: ['किसे?', '', ''] }), run(4, { tag: 'r10', mem: 'kept' })];
const says = (n, round, right, first, o = {}) => ({ n, round, code: 'b', right, seconds: 5.5, first: { round: first[0], right: first[1] }, film: `${round}-${n}`, filmOfThisRun: true, ...o }); const total = [says(1, 'r3', true, ['p1', false], { seconds: 7 }), says(2, 'r10', false, ['r1', true]), says(3, 'r2', true, ['r1', true], { seconds: 9 }), says(4, 'r10', true, ['r1', false])];
const reasons = { wrong: { 2: 'It called at once.' }, apart: { 6: 'chess, see [the film](https://swoopdive.com/#chess).' } }; const several = (o = {}) => gatherTotal({ scenes: more, results: rounds, total, english, version: '9.9.9', model: 'Some Model', open: true, why: reasons, ...o });

test('of several rounds the first run of the newest one counts, wrong stays wrong, and the first try is told', () => {
  const { about, jobs } = several(); assert.deepEqual(jobs.map((j) => [j.n, j.good, j.seconds]), [[1, true, 7], [2, false, 5.5], [3, true, 9], [4, true, 5.5]]); assert.deepEqual(about.sum, { right: 3, of: 4 }); assert.deepEqual(about.firstTry, { right: 2, of: 4, ours: [1] }); assert.deepEqual(about.control, { right: 1, of: 1, before: { right: 0, of: 1 }, kept: true }); assert.equal(about.void, 1); assert.deepEqual(about.waits, { version: '0.11', n: [5] });
  const { lead, notes } = tell({ about, jobs }); assert.match(lead[1], /At the very first try, 2 of 4 were right\..*In their newest round, 3 of 4 are right.*One of the first misses \(#1\) was a mistake of our own check; it still counts/); assert.match(lead[2], /0 of 1 were right before the repairs, 1 of 1 after/); assert.deepEqual(notes[0], { title: 'Still wrong', items: ['#2: It called at once.'] }); assert.match(notes[1].items.join(' '), /One job needs version 0\.11 and has not been run yet: 5\. 6: chess.* 1 runs? that broke/); assert.match(notes[2].items[0], /With a note from the first run: #3 took 9\.0 seconds and then 4\.0/);
  // What was repaired and played again behind the round is said beside it, and changes no number of it.
  const later = several({ why: { ...reasons, after: 'After this round we repaired #2 and played it three times: 3 of 3 right.' } }); assert.deepEqual(later.about.sum, about.sum); const told = tell(later); assert.match(told.lead[told.lead.length - 1], /After this round we repaired #2/); assert.equal(told.notes[0].title, 'Wrong in that round');
  // The list of the test is not believed: it has to agree with the runs, name every job, and every miss needs its reason.
  const changed = (i, o) => total.map((x, k) => (k === i ? { ...x, ...o } : x)); assert.throws(() => several({ total: changed(1, { right: true }) }), /job 2: the list says right in r10, the runs say wrong in r10/); assert.throws(() => several({ total: changed(0, { seconds: 1 }) }), /job 1/); assert.throws(() => several({ total: total.slice(1) }), /leaves out 1/); assert.throws(() => several({ total: changed(0, { first: { round: 'r1', right: true } }) }), /two first tries/);
  assert.throws(() => several({ why: { ...reasons, wrong: {} } }), /job 2 is wrong: why/); assert.throws(() => several({ why: { ...reasons, wrong: { 1: 'x', 2: 'y' } } }), /job 1 is not wrong/); assert.throws(() => several({ why: { ...reasons, apart: {} } }), /job 6 was not run: why/); assert.equal(newest(rounds, total).get(1).sec, 7);
});

test('a film of another run needs the same result, and the page says so', () => place((d) => {
  const f = { id: 'r2-1', n: 1, seconds: 8, right: true, usable: true }; const r = run(1, { tag: 'r3', sec: 7 }); assert.match(misfit(f, r, 'r3'), /round r2/); assert.equal(misfit(f, r, 'r3', true), null); assert.match(misfit({ ...f, right: false }, r, 'r3', true), /another result/); assert.match(misfit({ ...f, usable: null }, r, 'r3', true), /not marked as usable/); assert.match(misfit({ ...f, id: 'r2-1-again' }, r, 'r3', true), /second run/);
  const clips = path.join(d, 's'); fs.mkdirSync(clips); for (const e of ['mp4', 'webp']) fs.writeFileSync(path.join(clips, `s1.${e}`), e); const jobs = several({ films: { 1: { seconds: 12, width: 1280, height: 800, factor: 1, other: 8, note: 'The card is covered.' } } }); const out = build(path.join(d, 'out'), { jobs, clips }); const page = fs.readFileSync(path.join(out, 'scenarios.html'), 'utf8'); const start = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(page, /Another run of this job, which took 8 s\. The card is covered\.<\/figcaption>/); assert.match(page, /2 of 4 at the very first try/); assert.match(page, /<a href="#s2">2<\/a>: It called at once\./); assert.match(page, /<a href="\.\/#chess">the film<\/a>/); assert.match(page, /At the very first try it was not right \(5\.5 s\), by a mistake of our own check\./); assert.match(page, /At the very first try it was right \(5\.5 s\)\./); assert.match(page, /Missed at first \(2\)/); assert.match(page, /Run twice in a row, first with an empty memory: 9 s \(right\), then 4 s \(right\)\./); assert.match(start, /At the very first try it was 2 of 4/);
  const p = paper(jobs); assert.match(p, /\*\*2 of 4 right at the very first try, 3 of 4 in their newest round\.\*\*/); assert.match(p, /\| \*\*not right\*\* \(our check\), 5\.5 s \| right, 2 of 2 checks \| 7 \|/); assert.ok(!/repaired between|closed set/.test(p));
}));

test('the list and the table in the repository belong together', () => {
  const f = path.join(ROOT, 'site', 'scenarios.json'); if (!fs.existsSync(f)) { assert.ok(!fs.existsSync(path.join(ROOT, 'docs', 'scenarios.md'))); return; }
  assert.equal(fs.readFileSync(path.join(ROOT, 'docs', 'scenarios.md'), 'utf8').replace(/\r\n/g, '\n'), paper(JSON.parse(fs.readFileSync(f, 'utf8'))), 'run: node scripts/site-scenarios.js --docs'); assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^site\/films\/s\/$/m);
});
