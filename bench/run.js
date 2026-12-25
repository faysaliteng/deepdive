#!/usr/bin/env node
'use strict';
/**
 * The random test: pages drawn afresh for every run, so that nobody can know the questions or the answers beforehand.
 *
 *   npm run bench                              30 small pages, easy to very hard, one after the other
 *   npm run bench -- --office                  one long job over a small office page: mails, a board, a list, a calendar …
 *   npm run bench -- --seed abc                the same draw again (the seed of a run is printed), to compare two programs or models
 *   npm run bench -- --pages 26 --seed abc     the 26 pages the test had up to version 0.9.2: a draw of that time comes out as it did then
 *   npm run bench -- --count 10 --level 5      fewer pages; only one level (1 easy … 5 nearly impossible), or mix
 *   npm run bench -- --model sonnet            whatever `swoopdive run` takes: --model, --effort, --ai, --format …
 *   npm run bench -- --browser Safari          in this browser instead of the one that is your default (macOS and Linux)
 *   npm run bench -- --by-hand                 only opens the page: do it yourself, or let another program do it
 *
 * The pages come from this computer (127.0.0.1) and tell only this program what happened on them. It uses the mouse of
 * this computer, in a new tab of the browser that is your default, or in the one you name. What SwoopDive is told is the one sentence below, for every draw.
 */
const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { spawn, execFile } = require('node:child_process');

const TASKS = {
  pages: 'In the browser window "Test row", click Start and then do what each page asks, one page after the other, as fast as you can, until it says All finished. Use only that window.',
  office: 'In the browser window "Test row", press Start, do everything the page asks for at its top, then press Finish. Use only that window.',
};
const PAGES = path.join(__dirname, 'pages');
/** The tasks of the test up to version 0.9.2. The seed shuffles all there are, so with others among them an old draw would be another test. */
const FIRST = ['button', 'odd colour', 'type', 'choose', 'form', 'moving square', 'drag', 'boxes', 'surprise', 'do and leave', 'table', 'painted word', 'sliders', 'menu', 'pairs', 'moving ball', 'way through walls', 'order', 'thinking', 'in the picture', 'interruptions', 'tiles', 'snake', 'nearly the same', 'stop at', 'remember'];

/** Serves the pages on this computer only and hears what they tell: `{ port, told, wait(test), close }`. */
function serve() {
  const told = []; const waiting = [];
  const server = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/log') {
      let b = ''; q.on('data', (d) => { b += d; if (b.length > 1e6) q.destroy(); });
      q.on('end', () => { try { for (const x of JSON.parse(b)) told.push(x); } catch (_) {} r.end(); for (const w of [...waiting]) if (told.some(w.test)) { waiting.splice(waiting.indexOf(w), 1); w.done(true); } }); return;
    }
    const f = path.join(PAGES, path.basename(u.pathname)); if (!fs.existsSync(f)) { r.statusCode = 204; return r.end(); }
    r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8'); r.setHeader('cache-control', 'no-store'); r.end(fs.readFileSync(f));
  });
  const wait = (test, ms) => (told.some(test) ? Promise.resolve(true) : new Promise((done) => { const w = { test, done }; waiting.push(w); if (ms) setTimeout(() => { const i = waiting.indexOf(w); if (i >= 0) { waiting.splice(i, 1); done(false); } }, ms).unref(); }));
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ port: server.address().port, told, wait, close: () => { server.close(); if (server.closeAllConnections) server.closeAllConnections(); } })));
}

/** What the pages told, page by page: `[{ page, level, solved, seconds, wrong }]`. */
function pagesOf(told) {
  const out = new Map(); const begun = new Map(); const again = new Set();
  for (const x of told) {
    if (x.k === 'task') { if (begun.has(x.n)) again.add(x.n); else begun.set(x.n, x.t); }
    // A page that was loaded anew is counted from its first moment.
    if (x.how) out.set(x.n, { page: x.task, level: x.level, solved: x.how === 'done', seconds: +((again.has(x.n) && begun.has(x.n) ? x.t - begun.get(x.n) : x.ms) / 1000).toFixed(1), wrong: x.bad || 0 });
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
/** Is the test page the window in front, by the last thing it said of that? */
function inFront(told) { const l = told.filter((x) => x.k === 'front' || x.k === 'behind'); return !!l.length && l[l.length - 1].k === 'front'; }
/** Which task a wrong thing belongs to: four settings that were not saved are one task that went wrong. */
const taskOf = (b) => (/^setting /.test(b) ? 'settings' : /^card /.test(b) ? 'board' : /^calendar /.test(b) ? 'meet' : /^total /.test(b) ? 'sum' : /^mail Prize/.test(b) ? 'spam' : /^mail /.test(b) ? 'reply' : b.split(':')[0]);
/** The office page compares its own state with what it should be: `{ jobs, right, seconds, wrong: [names] }`, or null when Finish was not pressed. */
function officeOf(told) { const f = told.find((x) => x.k === 'finish'); return f ? { jobs: f.jobs, right: Math.max(0, f.jobs.length - new Set(f.bad.map(taskOf)).size), seconds: +(f.ms / 1000).toFixed(1), wrong: f.bad, clicks: told.filter((x) => x.k === 'down').length } : null; }

function openPage(url, browser = '') {
  if (process.platform === 'win32') return execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], () => {});
  if (process.platform === 'darwin') return execFile('/usr/bin/open', browser ? ['-a', browser, url] : [url], () => {});
  return execFile(browser || 'xdg-open', [url], () => {});
}

