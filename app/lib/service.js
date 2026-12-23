'use strict';
/**
 * What the app's window can ask for, without any window in it (so it can be tested). One job at a time, either by the
 * live model or, for simple commands, step by step without one. The window never gets a key back.
 */
const quick = require('./quick');
const keys = require('./keys');
const claude = require('./claude');

const QUIET = new Set(['frame', 'model_text', 'warm_closed', 'turn']);

/**
 * @param {object} o
 * @param {object} o.core      the deepdive package
 * @param {object} o.tools     { createDeepdiveTools, createSign, createBadge, askWithDialog }
 * @param {object} o.store     createStore()
 * @param {object} o.cipher    for the journal
 * @param {string} o.dir       the app's data folder
 * @param {function} o.emit    (event) → the windows
 * @param {function} o.away / o.back   put the app's own windows out of the way for a job, and bring them back
 * @param {object} o.access    { list(), open(id) } what the system lets the app do
 * @param {object} o.entry     how Claude starts Deepdive: { command, args, env }
 */
function createService(o) {
  const { core, tools, store, emit = () => {}, away = async () => {}, back = () => {}, access, entry, platform = process.platform } = o;
  let agent = null; let made = ''; let busy = null; let quickTools = null;
  const badge = o.badge || tools.createBadge();
  const send = (e) => { if (!QUIET.has(e.kind)) emit({ at: Date.now(), ...e }); };

  function realtime() {
    const s = store.settings(); const key = store.key(s.backend);
    return key ? core.createRealtime({ backend: s.backend, apiKey: key, model: s.models[s.backend] }) : null;
  }
  /** The engine is built once; it is built anew when the way it asks has changed. */
  function theAgent() {
    const { approvals } = store.settings();
    if (agent && made !== approvals) { agent.close(); agent = null; }
    if (!agent) {
      made = approvals;
      agent = core.createAgent({
        realtime, approvals, confirm: tools.askWithDialog, journalDir: require('path').join(o.dir, 'journal'), grantsFile: require('path').join(o.dir, 'grants.json'), cipher: o.cipher || null,
        ...tools.createSign(badge, send), ownPid: process.pid, ...(o.agentOptions || {}),
      });
    }
    return agent;
  }
  const byHand = () => quickTools || (quickTools = tools.createDeepdiveTools({ createAgent: (x) => core.createAgent({ ...x, ownPid: process.pid, ...(o.agentOptions || {}) }), confirm: tools.askWithDialog, badge }));
  const words = (r) => (((r || {}).content || []).find((c) => c.type === 'text') || { text: '' }).text;

  /** Simple commands: the same tools Claude uses, one step after the other. */
  async function runQuick(task, steps) {
    const t = byHand(); const t0 = Date.now(); let n = 0; const mine = busy;
    send({ kind: 'started', task, quick: true });
    const end = (status, message) => { const e = { kind: 'ended', status, message, actions: n, ms: Date.now() - t0 }; send(e); return e; };
    let r = await t.call('deepdive_start', { task }); const ended = () => /^Job ended|^No job is running/.test(words(r));
    if (r.isError) { const w = words(r); return end(mine.stopped ? 'stopped' : 'failed', mine.stopped ? 'You stopped it.' : w.replace(/^Job ended \(\w+\): /, '')); }
    for (const s of steps) {
      if (mine.stopped) break;
      const size = /, (\d+)×(\d+) pixels/.exec(words(r)) || [0, 1000, 700];
      r = await t.call('deepdive_step', s.action === 'scroll' ? { ...s, x: Math.round(size[1] / 2), y: Math.round(size[2] / 2) } : s);
      if (r.isError || ended()) break;
      n++; send({ kind: 'action', command: s.action === 'open' ? `open ${s.app}` : s.action === 'type' ? `type ${s.text.length} characters` : s.action === 'key' ? `press ${s.combo}` : s.action === 'scroll' ? `scroll ${s.dy < 0 ? 'up' : 'down'}` : `wait ${s.ms} ms`, ms: null, ok: true });
    }
    if (mine.stopped) { await t.call('deepdive_stop'); return end('stopped', 'You stopped it.'); }
    if (r.isError || ended()) { const why = words(r).replace(/^Not done: /, '').replace(/ Picture \d+, .*$/, '').replace(/^Job ended \(\w+\): /, ''); await t.call('deepdive_stop'); return end('failed', why); }
    await t.call('deepdive_finish', { result: 'Done.' });
    return end('done', n === 1 ? 'Done.' : `${n} steps done.`);
  }

  async function run({ task, app = '' } = {}) {
    const text = String(task || '').trim();
    if (!text) return { ok: false, error: 'Say what Deepdive should do.' };
    if (busy) return { ok: false, error: 'Deepdive is already working. Stop that job first.' };
    const steps = app ? null : quick.parse(text, platform);
    if (!steps && !realtime()) return { ok: false, needsKey: true, error: 'This job needs an AI. Add an OpenAI or Google key first, or use Deepdive from Claude. Without a key it can do simple commands such as "open Calculator, type 12*34".' };
    const missing = access.list().filter((a) => a.needed && !a.on);
    if (missing.length) return { ok: false, needsAccess: true, error: `${missing.map((a) => a.name).join(' and ')} must be turned on first.` };
    const s = store.settings(); busy = { task: text, at: Date.now(), quick: !!steps, stopped: false };
    const work = async () => {
      let out;
      try {
        await away();
        out = steps ? await runQuick(text, steps) : await theAgent().run({ task: text, app: String(app).trim(), mode: s.mode, speed: s.speed });
      } catch (e) { out = { status: 'failed', message: String((e && e.message) || e).slice(0, 300) }; send({ kind: 'ended', ...out }); }
      const past = { at: busy.at, task: text, app: String(app).trim(), status: out.status, message: String(out.message || '').slice(0, 600), actions: out.actions || 0, ms: out.ms || Date.now() - busy.at, by: steps ? 'none' : s.backend };
      busy = null; store.past(past); back(past); send({ kind: 'idle' });
      return past;
    };
    const done = work();
    return { ok: true, quick: !!steps, done };
  }

  async function stop() {
    if (!busy) return { ok: false };
    busy.stopped = true;
    if (busy.quick) await byHand().call('deepdive_stop'); else if (agent) agent.stop('user');
    return { ok: true };
  }

  /** Is this computer ready? Each line is tried, not guessed. */
  async function check() {
    if (busy) return [{ name: 'Check', ok: false, note: 'Deepdive is working. Check again when it is done.' }];
    const out = []; const a = theAgent();
    const tried = async (name, f) => { const t0 = Date.now(); try { const note = await f(); out.push({ name, ok: true, ms: Date.now() - t0, note: note || '' }); } catch (e) { out.push({ name, ok: false, ms: Date.now() - t0, note: String((e && e.message) || e).slice(0, 240) }); } };
    await tried('The helper answers', async () => { const r = await a.native.ping(); if (!r) throw new Error('No answer.'); return r.version ? `version ${r.version}` : ''; });
    for (const x of access.list()) out.push({ name: x.name, ok: x.on || !x.needed, note: x.on ? '' : x.why });
    await tried('It can read the controls of the app in front', async () => { const v = await a.see(); return `${(v.snapshot.elements || []).length} controls in ${(v.snapshot.app || {}).name || 'the app'}`; });
    const s = store.settings();
    if (store.key(s.backend)) await tried(`${keys.NAMES[s.backend]} answers`, async () => { const r = await keys.testKey({ backend: s.backend, key: store.key(s.backend), model: s.models[s.backend], createRealtime: core.createRealtime }); if (!r.ok) throw new Error(r.error); return r.model; });
    else out.push({ name: 'AI', ok: false, soft: true, note: 'No key saved. Simple commands and Claude work without one.' });
    return out;
  }

  const ops = {
    state: () => ({ settings: store.settings(), keys: store.keyInfo(), sealed: store.sealed, defaults: { openai: 'gpt-realtime-2.1', gemini: 'gemini-4-live' }, access: access.list(), claude: { ...claude.status(entry, o.claudeFile), line: claude.commandLine(entry, platform) }, jobs: store.jobs(), busy: busy && { task: busy.task, at: busy.at }, platform, version: o.version || '' }),
    run: async (p) => { const r = await run(p); return { ok: r.ok, error: r.error, needsKey: r.needsKey, needsAccess: r.needsAccess, quick: r.quick }; },
    stop,
    steer: ({ text } = {}) => (busy && !busy.quick && agent && String(text || '').trim() ? agent.steer(String(text).trim()) : { ok: false }),
    resume: () => ({ ok: !!(busy && agent && agent.resume()) }),
    whose: ({ key } = {}) => keys.whose(key),
    /** Try the key; only one that works takes the place of the old one. */
    saveKey: async ({ key, backend } = {}) => {
      const w = keys.whose(key);
      if (w.other) return { ok: false, error: `This is an ${w.other} key. Deepdive works live, with an OpenAI or a Google key. With Claude, use the Claude page: it needs no key.` };
      const b = w.backend || backend; const s = store.settings();
      const r = await keys.testKey({ backend: b, key, model: s.models[b] || '', createRealtime: core.createRealtime });
      if (!r.ok) return r;
      store.setKey(b, key); store.set({ backend: b });
      return { ok: true, backend: b, model: r.model, sealed: store.sealed };
    },
    testKey: ({ backend } = {}) => keys.testKey({ backend, key: store.key(backend), model: store.settings().models[backend] || '', createRealtime: core.createRealtime }),
    removeKey: ({ backend } = {}) => { store.removeKey(backend); const i = store.keyInfo(); const other = backend === 'openai' ? 'gemini' : 'openai'; if (i[other].saved) store.set({ backend: other }); return { ok: true }; },
    set: async (patch) => { const before = store.settings(); const s = store.set(patch || {}); if (o.onSettings) { const r = await o.onSettings(s, before); if (r && r.error) { store.set(before); return { ok: false, error: r.error }; } } return { ok: true }; },
    access: ({ id } = {}) => { access.open(id); return { ok: true }; },
    check,
    connect: () => { try { claude.connect(entry, o.claudeFile); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } },
    disconnect: () => { try { claude.disconnect(o.claudeFile); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } },
    save: (job) => { if (!String((job || {}).task || '').trim()) return { ok: false, error: 'There is no job to save.' }; return { ok: true, job: store.save(job) }; },
    unsave: ({ id } = {}) => { store.unsave(id); return { ok: true }; },
    forget: () => { store.forget(); return { ok: true }; },
  };
  return {
    run,
    async call(op, payload) {
      if (!Object.prototype.hasOwnProperty.call(ops, op)) return { ok: false, error: 'unknown request' };
      try { return await ops[op](payload || {}); } catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 300) }; }
    },
    busy: () => !!busy, stop,
    async close() { if (busy) await stop(); if (agent) await agent.close(); if (quickTools) await quickTools.close(); badge.hide(); },
  };
}
module.exports = { createService };
