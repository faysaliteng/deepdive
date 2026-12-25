'use strict';
/** The user's files on their way to every kind of AI: words and pictures go with the job, stay when the process changes, and an AI that takes no pictures gets the words only and says so. */
require('./helpers/seal');
const test = require('node:test'); const assert = require('node:assert'); const { EventEmitter } = require('node:events'); const W = require('./helpers/world'); const { B, T } = W; const k = W();
const { createClaudeDriver } = require('../src/claude-driver'); const { createCliLines } = require('../src/cli-lines'); const { createChatDriver } = require('../src/chat-driver'); const F = require('../src/files');
const PIC = 'UE9SVFJBSVQ='; const file = { path: '/p/me and you.png', name: 'me and you.png', kind: 'picture', ext: 'png', size: 2e6, pictures: [{ mimeType: 'image/jpeg', data: PIC }] };
const given = (sees = true, own = true) => ({ text: F.told([file], { platform: 'darwin', sees }), own, pictures: sees ? F.pictured([file]) : [] });
const JOB = ['click "Next"\nclick "Save"\n', 'done Step 2 of 2 | It is there.\n']; const screen = () => { const w = k.screen([B('Next', 100, 100), B('Save', 220, 100), T('Welcome', 300, 50)]); w.onDid = () => w.set([B('Next', 100, 100), B('Save', 220, 100), T(`Step ${w.did.length} of 2`, 300, 50)]); return w; };
const count = (x) => JSON.stringify(x).split(PIC).length - 1; const users = (made) => made.flatMap((c) => c.heard).filter((m) => m.type === 'user').map((m) => m.message.content);

/** A made-up claude: every answer is a text, or a function that says nothing by itself. */
function claude(answers) {
  const made = []; let n = 0; return { made, spawnFn: (cmd, args) => { const c = new EventEmitter(); Object.assign(c, { args, heard: [], stdout: new EventEmitter(), stderr: new EventEmitter() }); c.stdout.setEncoding = c.stderr.setEncoding = () => {}; const gone = () => { if (!c.dead) { c.dead = true; setImmediate(() => c.emit('close', 0)); } }; const say = (m) => { if (!c.dead) c.stdout.emit('data', `${JSON.stringify(m)}\n`); }; c.kill = gone;
    c.stdin = { on() {}, end: gone, write(l) { const m = JSON.parse(l); c.heard.push(m); if (m.type !== 'user') return; const a = answers[Math.min(n++, answers.length - 1)]; if (typeof a === 'function') return a(); setImmediate(() => { say({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: a } } }); say({ type: 'result', subtype: 'success', result: a }); }); } }; made.push(c); return c; } };
}
const claudeDriver = (f, w, o = {}) => createClaudeDriver({ entry: { command: '/x/swoopdive' }, bin: '/x/bin/claude', spawnFn: f.spawnFn, tools: () => w.tools, hands: 'lines', ...o });

test('files to Claude Code: words and picture once with the job, and again only for a process that takes over', async () => {
  const f = claude(JOB); const w = screen(); const r = await claudeDriver(f, w).run({ task: 'Use the photo', files: given() }); assert.strictEqual(r.status, 'done', r.message); const all = users(f.made); assert.strictEqual(count(all[0]), 1); assert.strictEqual(count(all[1]), 0, 'not sent twice');
  const i = all[0].findIndex((p) => p.type === 'image' && p.source.data === PIC); assert.match(all[0][i - 1].text, /^From the file me and you\.png/); const words = all[0].filter((p) => p.type === 'text').map((p) => p.text).join('\n'); assert.match(words, /Use the photo/); assert.match(words, /\/p\/me and you\.png/);
  const g = claude([JOB[0], () => {}, JOB[1]]); const r2 = await claudeDriver(g, screen(), { slowMs: 60 }).run({ task: 'Use the photo', files: given() }); assert.strictEqual(r2.status, 'done', r2.message); assert.strictEqual(g.made.length, 2); assert.strictEqual(count(users([g.made[1]])[0]), 1, 'the new process knows nothing yet, so it gets the picture too');
});

