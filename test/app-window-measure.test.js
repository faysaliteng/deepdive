'use strict';
/** No page of the window has something over its edge, on top of something else, too pale, without a name, or running the wrong way: measured in the real page. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
let electron = ''; try { electron = require(path.join(__dirname, '..', 'app', 'node_modules', 'electron')); } catch (_) {} const there = !!electron && fs.existsSync(electron) && (process.platform !== 'linux' || !!process.env.DISPLAY);

const LIMIT = process.platform === 'linux' ? 780000 : 270000; // a Linux machine for tests has no graphics card and draws all of it with the processor; in the cloud it takes two of the five languages, and Mac and Windows take all
test('window: every page from 340 to 1400 wide, letters of 100 % and 130 %, a wider font and scroll bars that stay, in English, German, Arabic, Hindi and Bengali, with empty and with very full lists: nothing over an edge, on each other, cut or pale, every field has a name, and every line runs the way it is written', { skip: !there && 'Electron is not installed here', timeout: LIMIT + 10000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-window-')); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS; if (process.platform === 'linux' && process.env.CI && !env.TONGUE) env.TONGUE = 'en,ar'; const p = spawn(electron, [path.join(__dirname, 'window-page.js'), `--user-data-dir=${dir}`], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; let err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  const timer = setTimeout(() => p.kill(), LIMIT); const code = await new Promise((r) => p.on('close', r)); clearTimeout(timer); fs.rmSync(dir, { recursive: true, force: true }); const line = out.split('\n').find((l) => l.startsWith('MEASURED ')); assert.ok(line, `code ${code}: ${out.slice(-600)}${err.slice(-600)}`);
  const list = JSON.parse(line.slice(9)); if (!process.env.ONLY && !env.TONGUE) assert.ok(list.length >= 1000, `${list.length} measured`); assert.ok(list.some((x) => x.tight && x.bar === 15), 'the bars that stay really are there'); assert.deepStrictEqual(list.filter((x) => Math.abs(x.real - x.wide / x.letters) > 2).map((x) => `${x.wide} became ${x.real}`), [], 'the pages really are that wide');
  const bad = list.filter((x) => x.bad.length).map((x) => `${x.page}${x.kind ? `, ${x.kind}` : ''}, ${x.lang} ${x.much}, ${x.wide} wide, ${x.letters * 100} %${x.tight ? ', wide letters and bars that stay' : ''}: ${x.bad.slice(0, 6).join('; ')}`); assert.deepStrictEqual(bad, []);
});

test('window: looking at it again asks for the state only when all scripts of the page are there', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'app', 'ui', 'app.js'), 'utf8'); assert.match(js, /addEventListener\('focus', \(\) => \{ if \(document\.readyState !== 'loading'\) refresh\(\); \}\)/);
});
