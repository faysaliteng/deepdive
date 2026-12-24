'use strict';
/** A minimal MCP client over stdio. Every call is timed from the moment the request is written to the moment its whole answer has arrived. */
const { spawn, execFileSync } = require('child_process');

function connect({ command, args = [], env = {}, cwd, log = () => {} }) {
  const p = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  const open = new Map(); let id = 0; let buf = Buffer.alloc(0); let stderr = ''; let gone = null;
  p.stderr.on('data', (d) => { stderr = (stderr + d).slice(-6000); });
  p.on('error', (e) => { gone = e; for (const f of open.values()) f({ error: { message: String(e) } }, 0); });
  p.on('exit', (c) => { gone = gone || new Error(`server ended (${c})`); for (const f of open.values()) f({ error: { message: gone.message } }, 0); open.clear(); });
  p.stdout.on('data', (d) => {
    const at = process.hrtime.bigint(); buf = Buffer.concat([buf, d]); let n;
    while ((n = buf.indexOf(10)) >= 0) {
      const line = buf.subarray(0, n); buf = buf.subarray(n + 1); if (!line.length) continue;
      let m; try { m = JSON.parse(line.toString('utf8')); } catch (_) { continue; }
      const f = open.get(m.id); if (f && m.method === undefined) { open.delete(m.id); f(m, line.length, at); }
    }
  });
  function request(method, params, timeout = 90000) {
    return new Promise((resolve) => {
      const mine = ++id; const t0 = process.hrtime.bigint(); const wall = Date.now();
      const timer = setTimeout(() => { open.delete(mine); resolve({ ms: timeout, wall, bytes: 0, error: `no answer in ${timeout} ms` }); }, timeout);
      const done = (m, bytes, at = process.hrtime.bigint()) => { clearTimeout(timer); resolve({ ms: Number(at - t0) / 1e6, wall, bytes, result: m.result, ...(m.error ? { error: m.error.message } : {}) }); };
      if (gone) return done({ error: { message: gone.message } }, 0);
      open.set(mine, done); p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: mine, method, params })}\n`);
    });
  }
  return {
    pid: p.pid, request, stderr: () => stderr,
    async hello() {
      const r = await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'bench', version: '1' } });
      p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
      const l = await request('tools/list', {}); return { ms: r.ms + l.ms, server: r.result && r.result.serverInfo, tools: ((l.result || {}).tools || []) };
    },
    /** One tool call: { ms, text, image (Buffer|null), structured, isError }. */
    async call(name, args = {}, timeout) {
      const r = await request('tools/call', { name, arguments: args }, timeout); const c = (r.result && r.result.content) || [];
      const pic = c.filter((x) => x.type === 'image').pop();
      const out = { tool: name, args, ms: r.ms, wall: r.wall, bytes: r.bytes, text: r.error ? `ERROR ${r.error}` : c.filter((x) => x.type === 'text').map((x) => x.text).join('\n'), image: pic ? Buffer.from(pic.data, 'base64') : null, mime: pic && pic.mimeType, structured: r.result && r.result.structuredContent, isError: !!(r.error || (r.result && r.result.isError)) };
      log(out); return out;
    },
    async close() { p.stdin.end(); await new Promise((r) => { if (gone) return r(); p.on('exit', r); setTimeout(r, 3000); }); if (p.exitCode === null) try { execFileSync('taskkill', ['/f', '/t', '/pid', String(p.pid)], { stdio: 'ignore' }); } catch (_) {} },
  };
}
module.exports = { connect };
