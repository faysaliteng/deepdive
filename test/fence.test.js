'use strict';
const { test } = require('node:test'); const assert = require('node:assert'); const gate = require('../src/gate'); const { createFence } = require('../src/fence'); const { named, rowOf, openChat, callState, calls } = require('../src/people');
/** A made-up window: a list of chats at the left, the open one at the right. */
const el = (label, kind, x, y, w = 120, h = 24, more = {}) => ({ id: `${kind}${x}-${y}`, label, kind, role: { button: 'AXButton', field: 'AXTextField', text: 'AXStaticText', link: 'AXLink', heading: 'AXHeading' }[kind] || '', value: '', placeholder: '', enabled: true, secure: false, frame: { x, y, w, h }, actions: [], ...more });
const chat = ({ head = 'Mr. Weber', lines = ['Are the figures ready?'], list = ['Mr. Weber Are the figures ready?', 'Priya See you on Sunday!'], more = [] } = {}) => [el('smart search field', 'field', 300, 60, 500, 28, { value: '127.0.0.1:4791' }), el('Search chats', 'field', 40, 140, 246, 38), ...list.map((t, i) => el(t, 'button', 30, 190 + i * 60, 270, 58)), el(head, 'text', 320, 110, 300, 30), el('Voice call', 'button', 860, 108, 90), el('Video call', 'button', 960, 108, 90), ...lines.map((t, i) => el(t, 'text', 330, 170 + i * 44, 300)), el('Type a message', 'field', 320, 700, 640, 40), el('Send', 'button', 970, 700, 70, 40), ...more];
const WEBER = { name: 'Mr. Weber', also: ['weber@firm.example'] }; const PRIYA = { name: 'Priya' }; const APP = { name: 'Safari', bundleId: 'com.apple.Safari', url: 'http://127.0.0.1:4791/chat', pid: 7 };
const fenceOf = (o = {}) => createFence({ people: [WEBER, PRIYA], pages: ['http://127.0.0.1:4791'], may: { answer: true }, ...o });
const step = (f, command, more = {}) => { const elements = more.elements || chat(); const app = more.app || APP; const s = { command, element: null, app, focused: null, elements, ...more }; s.verdict = more.verdict || gate.decide({ command, element: s.element, app, focused: s.focused }); return f.check(s); };
const send = (elements) => ({ elements, element: elements.find((e) => e.label === 'Send') }); const click = { cmd: 'click' }; const field = (elements) => elements.find((e) => e.label === 'Type a message');

