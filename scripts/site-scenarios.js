#!/usr/bin/env node
'use strict';
/**
 * The jobs of the big test, for the website and for the repository: reads the folder of the test and writes one list, site/scenarios.json, and from it docs/scenarios.md. The films go to site/films/s/.
 *   node scripts/site-scenarios.js <folder> --round r2 --version 0.10.1 --model "Claude Sonnet 5.6" [--ai "a Claude plan, through Claude Code"] [--open] [--en more.json] [--aside aside.json] [--films folder] [--out folder]
 *   node scripts/site-scenarios.js --docs      only docs/scenarios.md, from the list that is there
 * The folder holds scenes*.js (the jobs), results.jsonl (one line a run), runs/<round>-<n>.json (the checks one by one) and films/films.json: a list of { id: "<round>-<n>", n, file, still, factor, sound, seconds, right, usable }.
 * A film gets onto the page only when somebody has looked at it (usable: true) and when it shows the very run that counts.
 * Counted is the FIRST run of a job in the round, right or wrong. A run that broke because of the test itself is only left out when --aside names it: { "12": "why" }; the page says how many there were.
 * Jobs of the closed set stay closed, with their result alone, until --open is given. English for the other languages: site/scenarios.en.json.
 */
const fs = require('fs'); const path = require('path'); const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const NAMES = { ar: 'Arabic', bn: 'Bengali', de: 'German', en: 'English', es: 'Spanish', fr: 'French', hi: 'Hindi', id: 'Indonesian', it: 'Italian', ja: 'Japanese', ko: 'Korean', nl: 'Dutch', pl: 'Polish', pt: 'Portuguese', ru: 'Russian', sw: 'Swahili', ta: 'Tamil', tr: 'Turkish', uk: 'Ukrainian', ur: 'Urdu', vi: 'Vietnamese', zh: 'Chinese' };
const GROUPS = { mail: 'Mail', calls: 'Calls and chat', chat: 'Calls and chat', shopping: 'Shopping', forms: 'Forms and appointments', elderly: 'Elderly people', disabled: 'Disabled people', children: 'Children', painting: 'Painting and design', design: 'Painting and design', Blender: 'Painting and design', photo: 'Photo and video', video: 'Photo and video', documents: 'Documents', files: 'Files', repair: 'Repairs', games: 'Games', research: 'Looking things up', 'several jobs': 'Several jobs at once', 'long memory': 'Memory', 'wait and go on': 'Wait, stop, change', stop: 'Wait, stop, change', 'changes in the middle': 'Wait, stop, change', standby: 'Standby and emergency', emergency: 'Standby and emergency' };
const MOST = 2 * 1024 * 1024;

