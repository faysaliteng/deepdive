'use strict';
/** Nothing in the bar or the box is cut, broken, on top of something else or too near to it: measured in the real page, in every state. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
let electron = ''; try { electron = require(path.join(__dirname, '..', 'app', 'node_modules', 'electron')); } catch (_) {} const there = !!electron && fs.existsSync(electron) && (process.platform !== 'linux' || !!process.env.DISPLAY);

test('bar and box: every state, usual and small, English, German, Hindi, Bengali and Arabic, letters of 100 % and 150 %: nothing outside, on each other, cut or crowded, and every line runs the way it is written', { skip: !there && 'Electron is not installed here', timeout: 200000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-measure-')); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS; delete env.TONGUE; /* here always all languages */ const p = spawn(electron, [path.join(__dirname, 'box-page.js'), `--user-data-dir=${dir}`], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; let err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  const timer = setTimeout(() => p.kill(), 190000); const code = await new Promise((r) => p.on('close', r)); clearTimeout(timer); fs.rmSync(dir, { recursive: true, force: true }); const line = out.split('\n').find((l) => l.startsWith('MEASURED ')); assert.ok(line, `code ${code}: ${out.slice(-600)}${err.slice(-600)}`);
  const { letters, list } = JSON.parse(line.slice(9)); assert.strictEqual(letters, 1.5, 'the letters really are larger'); assert.ok(list.length >= 1400, `${list.length} measured`);
  const bad = list.filter((x) => x.bad.length).map((x) => `${x.kind} “${x.name}”, ${x.lang}, ${x.wide} wide, ${x.letters * 100} %: ${x.bad.join('; ')}`); assert.deepStrictEqual(bad, []);
  assert.ok(list.some((x) => x.time === '1:02:15 h') && list.some((x) => x.time === '1:15 min')); assert.ok(list.some((x) => x.kind === 'box' && x.wide === 420 && x.letters === 1 && x.invites === 'Tell it something while it works'), 'the whole sentence where it fits');
});
