'use strict';
/**
 * How fast SwoopDive's own part is: real clicks and keys in Calculator, through the MCP server that Claude uses, each
 * measured from the request to the answer with the new picture. No AI is asked, so its thinking time is not in here.
 *   npm run speed          (it uses the mouse and keyboard for about 20 seconds; Escape twice stops it)
 */
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');
const dd = require('..');
const { buildSnapshot } = require('../src/ax-snapshot');

const DIGITS = { 1: /^(1|one)$/i, 2: /^(2|two)$/i, 4: /^(4|four)$/i, 5: /^(5|five)$/i, 7: /^(7|seven)$/i, 8: /^(8|eight)$/i }; const ORDER = ['1', '8', '4', '5', '7', '2'];
const server = spawn(process.execPath, [path.join(__dirname, '..', 'bin', 'swoopdive.js'), 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map(); let n = 0; let buf = '';
server.stdout.setEncoding('utf8');
server.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w(m.result || m); } } });
const rpc = (method, params) => new Promise((r) => { waiting.set(++n, r); server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`); });
const say = (r) => (((r || {}).content || []).find((c) => c.type === 'text') || { text: JSON.stringify(r) }).text;
/** One call: its time in ms. A step that was not done ends the test: a fast failure is no speed. */
async function call(name, args) { const t = performance.now(); const r = await rpc('tools/call', { name, arguments: args }); const ms = performance.now() - t; if (r.isError || !r.content) throw new Error(say(r)); call.last = r; return ms; }
const middle = (l) => { const s = [...l].sort((a, b) => a - b); return { median: Math.round(s[Math.floor(s.length / 2)]), fastest: Math.round(s[0]), slowest: Math.round(s[s.length - 1]), times: s.length }; };
/** `clean` runs before every `each`-th time and is not counted: a full display takes no more digits, and a step that changes nothing is waited for longer. */
const times = async (count, f, each = 0) => { const l = []; for (let i = 0; i < count; i++) { if (each && i && i % each === 0) await clean(); l.push(await f(i)); } if (each) await clean(); return middle(l); };
const clean = () => call('swoopdive_step', { action: 'key', combo: 'escape' });

(async () => {
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'speed', version: '1' } });
  await call('swoopdive_start', { task: 'measure clicks and keys in Calculator', app: 'Calculator' });
  const size = /(\d+)×(\d+) pixels/.exec(say(call.last)); const native = dd.createNativeFor({}); const st = await native.watchStart({}); const seen = buildSnapshot(await native.tree({ app: 'Calculator' }), {}); await native.watchStop({}); if (native.stop) native.stop();
  const k = Number(size[1]) / (st.pointsWidth || st.width); const at = {};
  for (const [d, re] of Object.entries(DIGITS)) { const e = seen.elements.find((x) => x.kind === 'button' && re.test(x.label)); if (!e) throw new Error(`The ${d} key was not found in Calculator.`); at[d] = { name: e.label, x: Math.round((e.center.x - (st.originX || 0)) * k), y: Math.round((e.center.y - (st.originY || 0)) * k) }; }
  await clean(); const point = (d) => ({ action: 'click', x: at[d].x, y: at[d].y, target: d }); const out = {};
  out['one click at a point, with the new picture'] = await times(18, (i) => call('swoopdive_step', point(ORDER[i % 6])), 6);
  out['one click by name, with the new picture'] = await times(18, (i) => call('swoopdive_step', { action: 'click', name: at[ORDER[i % 6]].name }), 6);
  out['six clicks in one call'] = await times(5, () => call('swoopdive_steps', { steps: ORDER.map(point) }), 1);
  out['one key'] = await times(12, (i) => call('swoopdive_step', { action: 'key', combo: ORDER[i % 6] }), 6);
  await call('swoopdive_stop', {});
  out['a whole sum: Calculator to the front, every button clicked, result checked'] = await times(5, async (i) => { const ms = await call('swoopdive_start', { task: `compute 125*${8 + i}`, app: 'Calculator', steps: [{ action: 'key', combo: 'escape' }, { action: 'type', text: `125*${8 + i}=` }], expect: String(125 * (8 + i)) }); if (!/Job ended \(done\)/.test(say(call.last))) throw new Error(say(call.last)); return ms; });
  const cpu = os.cpus()[0] || {}; console.log(`SwoopDive ${require('../package.json').version} on ${process.platform === 'win32' ? 'Windows' : 'macOS'} ${os.release()}, ${String(cpu.model || '').trim()}, ${os.cpus().length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB; load ${os.loadavg()[0].toFixed(1)}`);
  if (process.argv.includes('--json')) console.log(JSON.stringify(out)); else for (const [what, m] of Object.entries(out)) console.log(`${String(m.median).padStart(6)} ms  ${what} (median of ${m.times}; ${m.fastest} to ${m.slowest})`);
  server.stdin.end(); setTimeout(() => process.exit(0), 800);
})().catch((e) => { console.error(`Not measured: ${(e && e.message) || e}`); server.stdin.end(); setTimeout(() => process.exit(1), 800); });
