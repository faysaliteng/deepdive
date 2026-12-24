'use strict';
require('./helpers/seal');
/** "Ask before sending" and "Auto": what is held, what the user's words let go, and what the AI is told. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { goesOut, lets, asks, TOLD, HELD } = require('../src/sending'); const gate = require('../src/gate');
const { createStore, DEFAULTS } = require('../app/lib/store'); const { createService } = require('../app/lib/service');
const temp = () => fs.mkdtempSync(path.join(os.homedir(), 'sending-')); const rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const step = (command, element, app = { name: 'Safari' }, focused = null) => goesOut({ command, element, app, focused, verdict: gate.decide({ command, element, app, focused }) });
const button = (label, kind = 'button') => ({ id: 1, label, kind, role: '', enabled: true });

test('sending: buttons that let something go out are known in many languages; those that only open something are not', () => {
  for (const t of ['Send', 'Send \u202a(⌘Enter)\u202c', 'Submit', 'Submit application', 'Post', 'Publish now', 'Tweet', 'Senden', 'Absenden', 'Veröffentlichen', 'Envoyer', 'Enviar', 'Publicar', 'Invia', 'Wyślij', 'Отправить', 'Gönder', '发送', '提交', '送信', '보내기', 'إرسال', 'পাঠান', 'भेजें']) assert.ok(step({ cmd: 'click' }, button(t)), t);
  for (const t of ['Reply', 'Reply all', 'Forward', 'Share', 'Antworten', 'Répondre', '回复', 'New post', 'Create post', 'Save', 'Search', 'Sent', 'Sign in', 'Next', 'How to send a parcel abroad without paying too much', '']) assert.ok(!step({ cmd: 'click' }, button(t)), t);
  assert.ok(!step({ cmd: 'click' }, { ...button('Send a message'), kind: 'text field' }), 'a field to write in'); assert.ok(!step({ cmd: 'scroll' }, button('Send')));
});

test('sending: the keyboard sends as well: ⌘↩, Return in a chat, Return on the button; not in a mail, a search or a list', () => {
  const field = (label, kind = 'text area') => ({ label, kind, role: '' }); const enter = { cmd: 'key', combo: 'return' };
  assert.ok(step({ cmd: 'key', combo: 'cmd+return' }, null, { name: 'Mail' }, field('Message body'))); assert.ok(step(enter, null, { name: 'Slack' }, field('Message to Kim'))); assert.ok(step(enter, null, { name: 'Safari' }, field('Write a comment'))); assert.ok(step(enter, null, { name: 'Safari' }, button('Send'))); assert.ok(step({ cmd: 'key', combo: 'space' }, null, { name: 'Safari' }, button('Submit')));
  assert.ok(step({ cmd: 'type', text: 'hello\n' }, null, { name: 'WhatsApp' }, field('Message')));
  assert.ok(!step(enter, null, { name: 'Mail' }, field('Message body'))); assert.ok(!step({ cmd: 'type', text: 'Dear Kim,\nthank you' }, null, { name: 'Mail' }, field('Message body'))); assert.ok(!step(enter, null, { name: 'WhatsApp' }, field('Search or start a new chat', 'search field'))); assert.ok(!step(enter, null, { name: 'Safari' }, field('Add an item', 'text field'))); assert.ok(!step(enter, null, { name: 'Notes' }, field('')));
});

test('sending: the yes is read from the words of the user, in their language', () => {
  for (const t of ['yes', 'Yes, send it', 'ok', 'ok send it', 'go ahead', 'looks good, send it now', 'ja', 'ja, abschicken', 'oui', 'sí, envíalo', 'sim', 'da', 'да', 'отправить', 'evet', 'हाँ भेजो', 'হ্যাঁ', 'হ্যাঁ পাঠাও', 'نعم', 'はい', '好的', '네', 'jo', 'change Friday to Saturday and then send it']) assert.ok(lets(t, { waits: true }), t);
  for (const t of ['no', 'not yet', 'do not send it', "don't send it yet", 'nein', 'non', 'нет', 'না', 'नहीं', '不要发送', 'make it a bit warmer and ask what we should bring', 'write Omar that Monday is fine', 'ok but change the Friday in there to Saturday first', '']) assert.ok(!lets(t, { waits: true }), t);
  for (const t of ['send it', 'Send the mail now', 'ok, submit the form', 'publish it please']) assert.ok(lets(t), `${t}: the order alone`);
  for (const t of ['yes', 'ok', 'write Omar that Monday is fine and send it', 'send Omar a mail that Monday is fine', 'answer all my mails']) assert.ok(!lets(t), `${t}: nothing waits`);
  assert.ok(asks('It is ready. Shall I send it?') && asks('Soll ich sie senden?”') && asks('要发送吗？') && !asks('It is sent.'));
});

/** The app without windows and with a made-up Claude Code; `press()` is the engine asking whether a Send button may be pressed. */
function desk({ settings = {} } = {}) {
  const dir = temp(); const x = { events: [], runs: [], steers: [] }; x.store = createStore({ dir, cipher: { encrypt: (s) => s, decrypt: (s) => s } }); x.store.set(settings); let end = null; let on = null; let agent = null; let watch = null;
  const core = { sending: require('../src/sending'), secrets: require('../src/secrets'), memory: require('../src/memory'), gate: { isBrowser: () => false }, createAgent: (o) => { agent = o; return { native: {}, close: async () => {}, hold: async () => true }; },
    createClaudeDriver: (o1) => ({ installed: () => true, here: () => true, warm() {}, close() {}, busy: () => !!end, steer: (t) => { x.steers.push(t); return { ok: true }; }, stop: () => true, run: (o) => { o1.tools(); x.runs.push(o); on = o.onEvent; on({ kind: 'started', task: o.task }); return new Promise((r) => { end = r; }); } }) };
  x.press = () => { if (agent.asksFirst()) { watch({ kind: 'asks_first' }); return false; } return true; };
  x.finish = (message) => { const f = end; end = null; const r = { actions: 2, ms: 900, status: 'done', message }; on({ kind: 'ended', ...r }); f(r); };
  const tools = { createBadge: () => ({ hide() {} }), createSign: () => ({ hud: {} }), askWithDialog: async () => false, createSwoopDiveTools: (o) => { o.createAgent({}); watch = o.onEvent; return { hold: async () => true, call: async () => ({ content: [] }), close: async () => {} }; } };
  x.service = createService({ core, tools, store: x.store, cipher: null, dir, platform: 'darwin', installed: async () => true, emit: (e) => x.events.push(e), access: { list: () => [], open() {} }, entry: { command: 'c', args: [], env: {} }, claudeFile: path.join(dir, 'c.json') });
  x.job = async (t) => { const n = x.runs.length; const r = await x.service.say(t); assert.ok(r.ok, r.error); while (x.runs.length === n) await rest(2); return x.runs[n]; };
  x.idle = async () => { for (let i = 0; i < 400 && x.service.busy(); i++) await rest(3); assert.ok(!x.service.busy()); }; x.last = () => x.events.filter((e) => e.kind === 'ended').pop(); return x;
}

