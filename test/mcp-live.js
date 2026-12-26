'use strict';
require('./helpers/by-hand');
/** An installed SwoopDive app, called the way Claude calls it: one real job in Calculator. Run: SWOOPDIVE_EXE=<SwoopDive.exe, SwoopDive.app/Contents/MacOS/SwoopDive, /opt/SwoopDive/swoopdive or an .AppImage> node test/mcp-live.js */
const { spawn } = require('child_process'); const path = require('path');
const exe = process.env.SWOOPDIVE_EXE; const parts = process.platform === 'darwin' ? path.join(path.dirname(exe), '..', 'Resources') : path.join(path.dirname(exe), 'resources');
const core = path.join(parts, 'app', 'core', 'bin', 'swoopdive.js'); const image = /\.AppImage$/.test(exe); // one file: it is called by itself
const p = image ? spawn(exe, ['--mcp'], { stdio: ['pipe', 'pipe', 'inherit'] }) : spawn(exe, [core, 'mcp'], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: ['pipe', 'pipe', 'inherit'] });
const end = (code, why) => { console.log(why); p.stdin.end(); setTimeout(() => { p.kill(); process.exit(code); }, 1500); };
const send = (m) => p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
let buf = ''; setTimeout(() => end(1, 'no answer in 90 s'), 90000);
p.on('exit', (c) => { console.log(`the server ended (${c})`); process.exit(1); });
p.stdout.on('data', (d) => {
  buf += d; const lines = buf.split('\n'); buf = lines.pop();
  for (const l of lines.filter(Boolean)) {
    const m = JSON.parse(l);
    if (m.id === 1) { send({ method: 'notifications/initialized' }); send({ id: 2, method: 'tools/call', params: { name: 'swoopdive_start', arguments: { task: 'Work out 12 times 34 in Calculator', app: 'Calculator', steps: [{ action: 'wait', ms: 2000 }, { action: 'type', text: '12*34' }, { action: 'key', combo: 'return' }, { action: 'wait', ms: 800 }], expect: '408' } } }); }
    if (m.id === 2) { const t = (m.result.content.find((c) => c.type === 'text') || {}).text || ''; p.removeAllListeners('exit'); end(/408.* is on the screen/.test(t) && !m.result.isError ? 0 : 1, t); }
  }
});
send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
