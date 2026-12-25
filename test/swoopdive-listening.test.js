'use strict';
require('./helpers/seal');
/** A job that listens along: what a prepared line answers to, what the AI is told, and when. The ear is made up. */
const test = require('node:test'); const assert = require('node:assert'); const { createListening, meets, readWords, speaksOfSound } = require('../src/listening');
const rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));
function ear() { const x = { starts: 0, stops: 0, able: () => true, async start(o) { x.starts++; x.o = o; return { ok: true }; }, async stop() { x.stops++; } }; return x; }

test('listening: a prepared line answers to its words, in any of the ways they are written, and not when the sentence turns them round', () => {
  const r = (t) => readWords(t); const hit = (rule, text, whole = true) => meets(r(rule), text, whole).hits;
  assert.strictEqual(hit('pause | halt', 'Halt!'), 1); assert.strictEqual(hit('Priya + pause', 'Pause, Priya.'), 1); assert.strictEqual(hit('Priya + pause', 'Prya, pause please.'), 1); assert.strictEqual(hit('Priya + pause', 'Tom, pause.'), 0); assert.strictEqual(hit('next', 'Next. Next one, next.'), 3);
  for (const t of ["Don't pause, Priya.", 'Priya, never pause there.', 'If I say pause, Priya, wait.', 'He said pause, Priya.', 'Bitte nicht pause, Priya.']) { const m = meets(r('Priya + pause'), t); assert.strictEqual(m.hits, 0, t); assert.ok(m.unsure, t); } assert.strictEqual(hit('pause', "Don't worry. Pause!"), 1); assert.strictEqual(hit('Priya + pause', 'No, pause, Priya!'), 1, 'no with a comma is a call'); assert.strictEqual(hit('left without right', 'left, no, right'), 0);
  assert.strictEqual(hit('volume', 'turn the vol', false), 0); assert.strictEqual(hit('pause', 'Pause', false), 0, 'the last word may still go on'); assert.strictEqual(hit('pause', 'Pause it', false), 1); assert.strictEqual(hit('5 | five', 'number five'), 1); assert.strictEqual(hit('5', '15'), 0); assert.strictEqual(hit('暂停', '请暂停一下'), 1); assert.strictEqual(readWords('  '), null);
});

test('listening: an order that speaks of the sound is known, another is not', () => {
  for (const t of ['Listen to the lesson and write down each word', 'Play the voice message and do what it says', 'Do what the voice says', 'Follow the spoken instructions', 'Hör dem Video zu und schreib mit', 'Écoute le message', 'Escucha el audio']) assert.ok(speaksOfSound(t), t);
  for (const t of ['Open Calculator and work out 5 times 5', 'Write a mail to Tom: I hear that you moved', 'Turn the volume down', 'Open Spotify', 'Do what she says in the call', 'Delete the voice messages of Tom']) assert.ok(!speaksOfSound(t), t);
});

test('listening: a prepared line goes off while they still speak, once for each time it was said, and the AI hears of it afterwards', async () => {
  const e = ear(); const did = []; const news = []; let t = 10000; const l = createListening({ ear: e, now: () => t, act: async (r) => { did.push(r.says); return { ok: true }; }, news: (i) => news.push(i.text), moment: async () => '+ "Save" button 10,20' }); assert.ok((await l.start()).ok); assert.ok(e.o.quick);
  l.rule({ id: 'a', any: [['next']], not: [], left: 5, says: 'key right' }); e.o.onSpeech(true); t += 400; e.o.onPartial({ text: 'Next' }); await rest(); assert.deepStrictEqual(did, []); t += 300; e.o.onPartial({ text: 'Next and' }); await rest(); assert.deepStrictEqual(did, ['key right']); e.o.onPartial({ text: 'Next and next', pause: true }); await rest(); assert.strictEqual(did.length, 2); assert.deepStrictEqual(news, ['Next and next']); e.o.onPiece({ text: 'Next and next', at: t }); await rest(); assert.strictEqual(did.length, 2); assert.strictEqual(news.length, 1, 'the finished piece says nothing new');
  t += 1000; const told = await l.take(); assert.match(told, /1\.7 s ago: “Next and next”/); assert.match(told, /key right \(done/); assert.match(told, /"Save" button/); assert.match(told, /not the user/); assert.strictEqual(await l.take(), ''); await l.stop(); assert.strictEqual(e.stops, 1); assert.ok(!l.on() && !l.rules().length);
});

test('listening: who goes on after a pause is heard once more, whole; who waits for words is woken; a sound without words sets off its line', async () => {
  const e = ear(); let t = 0; const did = []; const l = createListening({ ear: e, now: () => t, act: async (r) => { did.push(r.says); return { ok: true }; } }); await l.start(); let woke = false; l.next(5000).then(() => { woke = true; }); e.o.onSpeech(true); e.o.onPartial({ text: 'Take the red one', pause: true }); await rest(); assert.ok(woke); assert.match(await l.take(), /Take the red one” …/); e.o.onPiece({ text: 'Take the red one, no, the blue one.' }); assert.match(await l.take(), /they went on: “Take the red one, no, the blue one\.”/);
  l.rule({ id: 's', sound: true, says: 'click Record' }); e.o.onSound({ from: 1, fresh: true }); e.o.onSound({ from: 9, fresh: true }); await rest(); assert.deepStrictEqual(did, ['click Record']); e.o.onLost('gone'); assert.ok(!l.on()); assert.strictEqual(l.fault(), 'gone');
});
