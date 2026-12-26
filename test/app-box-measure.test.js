'use strict';
/** Nothing in the bar or the box is cut, broken, on top of something else or too near to it: measured in the real page, in every state. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
let electron = ''; try { electron = require(path.join(__dirname, '..', 'app', 'node_modules', 'electron')); } catch (_) {} const there = !!electron && fs.existsSync(electron) && (process.platform !== 'linux' || !!process.env.DISPLAY);

/** Starts the page that measures, and gives what it has found. */
async function measured(more = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-measure-')); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS; delete env.TONGUE; delete env.ONLY; delete env.LOOKS; /* here always all */ Object.assign(env, more); const p = spawn(electron, [path.join(__dirname, 'box-page.js'), `--user-data-dir=${dir}`], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; let err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  const timer = setTimeout(() => p.kill(), 190000); const code = await new Promise((r) => p.on('close', r)); clearTimeout(timer); fs.rmSync(dir, { recursive: true, force: true }); const line = out.split('\n').find((l) => l.startsWith('MEASURED ')); assert.ok(line, `code ${code}: ${out.slice(-600)}${err.slice(-600)}`);
  return JSON.parse(line.slice(9));
}
const wrong = (list) => list.filter((x) => x.bad.length).map((x) => `${x.kind} “${x.name}”, ${x.lang}, ${x.wide} wide, ${x.look ? JSON.stringify(x.look) : `${x.letters * 100} %`}: ${x.bad.join('; ')}`);

test('bar and box: every state, usual and small, English, German, Hindi, Bengali and Arabic, letters of 100 % and 150 %: nothing outside, on each other, cut or crowded, and every line runs the way it is written', { skip: !there && 'Electron is not installed here', timeout: 200000 }, async () => {
  const { letters, list } = await measured(); assert.strictEqual(letters, 1.5, 'the letters really are larger'); assert.ok(list.length >= 1400, `${list.length} measured`);
  assert.deepStrictEqual(wrong(list), []);
  assert.ok(list.some((x) => x.time === '1:02:15 h') && list.some((x) => x.time === '1:15 min')); assert.ok(list.some((x) => x.kind === 'box' && x.wide === 400 && x.letters === 1 && x.invites === 'Tell it something while it works'), 'the whole sentence where it fits');
});

test('bar and box in every size, width, theme and design of the settings, with everything in it and with the current step only: nothing cut, on each other or pale, never taller than its window, and a question never shines through', { skip: !there && 'Electron is not installed here', timeout: 200000 }, async () => {
  const { list } = await measured({ LOOKS: '1' }); const looks = require('../app/lib/look'); assert.deepStrictEqual(wrong(list), []); assert.ok(list.length >= 7500, `${list.length} measured`); const elsewhere = { floats: ['voice', 'none'], beside: ['text', 'none'], boxSide: ['left'], asksAt: ['box'] }; /* the voice button and the words beside it are measured in voice-page.js; the side is only a place; a question in the box is one of the states above; nothing at all is nothing to measure */ for (const [k, all] of Object.entries(looks.CHOICES)) for (const v of all) assert.ok((elsewhere[k] || []).includes(v) || list.some((x) => x.look[k] === v), `${k}: ${v}`); for (const n of looks.RANGE.barSize) assert.ok(list.some((x) => x.look.barSize === n), String(n));
  const tall = (o) => list.find((x) => x.lang === 'en' && x.kind === 'box' && x.name === 'works' && Object.entries({ barSize: 100, boxWide: 'normal', theme: 'ocean', design: 'glass', ...o }).every(([k, v]) => x.look[k] === v)).height; assert.ok(tall({ boxShows: 'step' }) < tall({ boxShows: 'all' }) / 3, 'the small box is small');
});
