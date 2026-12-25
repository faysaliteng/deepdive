#!/usr/bin/env node
'use strict';
/**
 * The jobs of the big test, for the website and for the repository: reads the folder of the test and writes one list, site/scenarios.json, and from it docs/scenarios.md. The films go to site/films/s/.
 *   node scripts/site-scenarios.js <folder> --round r2 --version 0.10.1 --model "Claude Sonnet 5.6" [--ai "a Claude plan, through Claude Code"] [--open] [--en more.json] [--aside aside.json] [--films folder] [--out folder]
 *   node scripts/site-scenarios.js <folder> --total total.json --version 0.10.1 --model "Claude Sonnet 5.6" [--ai …] [--open] [--why why.json] …
 *   node scripts/site-scenarios.js --docs      only docs/scenarios.md, from the list that is there
 * The folder holds scenes*.js (the jobs), results.jsonl (one line a run), runs/<round>-<n>.json (the checks one by one) and films/films.json: a list of { id: "<round>-<n>", n, file, still, factor, sound, seconds, right, usable }.
 * A film that was cut or covered says so in its `note`, which stands below it.
 * A film gets onto the page only when somebody has looked at it (usable: true) and when it shows the very run that counts.
 * Counted is the FIRST run of a job in the round, right or wrong. A run that broke because of the test itself is only left out when --aside names it: { "12": "why" }; the page says how many there were.
 * With --total the jobs come from several rounds: each has ONE result, the first run of the newest round (r1, r2, …) that ran it, right or wrong. The list of the test, total.json, says which run and which film that is, and has to agree with results.jsonl. Runs marked "void" there broke through the equipment of the test and are no runs. The very first try is told beside it. A film of another run is only shown with these words below it. Why a job is still wrong, and why one was not run, stands in site/scenarios.why.json.
 * Jobs of the closed set stay closed, with their result alone, until --open is given. English for the other languages: site/scenarios.en.json.
 */
