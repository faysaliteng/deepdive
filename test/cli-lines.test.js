'use strict';
// Jobs through the other command-line agents (Codex, and those that speak the Agent Client Protocol), with made-up processes.
const test = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const { EventEmitter } = require('node:events');
const world = require('./helpers/world')(); const { B, T } = require('./helpers/world'); const { createCliLines, codexConfig, serversOf, wordsFor } = require('../src/cli-lines');

/** A made-up process that speaks JSON lines. `on(method, params, me)` → the answer, or { error }. */
function fake(on) {
  const made = []; const spawnFn = (command, args, opt) => {
    const c = new EventEmitter(); Object.assign(c, { command, args, opt, heard: [], stdout: new EventEmitter(), stderr: new EventEmitter() }); c.stdout.setEncoding = c.stderr.setEncoding = () => {};
    c.tell = (method, params) => { if (!c.dead) c.stdout.emit('data', `${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`); }; c.want = (id, method, params) => c.stdout.emit('data', `${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    c.kill = () => { if (!c.dead) { c.dead = true; setImmediate(() => c.emit('close', 0)); } };
    c.stdin = { on() {}, end: c.kill, write: (l) => { const m = JSON.parse(l); c.heard.push(m); if (!m.method || m.id === undefined) return true; Promise.resolve(on(m.method, m.params, c)).then((r) => { if (!c.dead) c.stdout.emit('data', `${JSON.stringify({ jsonrpc: '2.0', id: m.id, ...(r && r.error ? { error: r.error } : { result: r || {} }) })}\n`); }); return true; } };
    made.push(c); return c;
  }; return { made, spawnFn, said: (method) => made.flatMap((c) => c.heard).filter((m) => m.method === method).map((m) => m.params) };
}
/** Codex, with its answers one after the other. */
const codex = (answers, more = {}) => { let n = 0; return fake((method, p, c) => {
  if (more[method]) { const r = more[method](p, c); if (r !== undefined) return r; }
  if (method === 'thread/start') return { thread: { id: 't1' } };
  if (method === 'turn/start') { const id = `u${++n}`; const text = answers[n - 1]; setImmediate(() => {
    c.tell('turn/started', { threadId: 't1', turn: { id } }); if (typeof text === 'function') return text(c, id);
    c.tell('item/started', { threadId: 't1', turnId: id, item: { type: 'agentMessage' } }); c.tell('item/agentMessage/delta', { threadId: 'other', delta: 'click "Wrong"\n' }); for (const x of String(text).match(/.{1,7}|\n/gs)) c.tell('item/agentMessage/delta', { threadId: 't1', turnId: id, delta: x });
    c.tell('thread/tokenUsage/updated', { threadId: 't1', tokenUsage: { last: { inputTokens: 100, cachedInputTokens: 60, outputTokens: 7 } } }); c.tell('turn/completed', { threadId: 't1', turn: { id, status: 'completed' } }); }); return { turn: { id } }; }
  return {}; }); };
const acp = (answers, more = {}) => { let n = 0; return fake(async (method, p, c) => {
  if (more[method]) { const r = more[method](p, c); if (r !== undefined) return r; }
  if (method === 'initialize') return { protocolVersion: 1, agentCapabilities: { promptCapabilities: { image: true } }, authMethods: [{ id: 'browser' }, { id: 'cached_token' }] };
  if (method === 'session/new') return { sessionId: 's1', configOptions: [{ id: 'model', category: 'model', currentValue: 'a/one', options: [{ group: 'a', options: [{ value: 'a/one' }, { value: 'a/two' }] }] }, { id: 'effort', category: 'thought_level', currentValue: 'high', options: [{ value: 'low' }, { value: 'high' }] }] };
  if (method === 'session/prompt') { const text = answers[n++]; if (typeof text === 'function') return text(c); c.tell('session/update', { sessionId: 's1', update: { sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: 'click "Wrong"' } } }); for (const x of String(text).match(/.{1,7}|\n/gs)) c.tell('session/update', { sessionId: 's1', update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: x } } }); return { stopReason: 'end_turn', usage: { inputTokens: 90, cachedReadTokens: 50, outputTokens: 5 } }; }
  return {}; }); };
const screen = () => { const w = world.screen([B('Next', 100, 100), B('Save', 220, 100), T('Welcome', 300, 50)]); w.onDid = () => w.set([B('Next', 100, 100), B('Save', 220, 100), T(`Step ${w.did.length} of 2`, 300, 50)]); return w; };
const clicks = (w) => w.did.filter((d) => d[0] === 'click').map((d) => d[1]);
const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-lines-')); test.after(() => fs.rmSync(empty, { recursive: true, force: true }));
const JOB = ['click "Next"\nclick "Save"\n', 'done Step 2 of 2 | The screen shows Step 2 of 2.\n'];

test('Codex: the job runs over its own interface for programs, with its tools, servers and web off', async () => {
  fs.writeFileSync(path.join(empty, 'config.toml'), '[mcp_servers.files]\ncommand="x"\n[mcp_servers."my-notes"]\ncommand="y"\n[mcp_servers.files.env]\nA="1"\n');
  const w = screen(); const f = codex(JOB); const d = createCliLines({ kind: 'codex', command: '/x/codex', model: 'gpt-6-luna', env: { PATH: '/bin', CODEX_HOME: empty }, home: empty, tools: () => w.tools, spawnFn: f.spawnFn });
  const out = await d.run({ task: 'Press Next, then Save.' }); d.close();
  assert.equal(out.status, 'done', JSON.stringify(out)); assert.deepEqual(clicks(w), ['Next', 'Save'], 'what another thread says is not carried out');
  assert.deepEqual(f.made[0].args, ['app-server']); const s = f.said('thread/start')[0];
  assert.deepEqual([s.model, s.approvalPolicy, s.sandbox, s.ephemeral, s.config.web_search], ['gpt-6-luna', 'never', 'read-only', true, 'disabled']); assert.match(s.baseInstructions, /click/); assert.notEqual(s.cwd, process.cwd(), 'an empty folder of its own');
  for (const k of ['shell_tool', 'unified_exec', 'code_mode_host', 'multi_agent', 'computer_use', 'plugins', 'hooks', 'memories']) assert.equal(s.config.features[k], false, k);
  assert.deepEqual(s.config.mcp_servers, { files: { enabled: false }, 'my-notes': { enabled: false } }); assert.equal(f.said('turn/start')[0].effort, 'low');
  assert.deepEqual([out.used.in, out.used.cached, out.used.out], [200, 120, 14]);
});

test('Codex: it asks to run something, or reaches for a tool: refused, and the turn is broken off', async () => {
  const w = screen(); const f = codex([(c, id) => { c.want(77, 'item/commandExecution/requestApproval', { threadId: 't1', command: 'rm x' }); c.want(78, 'item/tool/requestUserInput', {}); c.tell('item/started', { threadId: 't1', turnId: id, item: { type: 'mcpToolCall' } }); }, ...JOB], { 'turn/interrupt': (p, c) => { setImmediate(() => c.tell('turn/completed', { threadId: 't1', turn: { id: p.turnId, status: 'interrupted' } })); return {}; } });
  const d = createCliLines({ kind: 'codex', command: '/x/codex', env: { PATH: '/bin' }, home: empty, tools: () => w.tools, spawnFn: f.spawnFn }); const out = await d.run({ task: 'Press Next, then Save.' }); d.close();
  const heard = f.made[0].heard; assert.deepEqual(heard.find((m) => m.id === 77).result, { decision: 'decline' }); assert.ok(heard.find((m) => m.id === 78).error); assert.deepEqual(f.said('turn/interrupt')[0], { threadId: 't1', turnId: 'u1' });
  assert.equal(out.status, 'done', JSON.stringify(out)); assert.deepEqual(clicks(w), ['Next', 'Save']);
});

test('what is wrong is said in the person\'s words', async () => {
  const say = async (message) => { const w = screen(); const f = codex([(c, id) => c.tell('turn/completed', { threadId: 't1', turn: { id, status: 'failed', error: { message } } })]); const d = createCliLines({ kind: 'codex', command: '/x/codex', env: {}, home: empty, tools: () => w.tools, spawnFn: f.spawnFn }); const out = await d.run({ task: 'Press Next.' }); d.close(); assert.equal(w.did.length, 0); return [out.status, out.code, out.message]; };
  assert.deepEqual(await say('Your refresh token was revoked. Please log out and sign in again. 401 Unauthorized'), ['failed', 'live_error', 'Codex is not signed in on this computer. Sign in to it, then try again.']);
  assert.match((await say('You\'ve hit your usage limit. Try again at 5 pm.'))[2], /^Your Codex plan has reached its limit\. .*5 pm/);
  assert.equal(wordsFor('Codex', '{"type":"error","error":{"message":"The model x is not supported."}}'), 'The model x is not supported.');
});

test('the agents of the common protocol: the saved sign-in, the model, no tools, every request refused', async () => {
  const w = screen(); const f = acp([(c) => { c.want('p1', 'session/request_permission', { sessionId: 's1', options: [{ optionId: 'yes', kind: 'allow_once' }, { optionId: 'no', kind: 'reject_once' }] }); c.want('p2', 'fs/read_text_file', { path: '/etc/hosts' }); c.tell('session/update', { sessionId: 's1', update: { sessionUpdate: 'tool_call', title: 'Read file', kind: 'read' } }); return { stopReason: 'cancelled' }; }, ...JOB]);
  const d = createCliLines({ kind: 'opencode', command: '/x/opencode', model: 'a/two', env: { PATH: '/bin' }, home: empty, tools: () => w.tools, spawnFn: f.spawnFn }); const out = await d.run({ task: 'Press Next, then Save.' }); d.close();
  assert.equal(out.status, 'done', JSON.stringify(out)); assert.deepEqual(clicks(w), ['Next', 'Save']); const heard = f.made[0].heard;
  assert.deepEqual(heard.find((m) => m.id === 'p1').result, { outcome: { outcome: 'selected', optionId: 'no' } }); assert.ok(heard.find((m) => m.id === 'p2').error); assert.ok(heard.some((m) => m.method === 'session/cancel'));
  assert.deepEqual(f.said('authenticate'), [{ methodId: 'cached_token' }], 'never the way that opens a page'); assert.deepEqual(f.said('session/set_config_option').map((x) => [x.configId, x.value]), [['model', 'a/two'], ['effort', 'low']]);
  assert.deepEqual(JSON.parse(f.made[0].opt.env.OPENCODE_CONFIG_CONTENT).permission, { '*': 'deny' }); assert.deepEqual(f.said('initialize')[0].clientCapabilities, { fs: { readTextFile: false, writeTextFile: false }, terminal: false });
  const asked = f.said('session/prompt'); assert.match(asked[0].prompt[0].text, /no tools of your own/); assert.ok(!asked[1].prompt.some((p) => /no tools of your own/.test(p.text || '')), 'the rules are said once');
});

test('Grok: its rules and its bare profile are handed over with the session', async () => {
  const w = screen(); const f = acp(JOB); const d = createCliLines({ kind: 'grok', command: '/x/grok', model: 'grok-4.7', env: {}, home: empty, tools: () => w.tools, spawnFn: f.spawnFn }); const out = await d.run({ task: 'Press Next, then Save.' }); d.close();
  assert.equal(out.status, 'done', JSON.stringify(out)); assert.deepEqual(f.made[0].args, ['agent', '--no-leader', '--model', 'grok-4.7', '--reasoning-effort', 'low', 'stdio']);
  const { _meta: m, mcpServers } = f.said('session/new')[0]; assert.deepEqual(mcpServers, []); assert.match(m.systemPromptOverride, /click/); assert.deepEqual([m.agentProfile.tools, m.agentProfile.mcpInheritance], [['todo_write'], 'none']); assert.ok(!m.yoloMode);
});

test('a model without eyes gets words in place of the picture; an unknown agent is refused', async () => {
  const w = screen(); const f = codex(['look\n', 'done Welcome | The screen says Welcome.\n']); const d = createCliLines({ kind: 'codex', command: '/x/codex', sees: false, env: {}, home: empty, tools: () => w.tools, spawnFn: f.spawnFn }); await d.run({ task: 'What is on the screen?' }); d.close();
  assert.ok(!f.said('turn/start').some((t) => t.input.some((p) => p.type === 'image'))); assert.throws(() => createCliLines({ kind: 'antigravity', command: 'agy' }), /no way/);
  assert.deepEqual(serversOf({}, path.join(empty, 'none')), []); assert.ok(!('mcp_servers' in codexConfig([])));
});
