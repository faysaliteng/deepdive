'use strict';
require('./helpers/by-hand');
/**
 * The packed npm package on a computer that has nothing but Node: installed in an empty folder, with an empty home and an empty npm
 * cache, and on a Mac with every tool of Xcode replaced by one that fails and says that it was called. Then `npx swoopdive mcp` is
 * started the way an MCP client does it. Without --real nothing on the screen is touched: it only says hello, lists the tools and asks for the
 * helper's state. --real (for machines nobody works at) also starts a job in
 * Notepad, on Linux in Mousepad, and wants a picture back; not on a Mac.
 *
 *   npm pack && node test/npm-install-check.js swoopdive-0.12.3.tgz [--real]
 */
const { spawn, spawnSync, execFileSync } = require('child_process'); const crypto = require('crypto'); const fs = require('fs'); const os = require('os'); const path = require('path');

const mac = process.platform === 'darwin'; const win = process.platform === 'win32'; const linux = process.platform === 'linux'; const desk = linux && !!process.env.DISPLAY; const NOTES = linux ? 'Mousepad' : 'Notepad'; const real = process.argv.includes('--real');
const given = process.argv.slice(2).find((a) => !a.startsWith('--')); if (!given || !fs.existsSync(given)) { console.error('Which package? node test/npm-install-check.js swoopdive-….tgz'); process.exit(2); }
const base = fs.realpathSync(fs.mkdtempSync(path.join(process.env.CHECK_DIR || os.tmpdir(), 'swoopdive-npm-'))); const dir = (n) => { const d = path.join(base, n); fs.mkdirSync(d, { recursive: true }); return d; };
const TOOLS = ['swift', 'swiftc', 'xcrun', 'xcodebuild', 'xcode-select', 'clang', 'clang++', 'cc', 'gcc', 'g++', 'c++', 'ld', 'make', 'lipo', 'vtool', 'python3', 'git'];
const tgz = path.join(dir('download'), 'swoopdive.tgz'); fs.copyFileSync(given, tgz); // not beside the sources
const called = path.join(base, 'called.txt'); const shims = dir('no-xcode'); const told = (t) => console.log(t);
let bad = 0; const check = (ok, what) => { told(`${ok ? 'ok  ' : 'BAD '} ${what}`); if (!ok) bad++; return ok; };