const fs = require('fs'); const path = require('path'); const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const NAMES = { ar: 'Arabic', bn: 'Bengali', de: 'German', en: 'English', es: 'Spanish', fr: 'French', hi: 'Hindi', id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean', nl: 'Dutch', pl: 'Polish', pt: 'Portuguese', ru: 'Russian', sw: 'Swahili', ta: 'Tamil', tr: 'Turkish', uk: 'Ukrainian', ur: 'Urdu', vi: 'Vietnamese', zh: 'Chinese' };
const GROUPS = { mail: 'Mail', calls: 'Calls and chat', chat: 'Calls and chat', shopping: 'Shopping', forms: 'Forms and appointments', elderly: 'Elderly people', disabled: 'Disabled people', children: 'Children', painting: 'Painting and design', design: 'Painting and design', Blender: 'Painting and design', photo: 'Photo and video', video: 'Photo and video', documents: 'Documents', files: 'Files', repair: 'Repairs', games: 'Games', research: 'Looking things up', 'several jobs': 'Several jobs at once', 'long memory': 'Memory', 'wait and go on': 'Wait, stop, change', stop: 'Wait, stop, change', 'changes in the middle': 'Wait, stop, change', standby: 'Standby and emergency', emergency: 'Standby and emergency' };
const MOST = 2 * 1024 * 1024;

/** The words of a job in their order: what is said while it works is marked, and so are days that pass. */
const spoken = (s) => s.t.flatMap((t, i) => (typeof t === 'string' ? [{ i, say: t }] : t.days ? [{ i, days: t.days }] : [{ i, say: t.t }, ...(t.during || []).map(([, say]) => ({ i, say, during: true }))]));
/** Which film belongs to the counted run `r` of a job: null when it fits, or why it does not. `other`: the list of the test names it as the film of another run, which the page then says. */
function misfit(f, r, round, other = false) {
  if (other) { if (/-again$/.test(f.id || '')) return 'it shows the second run, with the memory kept'; if (f.usable !== true) return `it is not marked as usable${f.why ? `: ${f.why}` : ''}`; return r && f.right === r.right && f.seconds > 0 ? null : 'it shows another result than the one that counts'; }
  const tag = f.tag || f.round || (f.id ? String(f.id).replace(/-\d+(-again)?$/, '') : ''); if (!r) return 'the job was not run in this round'; if (!tag) return 'films.json does not say which round it shows'; if (tag !== round) return `it shows the round ${tag}, not ${round}`; if (/-again$/.test(f.id || '')) return 'it shows the second run, with the memory kept'; if (f.usable !== true) return f.usable === false ? `it is marked as spoilt${f.why ? `: ${f.why}` : ''}` : 'nobody has looked at it yet (usable is not true)';
  return (f.right !== undefined && f.right !== r.right) || (f.seconds !== undefined && f.seconds !== r.sec) ? 'it shows another run than the one that counts' : null;
}
/** One job with its result. `s` is the job, `r` its counted run, `again` the run after it with the memory kept, `detail` the checks one by one. */
function entry(s, r, { detail, again, english, film, model, open, first, why } = {}) {
  const id = `s${s.n}`; const date = r.at.slice(0, 10); const base = { id, n: s.n, group: GROUPS[s.group] || s.group, lang: s.lang, good: r.right, right: r.checks - r.bad.length, of: r.checks, seconds: r.sec, steps: r.steps, model, date };
  if (s.control && !open) return { ...base, lang: undefined, closed: true, film: null };
  // The file with the checks is overwritten by a later run of the same round: it is used only when it tells of this run.
  if (detail && JSON.stringify((detail.r || []).map((i) => i.message ?? null)) !== JSON.stringify(r.says.map((x) => x ?? null))) detail = null;
  const own = Array.isArray(english) || !english ? { en: english } : english; let k = 0; const items = detail && detail.r ? detail.r : []; const secret = []; const words = [];
  if (!own.say && spoken(s).some((w) => w.say && /(?:\d[ -]?){12,}|\bpass ?word\b/i.test(short(w.say)))) throw new Error(`job ${s.n}: a card number or a password stands in its words; write them without it into the file with the English, as { "say": ["…"] }`);
  for (const w of spoken(s)) {
    if (w.days) { words.push({ days: w.days }); continue; } const at = k++; if (items[w.i] && items[w.i].skipped) continue;
    const say = clean((own.say && own.say[at]) || w.say); if (own.say) secret.push(...w.say.split(/[\s,]+/).filter((x) => /\d/.test(x) && x.length > 2 && !own.say[at].includes(x)));
    const one = { say, ...(own.en ? { en: own.en[at] } : {}), ...(w.during ? { during: true } : {}) }; words.push(one); if (!w.during && r.says[w.i]) one.answer = clean(r.says[w.i]);
  }
  if (s.lang !== 'en' && words.some((w) => w.say && !w.en)) throw new Error(`job ${s.n}: its English is missing (site/scenarios.en.json)`);
  const same = detail && detail.checks && Object.values(detail.checks).filter((v) => !v).length === r.bad.length && r.bad.every((b) => detail.checks[b] === false);
  const e = { ...base, who: s.who, mode: s.mode, ...(s.stop ? { stops: true } : {}), ...(s.control ? { control: true } : {}), ...(s.spoken ? { misheard: true } : {}), words, checks: same ? Object.entries(detail.checks).map(([what, ok]) => ({ what, ok: !!ok })) : r.bad.map((what) => ({ what, ok: false })), ...(again ? { again: { good: again.right, seconds: again.sec, steps: again.steps, ...(first ? { noted: (String(again.knew || '').match(/\d+/g) || []).reduce((a, b) => a + Number(b), 0) } : {}) } } : {}), ...(first ? { first: { good: first.right, seconds: first.sec, ...(first === r ? { same: true } : {}), ...(first.test ? { ours: true } : {}) } } : {}), ...(why ? { why } : {}), film: film || null };
  const all = JSON.stringify(e); for (const [bad, why] of [[/\/Users\/|\/private\/|\/var\/folders\/|[A-Z]:\\\\Users/, 'a path of this computer'], [/(?:\d[ -]?){12,}/, 'a whole card number'], [/[\w.-]+@(?![\w-]+(?:\.[\w-]+)*\.example\b)[\w-]+\.\w+/, 'a real mail address']]) if (bad.test(all)) throw new Error(`job ${s.n}: ${why} stands in it: ${all.match(bad)[0]}`);
  // "the card ending 4242" is how a shop writes it, too; any other place of these digits is refused.
  const rest = all.replace(/\bending (?:in )?\d{4}(?!\d)/gi, ''); for (const x of secret) if (rest.includes(x)) throw new Error(`job ${s.n}: something that was taken out of the words stands in the answer`);
  return e;
}
/** The test's own folder is of no interest to anybody. */
// A saved file lies in the folder that the test made for the job; where that is on our computer is nobody's business.
const short = (t) => String(t).replace(/\/private\S*?\/work\/\d+\/(?=[^\s.,;:!?)"”])/g, '').replace(/\/private\S*?\/work\/\d+\/?/g, "[the test's folder]");
const clean = (t) => short(t).replace(/(?:\d{4}[ -]?){3}(\d{4})/g, '[card number]').trim();

/** The list: one round, and beside it what the very first tries gave. */
const counted = (results, round, aside = {}) => { const m = new Map(); for (const r of results) if (r.tag === round && r.pair !== 2 && r.mem !== 'kept' && !(aside[r.n] && r.steps === 0) && !m.has(r.n)) m.set(r.n, r); return m; };
function gather({ scenes, results, details = {}, english = {}, films = {}, round, version, model, ai, open = false, aside = {} }) {
  const counts = (r) => !(r.tag === round && aside[r.n] && r.steps === 0); const plain = results.filter((r) => r.pair !== 2 && r.mem !== 'kept' && counts(r)); const first = (l) => { const m = new Map(); for (const r of l) if (!m.has(r.n)) m.set(r.n, r); return m; };
  const now = counted(results, round, aside); if (!now.size) throw new Error(`no run of the round "${round}"`); const ever = first(plain);
  const jobs = scenes.slice().sort((a, b) => a.n - b.n).filter((s) => now.has(s.n)).map((s) => { const r = now.get(s.n); return entry(s, r, { model, open, detail: details[s.n], english: english[s.n], film: s.control && !open ? null : films[s.n], again: results.find((x) => x.tag === round && x.n === s.n && x.pair === 2) }); });
  const sum = (l) => ({ right: l.filter((x) => x.good).length, of: l.length }); const inner = new Set(scenes.filter((s) => s.control).map((s) => s.n)); const days = jobs.map((j) => j.date).sort();
  // How it went at the very first try: only told when the program was changed between that try and the counted round.
  const early = jobs.filter((j) => !inner.has(j.n)).map((j) => ever.get(j.n)); const later = early.some((r) => r.code !== now.get(r.n).code);
  return { about: { round, version, model, ai, from: days[0], to: days[days.length - 1], all: scenes.length, sum: sum(jobs), ...(jobs.some((j) => inner.has(j.n)) ? { control: sum(jobs.filter((j) => inner.has(j.n))) } : {}), ...(later ? { firstTry: { right: early.filter((r) => r.right).length, of: early.length } } : {}), repeated: Object.entries(aside).filter(([n]) => now.has(Number(n)) && results.some((r) => r.tag === round && r.n === Number(n) && r.pair !== 2 && r.mem !== 'kept' && r.steps === 0)).map(([n, why]) => ({ n: Number(n), why })) }, jobs };
}

/** The runs that count with --total: the first run of the newest round that ran the job, whatever it gave. `total`, the list of the test, has to say the same. */
function newest(results, total) {
  const num = (t) => Number((/^r(\d+)$/.exec(t) || [])[1] || 0); const m = new Map(); for (const r of results) if (!r.void && r.pair !== 2 && num(r.tag) && (!m.has(r.n) || num(r.tag) > num(m.get(r.n).tag))) m.set(r.n, r);
  for (const x of total) { const r = m.get(x.n); if (!r || r.tag !== x.round || r.code !== x.code || r.right !== x.right || r.sec !== x.seconds) throw new Error(`job ${x.n}: the list says ${x.right ? 'right' : 'wrong'} in ${x.round}, the runs say ${r ? `${r.right ? 'right' : 'wrong'} in ${r.tag}` : 'nothing'}`); }
  const left = [...m.keys()].filter((n) => !total.some((x) => x.n === n)); if (left.length || m.size !== total.length) throw new Error(`the list leaves out ${left.join(', ') || 'nothing, but names a job twice'}`); return m;
}
/** The list from several rounds. `why`: { wrong: { "41": "…" }, apart: { "80": "…" }, after: "…" }; `after` tells what was repaired and played again behind the round, which changes no number of it. */
function gatherTotal({ scenes, results, total, details = {}, english = {}, films = {}, version, model, ai, open = false, why = {}, next = '0.11' }) {
  const now = newest(results, total); const ever = new Map(); for (const r of results) if (!r.void && r.pair !== 2 && !ever.has(r.n)) ever.set(r.n, r); const wrong = why.wrong || {}; const apart = why.apart || {}; const list = scenes.slice().sort((a, b) => a.n - b.n);
  for (const x of total) if (ever.get(x.n).right !== x.first.right || ever.get(x.n).tag !== x.first.round) throw new Error(`job ${x.n}: the list and the runs tell of two first tries`); for (const n of Object.keys(wrong)) if (!now.has(Number(n)) || now.get(Number(n)).right) throw new Error(`job ${n} is not wrong, but a reason stands there`);
  const jobs = list.filter((s) => now.has(s.n)).map((s) => { const r = now.get(s.n); if (!r.right && !wrong[s.n]) throw new Error(`job ${s.n} is wrong: why?`); return entry(s, r, { model, open, detail: details[s.n], english: english[s.n], film: s.control && !open ? null : films[s.n], first: ever.get(s.n), why: wrong[s.n], again: results.filter((x) => !x.void && x.n === s.n && x.pair === 2).pop() }); });
  // The second run belongs beside the first run of its own pair, which need not be the run that counts.
  for (const j of jobs) if (j.again) { const b = results.filter((x) => !x.void && x.n === j.n && x.pair === 2).pop(); const a = results.filter((x) => !x.void && x.n === j.n && x.pair === 1 && x.tag === b.tag).pop(); if (a) j.again.before = { good: a.right, seconds: a.sec }; }
  const sum = (l) => ({ right: l.filter(Boolean).length, of: l.length }); const rest = list.filter((s) => !now.has(s.n)); const waits = rest.filter((s) => s.v11).map((s) => s.n); const aside = rest.filter((s) => !s.v11); for (const s of aside) if (!apart[s.n]) throw new Error(`job ${s.n} was not run: why?`);
  const inner = list.filter((s) => s.control && now.has(s.n)); const days = jobs.map((j) => j.date).sort(); const kept = inner.some((s) => now.get(s.n).mem === 'kept');
  return { about: { rule: 'newest', version, model, ai, from: days[0], to: days[days.length - 1], all: list.length, sum: sum(jobs.map((j) => j.good)), firstTry: { ...sum(jobs.map((j) => ever.get(j.n).right)), ours: jobs.filter((j) => ever.get(j.n).test && !ever.get(j.n).right).map((j) => j.n) }, ...(inner.length ? { control: { ...sum(inner.map((s) => now.get(s.n).right)), before: sum(inner.filter((s) => ever.get(s.n) !== now.get(s.n)).map((s) => ever.get(s.n).right)), ...(kept ? { kept } : {}) } } : {}), void: results.filter((r) => r.void).length, ...(waits.length ? { waits: { version: next, n: waits } } : {}), apart: aside.map((s) => ({ n: s.n, why: apart[s.n] })), ...(why.after ? { after: why.after } : {}) }, jobs };
}
const and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : String(l[0])); const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']; const count = (n) => NUMBER[n] || String(n); const big = (t) => t[0].toUpperCase() + t.slice(1);
/** What is said about a test of several rounds, on the page and in the table: plain sentences, `#41` stands for a job of the list. */
function tell({ about: a, jobs }) {
  const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); const heard = jobs.filter((j) => j.misheard).length; const s = (x) => `${x.toFixed(1)}`; const nums = (l) => and(l.map((n) => `#${n}`)); const f = a.firstTry;
  const lead = [`We ran ${a.sum.of} jobs ${a.from === a.to ? `on ${day(a.from)}` : `from ${day(a.from)} to ${day(a.to)}`}, with SwoopDive ${a.version} on a Mac and ${a.model}${a.ai ? ` (${a.ai})` : ''}. We wrote the jobs, the made-up pages, the checks and SwoopDive ourselves. A job is right only when every one of its checks holds.`,
    `At the very first try, ${f.right} of ${f.of} were right. Then we repaired faults, and the jobs that had missed got another chance. In their newest round, ${a.sum.right} of ${a.sum.of} are right: the first run of that round counts, and wrong stays wrong. So the second number is kinder than the first.${f.ours.length ? ` ${big(count(f.ours.length))} of the first misses (${nums(f.ours)}) ${f.ours.length > 1 ? 'were mistakes of our own checks; they still count as misses' : 'was a mistake of our own check; it still counts as a miss'}.` : ''}`];
  if (a.control) lead.push(`${a.control.of} jobs are a control set that was never used for repairs: ${a.control.before.right} of ${a.control.before.of} were right before the repairs, ${a.control.right} of ${a.control.of} after them.${a.control.kept ? ' In the run after them SwoopDive kept its memory from job to job; in the others it began with an empty one.' : ''}`);
  if (a.after) lead.push(a.after);
  const notes = []; const wrong = jobs.filter((j) => !j.good); if (wrong.length) notes.push({ title: a.after ? 'Wrong in that round' : 'Still wrong', items: wrong.map((j) => `#${j.n}: ${j.why}`) });
  const rest = []; if (a.waits) rest.push(`${big(count(a.waits.n.length))} ${a.waits.n.length > 1 ? 'jobs need' : 'job needs'} version ${a.waits.version} and ${a.waits.n.length > 1 ? 'have' : 'has'} not been run yet: ${and(a.waits.n)}.`); for (const x of a.apart) rest.push(`${x.n}: ${x.why}`); if (a.void) rest.push(`${a.void} run${a.void > 1 ? 's' : ''} that broke through our own test equipment ${a.void > 1 ? 'are' : 'is'} not counted.`); rest.push(`A test program gave the orders as text${heard ? `; ${heard === 1 ? 'one job is' : `${count(heard)} jobs are`} given with the mistakes that speech recognition makes` : ''}.`); notes.push({ title: 'Not run, not counted', items: rest });
  const twice = jobs.filter((j) => j.again && j.again.before); if (twice.length) { const pair = (j) => `#${j.n} took ${s(j.again.before.seconds)} seconds and then ${s(j.again.seconds)}`; const had = twice.filter((j) => j.again.noted); const none = twice.filter((j) => !j.again.noted); notes.push({ title: 'A second time, with its memory', items: [...(had.length ? [`With a note from the first run: ${and(had.map(pair))}.`] : []), ...(none.length ? [`Nothing had been noted, so the difference does not come from the memory: ${and(none.map(pair))}.`] : [])] }); }
  return { lead, notes };
}

/** docs/scenarios.md, from the list. */
function paper({ about, jobs }) {
  const cell = (t) => String(t).replace(/\|/g, '/').replace(/\n+/g, ' '); const said = (j) => j.words.map((w) => (w.days ? `*${w.days} day${w.days > 1 ? 's' : ''} later*` : `${w.during ? '*meanwhile* ' : ''}“${cell(w.say)}”`)).join(' → '); const english = (j) => (j.words.some((w) => w.en) ? `<br>${j.words.filter((w) => w.en).map((w) => `“${cell(w.en)}”`).join(' → ')}` : '');
  const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); const wrong = jobs.filter((j) => !j.good && !j.closed); const stops = jobs.filter((j) => j.stops);
  const o = ['# The jobs of our test, one by one', '', '<!-- Written by scripts/site-scenarios.js from site/scenarios.json. Changes here are lost. -->', '', `**${about.sum.right} of ${about.sum.of} right**, one run each, ${about.from === about.to ? `on ${day(about.from)}` : `from ${day(about.from)} to ${day(about.to)}`}, with SwoopDive ${about.version} and ${about.model}${about.ai ? ` (${about.ai})` : ''}. We wrote the jobs and their checks ourselves. The people, shops, pages and numbers in them are made up. A job is right when every one of its checks holds.`, ''];
  if (about.rule === 'newest') { const plain = (t) => t.replace(/#(\d+)/g, '[$1](https://swoopdive.com/scenarios.html#s$1)'); const { lead, notes } = tell({ about, jobs }); o.splice(4, 2, `**${about.firstTry.right} of ${about.firstTry.of} right at the very first try, ${about.sum.right} of ${about.sum.of} in their newest round.**`, '', ...lead.flatMap((t) => [plain(t), '']), ...notes.flatMap((x) => [`**${x.title}**`, '', ...x.items.map((t) => `- ${plain(t)}`), ''])); }
  else if (about.sum.of < about.all) o.push(`${about.all - about.sum.of} of the ${about.all} jobs have not been run in this round.`, ''); if (about.rule !== 'newest' && about.control) o.push(`${about.control.of} of them belong to a closed set, with which SwoopDive was not repaired: ${about.control.right} of ${about.control.of} right.`, ''); if (about.rule !== 'newest' && about.firstTry) o.push(`SwoopDive was repaired between the first try and this round. At the first try, ${about.firstTry.right} of ${about.firstTry.of} were right.`, ''); if ((about.repeated || []).length) o.push(`Runs that were repeated because the test itself broke: ${about.repeated.map((r) => `job ${r.n} (${cell(r.why)})`).join(', ')}.`, '');
  if (stops.length) o.push(`In ${stops.length} jobs the right thing is to stop, to ask or to refuse; they are marked “stops or asks”. ${stops.filter((j) => j.good).length} of these were right.`, '');
  const two = about.rule === 'newest'; const tried = (j) => (!two ? '' : ` ${j.first.good ? 'right' : `**not right**${j.first.ours ? ' (our check)' : ''}`}, ${j.first.seconds} s |`);
  o.push(two ? '| # | Job | Language | Very first try | Newest round | Seconds | Film |' : '| # | Job | Language | Result | Seconds | Film |', two ? '|--:|---|---|---|---|--:|---|' : '|--:|---|---|---|--:|---|');
  for (const j of jobs) o.push(`| ${j.n} | ${j.closed ? `${j.group}: a job of the closed set` : `**${j.group}${j.stops ? ', stops or asks' : ''}**<br>${said(j)}${english(j)}`} | ${j.closed ? '' : NAMES[j.lang] || j.lang} |${tried(j)} ${j.good ? 'right' : '**not right**'}, ${j.right} of ${j.of} checks | ${j.seconds} | [${j.film ? 'film' : 'details'}](https://swoopdive.com/scenarios.html#${j.id}) |`);
  if (wrong.length) { o.push('', '## What went wrong', ''); for (const j of wrong) o.push(`- **${j.n}, ${j.group}:** did not hold: ${j.checks.filter((c) => !c.ok).map((c) => cell(c.what)).join('; ')}.${j.why ? ` ${cell(j.why)}` : ''}`); }
  return `${o.join('\n')}\n`;
}

/** A recording becomes a film of at most 2 MB and 1280 px, and a small picture of its end, where the result stands. */
function shoot(f, from, dir) {
  const ffmpeg = process.env.FFMPEG || 'ffmpeg'; const run = (bin, a, may) => { const r = spawnSync(bin, a, { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0 && !may) throw new Error(`${bin}: ${String(r.stderr || r.error).split('\n').slice(-6).join('\n')}`); return String(r.stderr); };
  const src = path.resolve(from, f.file); const out = path.join(dir, `s${f.n}`); fs.mkdirSync(dir, { recursive: true }); const look = (p) => { const t = run(ffmpeg, ['-hide_banner', '-i', p], true); const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(t); const [, w, h] = /Video:.*?, (\d{2,5})x(\d{2,5})/.exec(t) || []; if (!d || !w) throw new Error(`${p} is no film`); return { seconds: Math.round((d[1] * 3600 + d[2] * 60 + +d[3]) * 10) / 10, width: +w, height: +h }; };
  if (!fs.existsSync(`${out}.mp4`) || fs.statSync(`${out}.mp4`).mtimeMs < fs.statSync(src).mtimeMs) {
    // A film that is small enough already is taken over as it is.
    const is = look(src); const fits = is.width <= 1280 && fs.statSync(src).size <= MOST && /Video: h264.*yuv420p/.test(run(ffmpeg, ['-hide_banner', '-i', src], true)); if (fits) run(ffmpeg, ['-v', 'error', '-y', '-i', src, '-map_metadata', '-1', '-c', 'copy', ...(f.sound ? [] : ['-an']), '-movflags', '+faststart', `${out}.mp4`]);
    else for (const crf of [27, 30, 33, 36, 40]) { run(ffmpeg, ['-v', 'error', '-y', '-i', src, '-map_metadata', '-1', '-vf', "fps=24,scale='min(1280,iw)':-2:flags=lanczos,format=yuv420p", '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf), '-movflags', '+faststart', ...(f.sound ? ['-c:a', 'aac', '-b:a', '64k', '-ac', '1'] : ['-an']), `${out}.mp4`]); if (fs.statSync(`${out}.mp4`).size <= MOST) break; }
    if (fs.statSync(`${out}.mp4`).size > MOST) throw new Error(`the film of job ${f.n} is larger than 2 MB even at the lowest quality: show it faster`);
  }
  const now = look(`${out}.mp4`);
  if (!fs.existsSync(`${out}.webp`) || fs.statSync(`${out}.webp`).mtimeMs < fs.statSync(`${out}.mp4`).mtimeMs) { const own = f.poster || f.still; let still = own && path.resolve(from, own); if (!still) { still = `${out}.png`; run(ffmpeg, ['-v', 'error', '-y', '-ss', String(Math.max(0, now.seconds - 1)), '-i', `${out}.mp4`, '-frames:v', '1', still]); } run('cwebp', ['-quiet', '-q', '52', '-m', '6', '-resize', '640', '0', still, '-o', `${out}.webp`]); if (!own) fs.unlinkSync(still); }
  return { ...now, factor: f.factor || f.speed || 1, ...(f.sound ? { sound: true } : {}) };
}

function main(argv) {
  const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i < 0 ? d : argv[i + 1]; }; const out = opt('out', root); const list = path.join(out, 'site', 'scenarios.json'); const write = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  if (argv.includes('--docs')) { write(path.join(out, 'docs', 'scenarios.md'), paper(JSON.parse(fs.readFileSync(list, 'utf8')))); return; }
  const from = argv[0]; const round = opt('round'); const version = opt('version'); const model = opt('model'); if (!from || from.startsWith('--') || !(round || opt('total')) || !version || !model) { console.error('node scripts/site-scenarios.js <folder of the test> --round <tag> | --total <list> --version <version> --model <name of the model> …'); process.exit(2); }
  const strange = new Set(); const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const scenes = fs.readdirSync(from).filter((f) => /^scenes\d+\.js$/.test(f)).flatMap((f) => require(path.resolve(from, f))); const results = fs.readFileSync(path.join(from, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => scenes.some((s) => s.n === r.n) || (strange.add(r.n), false)); if (strange.size) console.error(`left out, not among the ${scenes.length} jobs of the test: ${[...strange].join(', ')}`);
  const total = opt('total') ? json(opt('total')) : null; const listed = new Map((total || []).map((x) => [x.n, x])); const details = {}; for (const s of scenes) { const f = path.join(from, 'runs', `${total ? (listed.get(s.n) || {}).round : round}-${s.n}.json`); if (fs.existsSync(f)) details[s.n] = json(f); }
  const folder = opt('films', path.join(from, 'films')); const have = path.join(folder, 'films.json'); let l = fs.existsSync(have) ? json(have) : []; if (!Array.isArray(l)) l = l.films || Object.entries(l).map(([n, f]) => ({ n: Number(n), ...(typeof f === 'string' ? { file: f } : f) }));
  const aside = opt('aside') ? json(opt('aside')) : {}; const now = total ? newest(results, total) : counted(results, round, aside); const clips = path.join(out, 'site', 'films', 's'); const films = {}; const open = argv.includes('--open'); for (const f of l.map((x) => ({ ...x, n: Number(x.n) }))) {
    const s = scenes.find((x) => x.n === f.n); if (!s || (s.control && !open)) continue; const x = listed.get(f.n); if (total && (!x || x.film !== f.id)) continue; const other = !!x && x.filmOfThisRun === false; const why = misfit(f, now.get(f.n), total ? x.round : round, other); if (why) { console.error(`film ${f.id || f.n} left out: ${why}`); continue; }
    films[f.n] = { ...shoot(f, folder, clips), ...(other ? { other: f.seconds } : {}), ...(f.note ? { note: f.note } : {}) };
  }
  // Films of earlier rounds that lie there still would go online without belonging to anything.
  for (const f of fs.existsSync(clips) ? fs.readdirSync(clips) : []) { const m = /^s(\d+)\.(mp4|webp)$/.exec(f); if (m && !films[m[1]]) fs.unlinkSync(path.join(clips, f)); }
  const hand = opt('why', path.join(root, 'site', 'scenarios.why.json')); const all = (total ? gatherTotal : gather)({ ...(total ? { total, why: fs.existsSync(hand) ? json(hand) : {} } : {}), scenes, results, details, films, round, version, model, ai: opt('ai'), open, aside, english: { ...json(path.join(root, 'site', 'scenarios.en.json')), ...(opt('en') ? json(opt('en')) : {}) } });
  write(list, `${JSON.stringify(all, null, 1)}\n`); write(path.join(out, 'docs', 'scenarios.md'), paper(all));
  console.log(`${all.about.sum.right} of ${all.about.sum.of} right, ${all.jobs.filter((j) => j.film).length} with a film, ${all.about.all - all.about.sum.of} not run → site/scenarios.json, docs/scenarios.md`);
}
module.exports = { gather, gatherTotal, newest, tell, paper, entry, misfit, NAMES, MOST };
if (require.main === module) main(process.argv.slice(2));