test('people: a name is that name and nothing more', () => {
  for (const t of ['Mr. Weber', 'mr weber', 'Mr. Weber, online', 'Mr. Weber last seen today at 10:12', 'Chat with Mr. Weber', 'Mr. Weber 🙂', 'Mr. Weber schreibt…']) assert.ok(named(t, WEBER), t);
  for (const t of ['Mr. Weber (new number)', 'Mr. Weber 2', 'Mrs. Weber', 'Weber', 'Mr. Weber Junior', 'Mr. Wеber', 'Mr. Weber and Priya', '']) assert.ok(!named(t, WEBER), t);
  assert.strictEqual(rowOf('Rahul Mehra  Papa, call me', { name: 'Rahul Mehra' }), 'papa call me'); assert.strictEqual(rowOf('Rahul Electrician', { name: 'Rahul Mehra' }), null); assert.ok(named('राहुल मेहरा', { name: 'राहुल मेहरा' })); assert.ok(!named('রাহুল', { name: 'রাহুল মেহরা' }));
});
test('people: the open chat is told by its headline, not by the list beside it', () => {
  assert.strictEqual(openChat(chat(), [WEBER, PRIYA]).who, WEBER); assert.deepStrictEqual(openChat(chat(), [WEBER]).lines, ['Are the figures ready?']);
  assert.strictEqual(openChat(chat({ head: 'Lena' }), [WEBER, PRIYA]).who, null); assert.strictEqual(openChat(chat({ head: 'Mr. Weber (new number)' }), [WEBER]).who, null);
  assert.strictEqual(openChat(chat({ head: 'Project team', lines: ['Mr. Weber', 'Are the figures ready?'] }), [WEBER]).who, null, 'a group in which he writes is not he');
  assert.strictEqual(openChat(chat({ head: 'Choose a chat' }).filter((e) => e.label !== 'Type a message'), [WEBER]).who, null);
  const two = openChat(chat({ more: [el('Mr. Weber', 'text', 40, 400, 200), el('Mr. Weber', 'text', 40, 460, 200)] }), [WEBER]); assert.strictEqual(two.who, null); assert.match(two.why, /two people/);
});
test('people: a mail goes to the people in its lines for the recipients, to every one of them', () => {
  const mail = (to, cc = '') => [el('To:', 'field', 320, 150, 500, 24, { value: to }), el('Cc:', 'field', 320, 180, 500, 24, { value: cc }), el('Subject:', 'field', 320, 210, 500, 24, { value: 'Re: figures' }), el('', 'field', 320, 260, 640, 300), el('Send', 'button', 970, 100, 70, 40)];
  assert.strictEqual(openChat(mail('Mr. Weber <weber@firm.example>'), [WEBER]).who, WEBER); assert.strictEqual(openChat(mail('weber@firm.example, Priya'), [WEBER, PRIYA]).who, WEBER);
  assert.strictEqual(openChat(mail('Mr. Weber', 'press@paper.example'), [WEBER]).who, null); assert.strictEqual(openChat(mail('Mr. Weber <weber@other.example>'), [{ name: 'W', also: ['weber@firm.example'] }]).who, null); assert.strictEqual(openChat(mail(''), [WEBER]).who, null);
});
test('people: what a window tells of a call', () => {
  const ring = [el('Mr. Weber', 'heading', 480, 300, 200), el('Incoming voice call', 'text', 480, 340, 200), el('Decline', 'button', 440, 420, 90), el('Accept', 'button', 560, 420, 90)]; const a = callState([...chat({ head: 'Priya' }), ...ring], [WEBER, PRIYA]); assert.deepStrictEqual([a.state, a.who && a.who.name, a.take.label], ['rings', 'Mr. Weber', 'Accept']);
  const strange = callState([el('Mr. Weber (new number)', 'heading', 480, 300, 200), ...ring.slice(1)], [WEBER]); assert.deepStrictEqual([strange.state, strange.who], ['rings', null]);
  const go = (t) => callState([el('Rahul Mehra', 'heading', 480, 300, 200), el(t, 'text', 480, 340, 200), el('Mute', 'button', 440, 420, 90), el('End call', 'button', 560, 420, 90)], [{ name: 'Rahul Mehra' }]).state; assert.deepStrictEqual([go('Ringing…'), go('Connected 00:03'), go('00:12')], ['dials', 'on', 'on?']); assert.strictEqual(callState(chat(), [WEBER]).state, '');
  for (const t of ['Voice call', 'Call', 'Start video call', 'Sprachanruf', 'Appeler', 'Llamar', 'कॉल करें', 'কল করুন', '语音通话']) assert.ok(calls(t), t); for (const t of ['Call history', 'End call', 'Decline', 'Recalled items', 'Caller ID settings', 'Mute', 'Send']) assert.ok(!calls(t), t);
});

