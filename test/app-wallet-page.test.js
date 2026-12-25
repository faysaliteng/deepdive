'use strict';
/** The page Wallet does what it says, in a real page with the real service behind it; and SwoopDive's own form for a card is black in its pictures like that of a shop. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawn } = require('child_process'); const { cardFields } = require('../src/card-fields');
let electron = ''; try { electron = require(path.join(__dirname, '..', 'app', 'node_modules', 'electron')); } catch (_) {} const there = !!electron && fs.existsSync(electron) && (process.platform !== 'linux' || !!process.env.DISPLAY); const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'ui', 'index.html'), 'utf8');

test('wallet page: add, change, take first, delete one, delete everything, "Ask me before paying", a card that has run out; no number ever comes back to the page', { skip: !there && 'Electron is not installed here', timeout: 90000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-wallet-')); const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS; const p = spawn(electron, [path.join(__dirname, 'wallet-page.js'), `--user-data-dir=${dir}`], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; let err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
  const timer = setTimeout(() => p.kill(), 80000); const code = await new Promise((r) => p.on('close', r)); clearTimeout(timer); fs.rmSync(dir, { recursive: true, force: true }); const line = out.split('\n').find((l) => l.startsWith('WALLET ')); assert.ok(line, `code ${code}: ${out.slice(-900)}${err.slice(-600)}`); assert.deepStrictEqual(JSON.parse(line.slice(7)), []);
});

test('wallet page: the fields of its own form for a card are known as such, so they are black in every picture as well', () => {
  const form = html.slice(html.indexOf('id="card-form"'), html.indexOf('id="wallet-addresses-title"')); const labels = [...form.matchAll(/<label>([^<]+)(?:<span[^>]*>[^<]*<\/span>)?<(?:input|select) id="card-(\w+)"/g)].map((m) => [m[2], m[1].trim()]); assert.deepStrictEqual(labels.map((l) => l[0]), ['name', 'holder', 'number', 'month', 'year', 'code']);
  const nodes = [{ i: 0, p: -1, role: 'AXWindow', title: 'SwoopDive' }, { i: 1, p: 0, role: 'AXWebArea', title: 'SwoopDive', url: 'file:///ui/index.html' }, ...labels.map(([k, l], n) => ({ i: n + 2, p: 1, role: ['month', 'year'].includes(k) ? 'AXPopUpButton' : 'AXTextField', title: l, x: 10, y: 40 * n, w: 200, h: 30 }))]; const got = cardFields(nodes, { windowOf: () => nodes[0], frameOf: () => null }); const kind = (k) => (got.get(labels.findIndex((l) => l[0] === k) + 2) || {}).card; assert.strictEqual(kind('number'), 'number'); assert.strictEqual(kind('code'), 'code'); for (const k of ['holder', 'month', 'year']) assert.ok(kind(k), k); assert.ok(!kind('name'), 'the name you give it is no secret');
});

test('wallet page: the floating bar has no way to the wallet, and "Erase everything" names it', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'app', 'main.js'), 'utf8'); const may = /if \(float && !\[([^\]]*)\]\.includes\(op\)\) return \{ ok: false/.exec(main)[1]; assert.ok(!/wallet/.test(may)); assert.match(html, /“Erase everything” also deletes your keys, wallet,/); assert.match(html, /Your AI and its key, wallet, saved jobs, history, memory and skills stay/);
});
