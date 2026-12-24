'use strict';
/** Talks to oracle.ps1, which stays idle while a tool's step is being measured. */
const { spawn, execFileSync } = require('child_process'); const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function createOracle() {
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'oracle.ps1')], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
  const wait = []; let buf = '';
  p.stdout.setEncoding('utf8'); p.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); for (const x of l) { const f = wait.shift(); if (f) f(JSON.parse(x)); } });
  const answer = () => new Promise((r) => wait.push(r)); const started = answer();
  const ask = async (cmd, o = {}) => { await started; p.stdin.write(`${JSON.stringify({ cmd, ...o })}\n`); return answer(); };
  const until = async (fn, ms) => { const t = Date.now(); for (;;) { const v = await fn(); if (v || Date.now() - t > ms) return v; await sleep(10); } };
  const kill = (...names) => { for (const n of names) try { execFileSync('taskkill', ['/f', '/t', '/im', `${n}.exe`], { stdio: 'ignore' }); } catch (_) {} };
  /** Asks a program to close, as its own X does. */
  const close = (n) => { try { execFileSync('taskkill', ['/im', `${n}.exe`], { stdio: 'ignore' }); } catch (_) {} };
  return { ask, until, kill, close };
}
module.exports = { createOracle, sleep };