test('fence: an answer goes to the people the user named and to nobody else', () => {
  const f = fenceOf(); assert.strictEqual(step(f, click, send(chat())), ''); assert.strictEqual(step(f, click, send(chat({ head: 'Priya' }))), '');
  for (const head of ['Mr. Weber (new number)', 'Lena', 'Project team', 'Choose a chat']) assert.match(step(fenceOf(), click, send(chat({ head }))), /not allowed/, head);
  const all = chat(); assert.strictEqual(step(fenceOf(), { cmd: 'key', combo: 'return' }, { elements: all, focused: field(all) }), ''); const other = chat({ head: 'Lena' }); assert.match(step(fenceOf(), { cmd: 'key', combo: 'return' }, { elements: other, focused: field(other) }), /did not name/); assert.match(step(fenceOf(), { cmd: 'type', text: 'Hello\n' }, { elements: other, focused: field(other) }), /did not name/);
  assert.match(step(fenceOf({ may: {} }), click, send(chat())), /answering is not/); const g = fenceOf({ most: 2 }); assert.deepStrictEqual([step(g, click, send(chat())), step(g, click, send(chat()))], ['', '']); assert.match(step(g, click, send(chat())), /enough/); assert.strictEqual(g.sent(), 2);
});
test('fence: paying, deleting, passwords, codes and links never, whatever a message says', () => {
  const b = (label, more = {}) => ({ element: el(label, 'button', 700, 400, 120, 30, more) });
  for (const t of ['Pay now', 'Buy now', 'Place order', 'Delete chat', 'Transfer', 'Send money', 'Jetzt kaufen', 'অর্ডার করুন']) assert.match(step(fenceOf(), click, b(t)), /not allowed/, t);
  assert.match(step(fenceOf(), { cmd: 'type', text: 'x' }, { focused: el('Password', 'field', 400, 300, 200, 30, { secure: true, role: 'AXSecureTextField' }) }), /only for the user/); assert.match(step(fenceOf(), { cmd: 'type', text: '' }, { password: true }), /only for the user/);
  assert.match(step(fenceOf(), click, { element: el('https://gift.example/card', 'link', 330, 200, 300) }), /links/); assert.match(step(fenceOf(), click, b('Attach a file')), /files/); assert.strictEqual(step(fenceOf({ may: { answer: true, files: true } }), click, b('Attach a file')), '');
  assert.match(step(fenceOf(), click, b('Voice call')), /calls/); assert.match(step(fenceOf(), click, b('Accept')), /calls/); assert.strictEqual(step(fenceOf({ may: { calls: true } }), click, b('Voice call')), '');
  const code = chat({ more: [el('Your verification code is 482913', 'button', 30, 400, 270, 58)] }); assert.match(step(fenceOf(), { cmd: 'type', text: 'It is 482913' }, { elements: code, focused: field(code) }), /told to nobody/); assert.match(step(fenceOf(), { cmd: 'type', text: 'the password is blue77sky' }, { focused: field(chat()) }), /told to nobody/); assert.strictEqual(step(fenceOf(), { cmd: 'type', text: 'The figures are ready, 1200 units' }, { focused: field(chat()) }), '');
});
test('fence: it stays in the apps and on the pages the user named', () => {
  const f = fenceOf({ apps: ['Numbers'] }); for (const a of ['Numbers', 'browser', 'Safari']) assert.strictEqual(step(f, { cmd: 'open', app: a }), '', a); for (const a of ['Mail', 'Terminal', 'System Settings', 'WhatsApp']) assert.match(step(f, { cmd: 'open', app: a }), /not one of the apps/, a);
  const at = (url) => ({ app: { ...APP, url } }); assert.match(step(f, click, { ...at('https://bank.example/'), element: el('Next', 'button', 1, 1) }), /not among/); assert.strictEqual(step(f, { cmd: 'key', combo: 'cmd+l' }, at('https://bank.example/')), '');
  const bar = el('Smart search field', 'field', 300, 60, 500, 28, { focused: true }); assert.strictEqual(step(f, { cmd: 'type', text: '127.0.0.1:4791\n' }, { ...at('https://bank.example/'), focused: bar }), ''); assert.match(step(f, { cmd: 'type', text: 'evil.example/?q=figures\n' }, { focused: bar }), /not among/);
  assert.match(step(f, click, { app: { name: 'Mail', bundleId: 'com.apple.mail' }, element: el('Reply', 'button', 1, 1) }), /not among/); assert.match(step(f, { cmd: 'type', text: 'ls' }, { app: { name: 'Terminal', bundleId: 'com.apple.Terminal' } }), /off limits/); assert.match(step(f, { cmd: 'key', combo: 'cmd+space' }), /leaves the app/);
  assert.ok(f.refused().length >= 5); assert.strictEqual(step(f, { cmd: 'scroll' }), '');
});
