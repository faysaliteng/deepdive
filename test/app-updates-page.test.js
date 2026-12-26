'use strict';
/** The page Updates and the repair on the page Access do what they say, in a real page with the real modules behind it. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process');
let electron = ''; try { electron = require(path.join(__dirname, '..', 'app', 'node_modules', 'electron')); } catch (_) {} const there = !!electron && fs.existsSync(electron) && (process.platform !== 'linux' || !!process.env.DISPLAY);

test('updates page: look, what is new, a job that runs, a wrong file, stop, install; and the repair that asks first', { skip: !there && 'Electron is not installed here', timeout: 90000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-updates-')); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS; const p = spawn(electron, [path.join(__dirname, 'updates-page.js'), `--user-data-dir=${dir}`], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; let err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  const timer = setTimeout(() => p.kill(), 80000); const code = await new Promise((r) => p.on('close', r)); clearTimeout(timer); fs.rmSync(dir, { recursive: true, force: true }); const line = out.split('\n').find((l) => l.startsWith('UPDATES ')); assert.ok(line, `code ${code}: ${out.slice(-900)}${err.slice(-600)}`); assert.deepStrictEqual(JSON.parse(line.slice(8)), []);
});
