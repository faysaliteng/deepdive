'use strict';
require('./helpers/seal');
/** An email address that the user has not given, and that stands nowhere, is not put into a field: an AI may know the one of the account it runs on. */
const test = require('node:test'); const assert = require('node:assert');
const { covered, strange } = require('../src/addresses'); const { createChatDriver } = require('../src/chat-driver');

test('an address counts when the user said it, wrote it or spoke it, when the memory has it, or when it stands on the screen', () => {
  const s = strange(); const type = (text) => s.why({ action: 'type', text }); s.said(['sign in with asha at haat dot example', ['write to Kim@Example.com']]); s.shown('Inbox\nlena@boat.example\tToday');
  for (const t of ['asha@haat.example', 'kim@example.com', 'To: lena@boat.example, kim@example.com', 'see you at 5', '@kim how are you']) assert.strictEqual(type(t), '', t);
  assert.match(type('sam.private@mail.example'), /ask the user which one/); s.shown('Not done: sam.private@mail.example'); assert.ok(type('sam.private@mail.example'), 'that we refused it does not make it known'); s.said('yes, take sam.private@mail.example'); assert.strictEqual(type('sam.private@mail.example'), '');
  assert.strictEqual(s.why({ action: 'click', name: 'other@mail.example' }), ''); s.said('मेरा ईमेल asha एट ghar डॉट example है'); assert.strictEqual(type('asha@ghar.example'), '');
});

test('a job: the made-up or foreign address is not typed, nothing after it is done, and the AI is told to ask', async () => {
  const sent = []; const bodies = []; const answers = ['click Sign in\nfill Email = sam.private@mail.example\nclick Next\ndone Welcome | You are signed in.', 'done Sign in | Which email address shall I take?'];
  const tools = () => ({ humanChecks: false, call: async (n) => ({ content: [{ type: 'text', text: n === 'swoopdive_finish' ? 'Job ended (done): Which email address shall I take?' : 'Done.' }], screen: 'Screen 1, all of it:\nSign in | Email | Next', rich: true, whole: true }), begin: () => ({ push(s) { sent.push(s); }, end: async () => ({ content: [{ type: 'text', text: 'Done.' }], screen: 'Screen 2:\n+ Email', rich: true }), drop: async () => ({ content: [] }), begun: () => 0 }), shows: () => true });
  const d = createChatDriver({ baseUrl: 'https://ai.example/v1', apiKey: 'k', model: 'm', hands: 'lines', tools, fetchFn: async (u, o) => { bodies.push(o.body); return new Response(JSON.stringify({ choices: [{ message: { content: answers.shift() || 'done Sign in | Which email address shall I take?' }, finish_reason: 'stop' }] }), { headers: { 'content-type': 'application/json' } }); } });
  const r = await d.run({ task: 'sign in to the shop', onEvent: () => {} }); assert.match(r.message, /Which email address/); const all = JSON.stringify(sent); assert.ok(/Sign in/.test(all)); assert.ok(!/sam\.private/.test(all), all); assert.ok(!/"Next"/.test(all)); assert.match(bodies[bodies.length - 1], /has not given you this email address/);
});

test('a card number goes in as the user gave it: digits lost or added on the way are asked for again, not guessed', () => {
  const says = (...l) => { const s = strange(); s.said(l); return (text, more = {}) => s.why({ action: 'type', text, ...more }); }; const card = '4242 4242 4242 4242';
  assert.match(says('मेरा कार्ड 4242 4242 4242 4242 42, 12/30')(card), /whole number once more/); assert.match(says('card 4242 4242 4242 42')('4242424242424242', { given: true }), /whole number once more/);
  assert.match(says('কার্ড ৪২৪২ ৪২৪২ ৪২৪২ ৪২')(card), /whole number once more/, 'digits of another script are digits');
  for (const said of [`my card is ${card}, 12/30, 123`, 'card 4242424242424242 12 30 123', 'card 4242-4242-4242-4242 123', '৪২৪২ ৪২৪২ ৪২৪২ ৪২৪২', 'my card is four two four two, and so on', 'call +49 151 2345 6789 0 and pay with my card', '']) assert.strictEqual(says(said)(card), '', said);
  assert.strictEqual(says('card 4242 4242 4242 42', 'no, 4242 4242 4242 4242')(card), '', 'said right the second time');
  assert.strictEqual(says('card 4242 4242 4242 42')('4242'), ''); assert.strictEqual(covered('fill Card number = 4242 4242 4242 4242'), 'fill Card number = \u20264242');
});