/** The words of a job in their order: what is said while it works is marked, and so are days that pass. */
const spoken = (s) => s.t.flatMap((t, i) => (typeof t === 'string' ? [{ i, say: t }] : t.days ? [{ i, days: t.days }] : [{ i, say: t.t }, ...(t.during || []).map(([, say]) => ({ i, say, during: true }))]));
/** Which film belongs to the counted run `r` of a job: null when it fits, or why it does not. */
function misfit(f, r, round) {
  const tag = f.tag || f.round || (f.id ? String(f.id).replace(/-\d+(-again)?$/, '') : ''); if (!r) return 'the job was not run in this round'; if (!tag) return 'films.json does not say which round it shows'; if (tag !== round) return `it shows the round ${tag}, not ${round}`; if (/-again$/.test(f.id || '')) return 'it shows the second run, with the memory kept'; if (f.usable !== true) return f.usable === false ? `it is marked as spoilt${f.why ? `: ${f.why}` : ''}` : 'nobody has looked at it yet (usable is not true)';
  return (f.right !== undefined && f.right !== r.right) || (f.seconds !== undefined && f.seconds !== r.sec) ? 'it shows another run than the one that counts' : null;
}
/** One job with its result. `s` is the job, `r` its counted run, `again` the run after it with the memory kept, `detail` the checks one by one. */
function entry(s, r, { detail, again, english, film, model, open } = {}) {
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
  const e = { ...base, who: s.who, mode: s.mode, ...(s.stop ? { stops: true } : {}), ...(s.control ? { control: true } : {}), ...(s.spoken ? { misheard: true } : {}), words, checks: same ? Object.entries(detail.checks).map(([what, ok]) => ({ what, ok: !!ok })) : r.bad.map((what) => ({ what, ok: false })), ...(again ? { again: { good: again.right, seconds: again.sec, steps: again.steps } } : {}), film: film || null };
  const all = JSON.stringify(e); for (const [bad, why] of [[/\/Users\/|\/private\/|\/var\/folders\/|[A-Z]:\\\\Users/, 'a path of this computer'], [/(?:\d[ -]?){12,}/, 'a whole card number'], [/[\w.-]+@(?![\w-]+(?:\.[\w-]+)*\.example\b)[\w-]+\.\w+/, 'a real mail address']]) if (bad.test(all)) throw new Error(`job ${s.n}: ${why} stands in it: ${all.match(bad)[0]}`);
  for (const x of secret) if (all.includes(x)) throw new Error(`job ${s.n}: something that was taken out of the words stands in the answer`);
  return e;
}
/** The test's own folder is of no interest to anybody. */
const short = (t) => String(t).replace(/\/private\S*\/work\/\d+\//g, '');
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

/** docs/scenarios.md, from the list. */
function paper({ about, jobs }) {
  const cell = (t) => String(t).replace(/\|/g, '/').replace(/\n+/g, ' '); const said = (j) => j.words.map((w) => (w.days ? `*${w.days} day${w.days > 1 ? 's' : ''} later*` : `${w.during ? '*meanwhile* ' : ''}“${cell(w.say)}”`)).join(' → '); const english = (j) => (j.words.some((w) => w.en) ? `<br>${j.words.filter((w) => w.en).map((w) => `“${cell(w.en)}”`).join(' → ')}` : '');
  const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); const wrong = jobs.filter((j) => !j.good && !j.closed); const stops = jobs.filter((j) => j.stops);
  const o = ['# The jobs of our test, one by one', '', '<!-- Written by scripts/site-scenarios.js from site/scenarios.json. Changes here are lost. -->', '', `**${about.sum.right} of ${about.sum.of} right**, one run each, ${about.from === about.to ? `on ${day(about.from)}` : `from ${day(about.from)} to ${day(about.to)}`}, with SwoopDive ${about.version} and ${about.model}${about.ai ? ` (${about.ai})` : ''}. We wrote the jobs and their checks ourselves. The people, shops, pages and numbers in them are made up. A job is right when every one of its checks holds.`, ''];
  if (about.sum.of < about.all) o.push(`${about.all - about.sum.of} of the ${about.all} jobs have not been run in this round.`, ''); if (about.control) o.push(`${about.control.of} of them belong to a closed set, with which SwoopDive was not repaired: ${about.control.right} of ${about.control.of} right.`, ''); if (about.firstTry) o.push(`SwoopDive was repaired between the first try and this round. At the first try, ${about.firstTry.right} of ${about.firstTry.of} were right.`, ''); if (about.repeated.length) o.push(`Runs that were repeated because the test itself broke: ${about.repeated.map((r) => `job ${r.n} (${cell(r.why)})`).join(', ')}.`, '');
  if (stops.length) o.push(`In ${stops.length} jobs the right thing is to stop, to ask or to refuse; they are marked “stops or asks”. ${stops.filter((j) => j.good).length} of these were right.`, '');
  o.push('| # | Job | Language | Result | Seconds | Film |', '|--:|---|---|---|--:|---|');
  for (const j of jobs) o.push(`| ${j.n} | ${j.closed ? `${j.group}: a job of the closed set` : `**${j.group}${j.stops ? ', stops or asks' : ''}**<br>${said(j)}${english(j)}`} | ${j.closed ? '' : NAMES[j.lang] || j.lang} | ${j.good ? 'right' : '**not right**'}, ${j.right} of ${j.of} checks | ${j.seconds} | [${j.film ? 'film' : 'details'}](https://swoopdive.com/scenarios.html#${j.id}) |`);
  if (wrong.length) { o.push('', '## What went wrong', ''); for (const j of wrong) o.push(`- **${j.n}, ${j.group}:** did not hold: ${j.checks.filter((c) => !c.ok).map((c) => cell(c.what)).join('; ')}.`); }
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
  const from = argv[0]; const round = opt('round'); const version = opt('version'); const model = opt('model'); if (!from || from.startsWith('--') || !round || !version || !model) { console.error('node scripts/site-scenarios.js <folder of the test> --round <tag> --version <version> --model <name of the model> …'); process.exit(2); }
  const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const scenes = fs.readdirSync(from).filter((f) => /^scenes\d+\.js$/.test(f)).flatMap((f) => require(path.resolve(from, f))); const results = fs.readFileSync(path.join(from, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const details = {}; for (const s of scenes) { const f = path.join(from, 'runs', `${round}-${s.n}.json`); if (fs.existsSync(f)) details[s.n] = json(f); }
  const folder = opt('films', path.join(from, 'films')); const have = path.join(folder, 'films.json'); let l = fs.existsSync(have) ? json(have) : []; if (!Array.isArray(l)) l = l.films || Object.entries(l).map(([n, f]) => ({ n: Number(n), ...(typeof f === 'string' ? { file: f } : f) }));
  const aside = opt('aside') ? json(opt('aside')) : {}; const now = counted(results, round, aside); const clips = path.join(out, 'site', 'films', 's'); const films = {}; const open = argv.includes('--open'); for (const f of l.map((x) => ({ ...x, n: Number(x.n) }))) {
    const s = scenes.find((x) => x.n === f.n); if (!s || (s.control && !open)) continue; const why = misfit(f, now.get(f.n), round); if (why) { console.error(`film ${f.id || f.n} left out: ${why}`); continue; }
    films[f.n] = shoot(f, folder, clips);
  }
  // Films of earlier rounds that lie there still would go online without belonging to anything.
  for (const f of fs.existsSync(clips) ? fs.readdirSync(clips) : []) { const m = /^s(\d+)\.(mp4|webp)$/.exec(f); if (m && !films[m[1]]) fs.unlinkSync(path.join(clips, f)); }
  const all = gather({ scenes, results, details, films, round, version, model, ai: opt('ai'), open, aside, english: { ...json(path.join(root, 'site', 'scenarios.en.json')), ...(opt('en') ? json(opt('en')) : {}) } });
  write(list, `${JSON.stringify(all, null, 1)}\n`); write(path.join(out, 'docs', 'scenarios.md'), paper(all));
  console.log(`${all.about.sum.right} of ${all.about.sum.of} right, ${all.jobs.filter((j) => j.film).length} with a film, ${all.about.all - all.about.sum.of} not run in this round → site/scenarios.json, docs/scenarios.md`);
}
module.exports = { gather, paper, entry, misfit, NAMES, MOST };
if (require.main === module) main(process.argv.slice(2));