/** The lines at the top of this file, for `--help`. */
const help = () => fs.readFileSync(__filename, 'utf8').split('/**')[1].split('*/')[0].split('\n').map((l) => l.replace(/^ \* ?/, '')).join('\n').trim();

async function main(argv) {
  if (argv.some((a) => /^(?:--?h|--?help|help)$/.test(a))) { console.log(help()); return 0; }
  const own = { seed: '', count: '', level: 'mix', jobs: '7', browser: '', pages: '30' }; const pass = []; let office = false; let byHand = false;
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; const n = a.replace(/^--/, ''); if (a === '--office') office = true; else if (a === '--by-hand') byHand = true; else if (a.startsWith('--') && n in own) own[n] = String(argv[++i] || ''); else pass.push(a); }
  own.count = own.count || own.pages; if (!/^(?:26|30)$/.test(own.pages)) throw new Error('--pages takes 30 (all of them) or 26 (those of version 0.9.2 and before). For fewer pages: --count.');
  if (own.browser && process.platform === 'win32') throw new Error('--browser works on macOS and Linux; on Windows the test opens in your default browser.');
  if (!/^[\w-]*$/.test(own.seed) || !/^\d+$/.test(own.count) || !/^\d+$/.test(own.jobs) || !/^(?:mix|[1-5])$/.test(own.level)) throw new Error('--seed takes letters and digits, --count and --jobs a number, --level 1 to 5 or mix.');
  const seed = own.seed || crypto.randomBytes(5).toString('hex'); const s = await serve(); const q = new URLSearchParams({ run: 'bench', seed, ...(office ? { jobs: own.jobs } : { count: own.count, level: own.level, ...(own.pages === '26' ? { only: FIRST.join(',') } : {}) }) });
  console.log(`Draw ${seed}${office ? `, an office job of ${own.jobs} tasks` : `, ${own.count} pages`}. Hands off the browser until it is over; Escape twice stops SwoopDive.`);
  openPage(`http://127.0.0.1:${s.port}/${office ? 'work' : 'start'}.html?${q}`, own.browser); await new Promise((r) => setTimeout(r, 3000));
  const over = (x) => x.k === (office ? 'finish' : 'all'); let child = null; let said = '';
  if (!byHand) {
    for (let i = 0; i < (s.told.length ? 60 : 300) && !inFront(s.told); i++) await new Promise((r) => setTimeout(r, 200)); // a browser that was not open yet can take most of a minute
    if (!inFront(s.told)) { s.close(); throw new Error('The test page did not come to the front, so the test was not started: the AI would have seen another window. Close what lies over the browser and start again.'); }
    child = spawn(process.execPath, [path.join(__dirname, '..', 'bin', 'swoopdive.js'), 'run', TASKS[office ? 'office' : 'pages'], ...pass], { stdio: ['ignore', 'pipe', process.env.SWOOPDIVE_VERBOSE ? 'inherit' : 'pipe'] });
    // Whoever ends this command ends the job too, also by closing the window: nothing goes on using the mouse alone.
    const end = () => { try { child.kill('SIGINT'); } catch (_) {} }; for (const x of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(x, () => { end(); setTimeout(() => process.exit(130), 1500); }); process.once('exit', end);
    child.stdout.on('data', (d) => { said += d; }); if (child.stderr) child.stderr.on('data', (d) => { said = (said + d).slice(-4000); });
  }
  await Promise.race([s.wait(over), ...(child ? [new Promise((r) => child.on('close', r)).then(() => s.wait(over, 1500))] : [])]);
  if (child && child.exitCode === null) { const gone = new Promise((r) => child.on('close', r)); const t = setTimeout(() => child.kill('SIGINT'), 15000); await gone; clearTimeout(t); }
  s.close();
  let result;
  if (office) {
    result = officeOf(s.told); console.log(result ? `${result.right} of ${result.jobs.length} tasks right in ${result.seconds} s, ${result.clicks} clicks${result.wrong.length ? `; wrong: ${result.wrong.join(', ')}` : ''}` : 'Finish was never pressed.');
  } else {
    const list = pagesOf(s.told); for (const [i, x] of list.entries()) console.log(`${String(i + 1).padStart(3)}  level ${x.level}  ${x.page.padEnd(22)} ${x.solved ? 'yes' : 'NO '} ${String(x.seconds).padStart(6)} s${x.wrong ? `  ${x.wrong} wrong` : ''}`);
    result = { pages: list, solved: list.filter((x) => x.solved).length, of: +own.count, seconds: +list.reduce((n, x) => n + x.seconds, 0).toFixed(1), wrong: list.reduce((n, x) => n + x.wrong, 0) };
    console.log(`${result.solved} of ${result.of} solved in ${result.seconds} s, ${result.wrong} wrong clicks`);
  }
  const good = result && (office ? !result.wrong.length : result.solved === result.of); if (!good && said) console.error(said.trim().split('\n').slice(-6).join('\n'));
  if (process.env.BENCH_JSON) fs.writeFileSync(process.env.BENCH_JSON, `${JSON.stringify({ seed, ...result }, null, 1)}\n`);
  return good ? 0 : 1;
}
module.exports = { serve, pagesOf, officeOf, inFront, TASKS, FIRST };
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