test('files to Claude Code: one that is given while it works goes with the next words', async () => {
  let d = null; const w = screen(); const was = w.onDid; w.onDid = (...a) => { was(...a); if (w.did.length === 1) d.steer('take this one as well', F.pictured([file])); }; const f = claude([JOB[0], 'click "Save"\n', JOB[1]]); d = claudeDriver(f, w); const r = await d.run({ task: 'Go on' }); assert.ok(['done', 'failed'].includes(r.status)); const all = users(f.made); assert.strictEqual(count(all[0]), 0); assert.strictEqual(count(all.slice(1)), 1); assert.ok(all.slice(1).some((c) => count(c) && /take this one as well/.test(JSON.stringify(c))), 'the word and the picture come together');
});

test('files: a short command that is done without an AI goes to the AI when a file came with it, and only then', async () => {
  const go = async (files) => { const f = claude(['done Welcome | Good.\n']); const w = screen(); await claudeDriver(f, w).run({ task: 'click Next', files }); return users(f.made).length; };
  const plain = await go(null); assert.strictEqual(await go(given(true, false)), plain, 'files from earlier in the talk slow nothing down'); assert.ok((await go(given())) >= 1);
});

/** Codex and the Agent Client Protocol, spoken by a made-up process. */
function agent(kind, answers, sees) {
  const made = []; let n = 0; const spawnFn = (command, args) => { const c = new EventEmitter(); Object.assign(c, { heard: [], stdout: new EventEmitter(), stderr: new EventEmitter() }); c.stdout.setEncoding = c.stderr.setEncoding = () => {}; const put = (m) => { if (!c.dead) c.stdout.emit('data', `${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`); }; c.kill = () => { if (!c.dead) { c.dead = true; setImmediate(() => c.emit('close', 0)); } };
    c.stdin = { on() {}, end: c.kill, write(l) { const m = JSON.parse(l); c.heard.push(m); if (!m.method || m.id === undefined) return true; let r = {};
      if (m.method === 'thread/start') r = { thread: { id: 't1' } }; if (m.method === 'turn/start') { const id = `u${++n}`; r = { turn: { id } }; setImmediate(() => { put({ method: 'item/started', params: { threadId: 't1', turnId: id, item: { type: 'agentMessage' } } }); put({ method: 'item/agentMessage/delta', params: { threadId: 't1', turnId: id, delta: answers[n - 1] } }); put({ method: 'turn/completed', params: { threadId: 't1', turn: { id, status: 'completed' } } }); }); }
      if (m.method === 'initialize') r = { protocolVersion: 1, agentCapabilities: { promptCapabilities: { image: sees } }, authMethods: [] }; if (m.method === 'session/new') r = { sessionId: 's1' }; if (m.method === 'session/prompt') { put({ method: 'session/update', params: { sessionId: 's1', update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: answers[n++] } } } }); r = { stopReason: 'end_turn' }; }
      setImmediate(() => put({ id: m.id, result: r })); return true; } }; made.push(c); return c; };
  return { spawnFn, asked: () => made.flatMap((c) => c.heard).filter((m) => ['turn/start', 'session/prompt'].includes(m.method)).map((m) => m.params.input || m.params.prompt) };
}
test('files to Codex and to Grok: the picture in their own form; one that takes none gets the words and says so', async () => {
  const go = async (kind, sees) => { const w = screen(); const f = agent(kind, JOB, sees); const seen = []; const d = createCliLines({ kind, command: `/x/${kind}`, env: { PATH: '/bin' }, home: '/nowhere', tools: () => w.tools, spawnFn: f.spawnFn }); const r = await d.run({ task: 'Use the photo', files: given(), onEvent: (e) => seen.push(e.kind) }); d.close(); assert.strictEqual(r.status, 'done', `${kind}: ${r.message}`); return { first: f.asked()[0], all: f.asked(), blind: seen.includes('blind') }; };
  const c = await go('codex', true); assert.ok(c.first.some((p) => p.type === 'image' && p.url === `data:image/jpeg;base64,${PIC}`)); assert.strictEqual(count(c.all), 1); assert.strictEqual(c.blind, false);
  const g = await go('grok', true); assert.ok(g.first.some((p) => p.type === 'image' && p.data === PIC && p.mimeType === 'image/jpeg'));
  const b = await go('grok', false); assert.strictEqual(count(b.all), 0); const t = JSON.stringify(b.first); assert.match(t, /You cannot be shown pictures/); assert.match(t, /me and you\.png/); assert.strictEqual(b.blind, true, 'it finds that out by itself, and the app tells the user');
});