if (mac) for (const t of TOOLS) fs.writeFileSync(path.join(shims, t), `#!/bin/sh\necho "${t} $*" >> '${called}'\necho "${t}: there is no Xcode here" >&2\nexit 97\n`, { mode: 0o755 });
/** A fresh world: a home and an npm cache of its own, and on a Mac nothing of this process' surroundings. */
function world(name) {
  const npm = { npm_config_cache: dir(`${name}-cache`), npm_config_update_notifier: 'false', npm_config_audit: 'false', npm_config_fund: 'false' };
  if (mac) return { PATH: [shims, path.dirname(process.execPath), '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(':'), HOME: dir(`${name}-home`), TMPDIR: dir(`${name}-tmp`), DEVELOPER_DIR: path.join(base, 'no-xcode-here'), LANG: 'en_US.UTF-8', ...npm };
  const own = { ...process.env }; for (const k of Object.keys(own)) if (/^(?:path|npm_(?!config_prefix$).*|node_test_context)$/i.test(k)) delete own[k]; // the prefix says which npm it is
  return { ...own, [win ? 'Path' : 'PATH']: process.env.PATH || process.env.Path, npm_config_userconfig: path.join(base, 'none'), ...npm };
}
const shell = win; const q = (a) => (win && /\s/.test(a) ? `"${a}"` : a); // npm and npx are .cmd files on Windows
function run(cmd, args, o) { const r = spawnSync(cmd, args.map(q), { encoding: 'utf8', shell, timeout: 240000, ...o }); if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} ended with ${r.status}: ${(r.stderr || (r.error && r.error.message) || '').slice(-800)}`); return r.stdout; }
/** Every file of a folder: its path, its content, whether it may be started, and when it was written. */
function listing(folder) {
  const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { walk(p); continue; } const s = fs.statSync(p); out.push(`${path.relative(folder, p)} ${crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')} ${(s.mode & 0o111).toString(8)} ${s.mtimeMs}`); } };
  walk(folder); return out.sort();
}
/** The programs started below a process, with their command lines. */
function below(pid) {
  const all = win
    ? JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress'], { encoding: 'utf8', maxBuffer: 1 << 26 })).map((p) => ({ pid: p.ProcessId, up: p.ParentProcessId, line: p.CommandLine || '' }))
    : execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean).map((m) => ({ pid: +m[1], up: +m[2], line: m[3] }));
  const out = []; const from = [pid]; while (from.length) { const up = from.pop(); for (const p of all) if (p.up === up && !out.includes(p)) { out.push(p); from.push(p.pid); } } return out;
}
const HELPER = mac ? /akron-computer-helper$/ : linux ? /akron-linux-helper$/ : /AkronUiaHelper\.ps1"?\s*$/;

/** One MCP client: starts the server, talks to it, and looks which helper runs below it. */
async function talk(what, args, { cwd, env }) {
  const t0 = Date.now(); const p = spawn('npx', args.map(q), { cwd, env, shell, stdio: ['pipe', 'pipe', 'pipe'] }); let out = ''; let err = ''; const waiting = new Map(); const strange = [];
  const ended = new Promise((res) => { p.on('exit', (code) => { for (const f of waiting.values()) f(null); res(code); }); p.on('error', (e) => { err += e.message; for (const f of waiting.values()) f(null); res(-1); }); });
  p.stderr.on('data', (d) => { err += d; }); p.stdin.on('error', () => {});
  p.stdout.on('data', (d) => { out += d; const lines = out.split('\n'); out = lines.pop(); for (const l of lines) { let m; try { m = JSON.parse(l); } catch (_) { m = null; } if (!m || m.jsonrpc !== '2.0') { strange.push(l); continue; } const f = waiting.get(m.id); if (f) { waiting.delete(m.id); f(m); } } });
  let id = 0; let gone = false; ended.then(() => { gone = true; }); const say = (m) => p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
  const ask = (method, params, ms = 120000) => new Promise((res) => { if (gone) return res(null); const n = ++id; const t = setTimeout(() => { waiting.delete(n); res(null); }, ms); waiting.set(n, (m) => { clearTimeout(t); res(m); }); say({ id: n, method, params }); });
  told(`\n${what}: npx ${args.map((a) => a.replace(base, '…')).join(' ')}`);
  const hello = await ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'npm-install-check', version: '1' } }); const ms = Date.now() - t0;
  const who = hello && hello.result && hello.result.serverInfo; check(!!who, `initialize: ${who ? `${who.name} ${who.version}, protocol ${hello.result.protocolVersion}, ${ms} ms after the start` : `no answer. ${err.slice(-600)}`}`); say({ method: 'notifications/initialized' });
  const list = await ask('tools/list', {}); const names = ((list && list.result && list.result.tools) || []).map((t) => t.name); const want = ['start', 'step', 'steps', 'mark', 'finish', 'stop'].map((n) => `swoopdive_${n}`); check(names.length === want.length && want.every((n) => names.includes(n)), `tools/list: ${names.join(', ')}`);
  const state = await ask('tools/call', { name: 'swoopdive_stop', arguments: {} }); const words = (((state || {}).result || {}).content || [{}])[0].text; check(words === 'No job is running.', `a call that touches nothing: ${words}`);
  let helper = null; for (let i = 0; (mac || win || desk) && i < 40 && !helper && !gone; i++) { helper = below(p.pid).find((x) => HELPER.test(x.line)) || null; if (!helper) await new Promise((r) => setTimeout(r, 500)); }
  if (mac || win || desk) check(!!helper, `the helper that runs: ${helper ? helper.line.split(base).join('…') : 'none'}`);
  if (real && (win || desk)) {
    const job = await ask('tools/call', { name: 'swoopdive_start', arguments: { task: `Open ${NOTES} and write hello`, app: NOTES, steps: [{ action: 'type', text: 'hello from npm' }] } }, 150000); const c = ((job || {}).result || {}).content || []; const pic = c.find((x) => x.type === 'image');
    check(!!pic && !job.result.isError, `a real job in ${NOTES}: ${pic ? `a picture of ${Math.round(pic.data.length * 0.75 / 1024)} KB` : 'no picture'}; ${(c.find((x) => x.type === 'text') || { text: 'no answer' }).text.slice(0, 260).replace(/\s+/g, ' ')}`);
    if (linux && process.env.CI) require('child_process').spawnSync('killall', ['-q', 'mousepad']); // the next round finds an empty desk again: SwoopDive does not type over text it has not seen
    const fin = await ask('tools/call', { name: 'swoopdive_finish', arguments: { result: 'done' } }); told(`     ${((((fin || {}).result || {}).content || [{}])[0].text || '').slice(0, 160)}`);
  }
  p.stdin.end(); const code = await Promise.race([ended, new Promise((r) => { const t = setTimeout(() => r('still running'), 20000); t.unref(); })]); check(code === 0, `it ends when the client goes: ${code}`); if (code === 'still running') p.kill();
  check(!strange.length && !out.trim(), `only MCP messages on stdout${strange.length ? `, but: ${strange.slice(0, 3).join(' | ').slice(0, 300)}` : ''}`); if (err.trim()) told(`     stderr: ${err.trim().split(base).join('…').slice(0, 400)}`);
  return helper ? helper.line : '';
}