test('sending: "Ask before sending" holds the button until the user says yes, also when the job says "and send it"', async () => {
  assert.strictEqual(DEFAULTS.sends, 'ask'); const x = desk();
  const a = await x.job('write Lena that we come on Friday and send it'); assert.ok(a.context.startsWith(TOLD.ask)); assert.strictEqual(x.press(), false); x.finish('The mail to Lena is ready. Shall I send it?'); await x.idle(); assert.strictEqual(x.last().waits, true, 'the bar shows its button');
  await x.job('make it a bit warmer and ask what we should bring'); assert.strictEqual(x.press(), false, 'a change is no yes'); x.finish('Done. Shall I send it now?'); await x.idle();
  await x.job('yes'); assert.strictEqual(x.press(), true); x.finish('The mail is sent.'); await x.idle(); assert.ok(!x.last().waits);
  await x.job('write Omar that Monday is fine'); assert.strictEqual(x.press(), false, 'the yes was for the one before'); x.finish('Shall I send it?'); await x.idle();
  await x.job('no, leave it'); assert.strictEqual(x.press(), false); x.finish('It stays unsent.'); await x.idle();
});

test('sending: a word while it works lets it go, and the switch works in the middle of a job', async () => {
  const x = desk(); await x.job('write Lena that we come on Friday'); assert.strictEqual(x.press(), false); await x.service.say('yes, send it'); assert.strictEqual(x.press(), true); x.finish('Sent.'); await x.idle();
  await x.job('write Omar that Monday is fine'); assert.strictEqual(x.press(), false); await x.service.call('set', { sends: 'auto' }); assert.strictEqual(x.press(), true); assert.strictEqual(x.steers.pop(), TOLD.auto); assert.deepStrictEqual(x.events.filter((e) => e.kind === 'sends').map((e) => e.sends), ['auto']); x.finish('Sent.'); await x.idle();
  const b = await x.job('write Kim that I am late'); assert.ok(b.context.startsWith(TOLD.auto)); assert.strictEqual(x.press(), true); await x.service.call('set', { sends: 'ask' }); assert.strictEqual(x.press(), false); x.finish('Shall I send it?'); await x.idle();
});

test('sending: where every risky step is asked for anyway nothing is asked twice, and the engine says why it did not press', async () => {
  const x = desk({ settings: { approvals: 'ask' } }); const a = await x.job('write Lena that we come on Friday'); assert.ok(!a.context.includes(TOLD.ask)); assert.strictEqual(x.press(), true); x.finish('Sent.'); await x.idle();
  assert.match(HELD, /not pressed/); const { instructions } = require('../src/live-loop'); if (instructions) assert.match(instructions({}), /leave it open and unsent/);
});