test('files to a service with a key: OpenAI and Anthropic form, kept for the whole job; without pictures the words only', async () => {
  for (const format of ['openai', 'anthropic']) for (const sees of [true, false]) {
    let n = 0; const asked = []; const w = screen(); const fetchFn = async (u, o = {}) => { if (!o.body) return new Response('{"data":[]}'); asked.push(JSON.parse(o.body)); const a = JOB[Math.min(n++, 1)]; const data = format === 'openai' ? [`data: ${JSON.stringify({ choices: [{ delta: { content: a } }] })}`, 'data: [DONE]'] : [{ type: 'message_start', message: { usage: {} } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: a } }, { type: 'message_stop' }].map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}`); return new Response(`${data.join('\n\n')}\n\n`, { headers: { 'content-type': 'text/event-stream' } }); };
    const d = createChatDriver({ baseUrl: 'https://ai.example/v1', apiKey: 'svc_0123456789abcdef', model: 'm-1', format, sees, tools: () => w.tools, fetchFn, retryMs: 1, hands: 'lines' }); const r = await d.run({ task: 'Use the photo', files: given(sees) }); const name = `${format} ${sees}`; assert.strictEqual(r.status, 'done', `${name}: ${r.message}`); assert.strictEqual(asked.length, 2, name);
    for (const q of asked) { assert.strictEqual(count(q), sees ? 1 : 0, name); assert.match(JSON.stringify(q), /me and you\.png/); } if (!sees) assert.match(JSON.stringify(asked[0]), /cannot be shown what is in it/); const roles = asked[1].messages.map((m) => m.role); assert.ok(!roles.some((x, i) => i && x === 'user' && roles[i - 1] === 'user' && format === 'anthropic'), roles.join());
  }
});

test('files on the command line: --file, more than once, goes with the job; one that cannot be taken stops it before it begins', async () => {
  const fs = require('node:fs'); const path = require('node:path'); const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'cli-files-')); const a = path.join(dir, 'a photo.png'); const b = path.join(dir, 'Gäste.csv'); fs.writeFileSync(b, 'Mina;4'); fs.writeFileSync(a, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const seen = []; const server = require('node:http').createServer((q, r) => { let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => { if (t) seen.push(JSON.parse(t)); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ choices: [{ message: { content: 'Nothing to do here.' }, finish_reason: 'stop' }] })); }); }); await new Promise((r) => server.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${server.address().port}/v1`;
  const cli = (args) => new Promise((res) => require('node:child_process').execFile(process.execPath, [path.join(__dirname, '../bin/swoopdive.js'), ...args, '--ai', at, '--model', 'm', '--format', 'openai', '--calls'], { env: { ...process.env, SWOOPDIVE_AI_KEY: 'k-1' }, timeout: 20000 }, (x, out, err) => res({ code: x ? x.code : 0, out, err })));
  try { const [two, blind, gone] = await Promise.all([cli(['run', '--file', a, `--file=${b}`, 'use them']), cli(['run', 'use it', '--file', a, '--blind']), cli(['run', 'use it', '--file', path.join(dir, 'gone.txt')])]); assert.strictEqual(gone.code, 2); assert.match(gone.err, /“gone\.txt” is not there any more/); assert.match(two.err, /The AI sees a small copy of the picture, the beginning of the text/); assert.match(blind.err, /takes no pictures/);
    const q = seen.map((x) => JSON.stringify(x.messages)); assert.strictEqual(q.length, 2); const t = q.find((x) => /use them/.test(x)); assert.ok(t.includes('image_url') && t.includes('Mina;4') && t.includes('a photo.png')); assert.ok(!q.find((x) => /use it/.test(x)).includes('image_url')); } finally { server.close(); }
});