(async () => {
  const env = world('a'); const home = dir('project');
  told(`${process.platform} ${os.release()} ${process.arch}, node ${process.version}, npm ${run('npm', ['--version'], { env }).trim()}; package ${path.basename(given)}, ${fs.statSync(given).size} bytes`);
  if (mac) { const no = spawnSync('swiftc', ['--version'], { env, encoding: 'utf8' }); const sel = spawnSync('/usr/bin/xcrun', ['--find', 'swiftc'], { env, encoding: 'utf8' }); check(no.status === 97 && sel.status !== 0, `no compiler here: swiftc says "${no.stderr.trim()}", /usr/bin/xcrun ends with ${sel.status}`); fs.rmSync(called, { force: true }); }
  run('npm', ['install', tgz], { cwd: home, env }); const pkg = path.join(home, 'node_modules', 'swoopdive'); const before = listing(pkg); check(before.length > 50, `installed in an empty folder: ${before.length} files, beside it ${fs.readdirSync(path.join(home, 'node_modules')).filter((n) => !n.startsWith('.') && n !== 'swoopdive').join(', ')}`);
  if (mac) {
    const file = path.join(pkg, 'build', 'computer-helper', 'akron-computer-helper'); const b = fs.readFileSync(file); const kinds = b.readUInt32BE(0) === 0xcafebabe ? Array.from({ length: b.readUInt32BE(4) }, (_, i) => ({ 0x01000007: 'x86_64', 0x0100000c: 'arm64' }[b.readUInt32BE(8 + i * 20)] || '?')) : ['not universal'];
    check(kinds.includes('arm64') && kinds.includes('x86_64') && (fs.statSync(file).mode & 0o111) === 0o111, `the shipped helper: ${kinds.join(' + ')}, mode ${(fs.statSync(file).mode & 0o777).toString(8)}, ${b.length} bytes`);
    check(spawnSync('/usr/bin/codesign', ['--verify', '--strict', '--all-architectures', file]).status === 0, 'its signature is whole');
  }
  const at = (l, folder) => (!mac && !win && !desk) || l.split(path.sep).join('/').toLowerCase().includes(folder.split(path.sep).join('/').toLowerCase());
  check(at(await talk('Installed', ['--no-install', 'swoopdive', 'mcp'], { cwd: home, env }), pkg), 'and it is the one from this package');
  const ping = "const n = require('swoopdive/src/native').createNativeFor(); n.ping().then((r) => { console.log(JSON.stringify({ helper: r && r.version, trusted: r && r.trusted, ...(r ? {} : n.status()) })); process.exit(r ? 0 : 1); });";
  const r = mac || win || desk ? spawnSync(process.execPath, ['-e', ping], { cwd: home, env, encoding: 'utf8', timeout: 60000 }) : null; if (r) check(r.status === 0, `the helper answers: ${(r.stdout || r.stderr).trim().slice(0, 300)}`);
  if (mac) { const w = (d, on) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) w(path.join(d, e.name), on); fs.chmodSync(d, on ? 0o755 : 0o555); }; w(pkg, false); await talk('In a folder that cannot be written to', ['--no-install', 'swoopdive', 'mcp'], { cwd: home, env }); w(pkg, true); }
  const after = listing(pkg); check(JSON.stringify(after) === JSON.stringify(before), 'nothing was written into the package');
  // `file:` and not the bare path: npx would take a file that is there for the program itself. By its name, once it is published, this is `npx -y swoopdive mcp`.
  const other = world('b'); const from = await talk('From nothing, as npx does it', ['-y', `file:${tgz.split(path.sep).join('/')}`, 'mcp'], { cwd: dir('empty'), env: other }); check(at(from, other.npm_config_cache), "and it is the one in npx' own folder");
  if (mac) check(!fs.existsSync(called), `no tool of Xcode was called${fs.existsSync(called) ? `, but: ${fs.readFileSync(called, 'utf8')}` : ''}`);
  told(`\n${bad ? `${bad} BAD` : 'All good.'} (${base})`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
