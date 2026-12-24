'use strict';
/** Faults in the reading and carrying out of the AI's lines that were found by reading the drivers whole, each kept here as the case that showed it. */
const test = require('node:test'); const assert = require('node:assert'); const W = require('./helpers/world'); const { B, T, sleep } = W; const k = W();
const { readLine, createLineReader } = require('../src/hand-lines'); const clicked = (w) => w.did.filter((d) => d[0] === 'click').map((d) => d[1]); const typed = (w) => w.did.filter((d) => d[0] === 'type').map((d) => d[2].text).join('');
const SSE = { headers: { 'content-type': 'text/event-stream' } }; const enc = new TextEncoder(); const data = (j) => `data: ${JSON.stringify(j)}\n\n`; const stream = (parts) => new Response(new ReadableStream({ async start(c) { for (const p of parts) { c.enqueue(enc.encode(p)); await sleep(5); } c.close(); } }), SSE);
/** What a service of either format sends: pieces of text, then how the answer ended ('' = the line was closed without a word about it). */
const sent = { openai: (texts, stop) => [...texts.map((t) => data({ choices: [{ index: 0, delta: { content: t }, finish_reason: null }] })), ...(stop ? [data({ choices: [{ index: 0, delta: {}, finish_reason: stop }] }), 'data: [DONE]\n\n'] : [])],
  anthropic: (texts, stop) => [data({ type: 'message_start', message: {} }), data({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }), ...texts.map((t) => data({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } })), ...(stop ? [data({ type: 'content_block_stop', index: 0 }), data({ type: 'message_delta', delta: { stop_reason: stop } }), data({ type: 'message_stop' })] : [])] };
/** A job through a service whose answers are the given streams, the last one again and again. */
const drive = async (w, format, answers, task = 'write to Kim', o = {}) => { const asked = []; const events = []; const d = k.createChatDriver({ baseUrl: 'https://ai.example.org/v1', apiKey: 'svc_0123456789', model: 'm', format, tools: () => w.tools, hands: 'lines', retryMs: 1, fetchFn: async (u, q) => { asked.push(JSON.stringify(JSON.parse(q.body).messages)); const a = answers[Math.min(asked.length, answers.length) - 1]; return typeof a === 'function' ? a() : stream(a); }, ...o }); const r = await d.run({ task, onEvent: (e) => events.push(e) }); await w.tools.close(); return { r, asked, events }; };

for (const [format, long, end] of [['openai', 'length', 'stop'], ['anthropic', 'max_tokens', 'end_turn']]) test(`found: an answer that broke off in the middle of a line (${format}): the half line is not carried out, and the AI hears of it`, async () => {
  for (const stop of [long, '']) {
    const page = [B('Name', 100, 100), B('Send', 100, 200), T('A letter to a friend', 300, 50)]; const w = k.screen(page); w.onDid = (kind) => { if (kind === 'type') w.set([...page, T(`It says ${typed(w)}`, 300, 90)]); else w.touch(); };
    const { r, asked } = await drive(w, format, [sent[format](['click Name\n', 'type Dear Kim, how a'], stop), sent[format](['type Dear Kim, how are you?\n'], end), sent[format](['done It says Dear Kim, how are you? | It is written.'], end)]);
    assert.strictEqual(typed(w), 'Dear Kim, how are you?', stop || 'closed'); assert.strictEqual(r.status, 'done', r.message); assert.match(asked[1], /broke off/); assert.match(asked[1], /type Dear Kim, how a/);
  }
});
test('found: a last sentence that became too long is still the last sentence', async () => {
  const w = k.screen([B('Send', 100, 200), T('Order 77 confirmed', 300, 50)]); const { r, asked } = await drive(w, 'openai', [sent.openai(['done Order 77 confirmed | It is ordered, and it will be th'], 'length')]); assert.deepStrictEqual([r.status, r.message, asked.length], ['done', 'It is ordered, and it will be th', 1]);
});

/** Tools that only answer: what the steps bring is given, one after the other; `news` likewise. */
const desk = (ends, { news = [], start = 'Started.' } = {}) => { const d = { calls: [], begun: 0 }; const say = (t) => ({ content: [{ type: 'text', text: t }] }); const view = (n) => ({ screen: `Screen ${n}, all of it:\n"Pay" button 5,5`, whole: true, rich: true }); let n = 1;
  return Object.assign(d, { anew() {}, close: async () => {}, news: ({ ms } = {}) => (ms ? { done: Promise.resolve(news.shift() || null), quiet: async () => null } : { done: new Promise(() => {}), quiet: async () => null }), call: async (name, a) => { d.calls.push([name, a]); return name === 'swoopdive_start' ? { ...say(start), ...view(1) } : say('Stopped after 0 actions.'); }, begin: () => { d.begun++; const r = ends.shift(); const out = typeof r === 'string' ? { ...say(r), isError: !/^(?:Done|Job ended \(done\))/.test(r), ...(/^Job ended|^No job/.test(r) ? {} : view(++n)) } : r; return { push() {}, begun: () => 9, end: async () => out, drop: async () => out }; } }); };

test('found: a job that ended because the hands had to stop is not told as done, whatever sentence the AI had ready', async () => {
  for (const [status, why] of [['handover', 'A password prompt seems to have the keyboard. SwoopDive stops here: the keyboard is yours.'], ['denied', 'No grant for Shop.'], ['max_turns', 'Stopped after 900 s.']]) {
    const { r, asked } = await drive({ tools: desk([`Job ended (${status}): ${why} [2 actions, 1.0 s]`]) }, 'openai', [sent.openai(['click Pay\ndone Thank you | It is paid.\n'], 'stop')], 'pay it'); assert.deepStrictEqual([r.status, r.message, asked.length], ['failed', why, 1], status);
  }
});
