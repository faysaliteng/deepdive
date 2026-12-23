'use strict';
/**
 * Voice, seen from the app: starts and ends the speech engine, opens and closes the microphone (in the main window),
 * and gives what was said to the job service: a stop word stops, words during a job steer it, everything else is a job.
 * Sound passes through here from the window to the engine; it is never kept, written down or sent anywhere.
 */
const { isStop, isBye, nearlyStop, langOf } = require('./words');
const NEXT = 45000; // after a job it listens this long for what comes next
const IDLE = 5 * 60000; // the engine gives its memory back after this long without use
const LANGUAGES = ['', 'en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'ru', 'uk', 'tr', 'ar', 'hi', 'bn', 'zh', 'ja', 'ko', 'sv', 'da', 'fi', 'cs', 'el', 'ro', 'hu', 'id', 'vi', 'th', 'fa'];

/** The only thing a window may ever have: sound, for our own local page, while voice is on. */
function mayListen({ permission, details = {}, ours, on }) {
  if (permission !== 'media' || !ours || !on || details.isMainFrame === false) return false;
  const kinds = details.mediaTypes || (details.mediaType ? [details.mediaType] : []);
  return kinds.length > 0 && kinds.every((k) => k === 'audio') && /^file:/.test(details.requestingUrl || details.securityOrigin || 'file:');
}

/**
 * @param {object} o
 * @param {object} o.store     settings
 * @param {object} o.service   the job service: call(op, payload), say(text)
 * @param {object} o.models    createModels()
 * @param {function} o.spawn   () → { postMessage, on('message' | 'exit'), kill } the engine's process
 * @param {function} o.emit    (event) → the windows
 * @param {function} o.mic     (on) → open or close the microphone
 * @param {function} [o.show]  bring up the small bar (when called by name)
 * @param {function} [o.warm]  a job is likely soon
 */
function createVoice({ store, service, models, spawn, emit, mic, show = () => {}, warm = () => {}, changed = () => {}, platform = process.platform, idleMs = IDLE, now = Date.now }) {
  let engine = null; let ready = false; let turn = null; let n = 0; let micOn = false; let speaking = false; let idle = null; let hush = null; let ended = null; let get = null; let closed = false; let falls = 0; let spokenJob = false; let asking = 0; let owed = ''; let place = '';
  const s = () => store.settings();
  const on = () => s().voice && models.has(s().voiceModel);
  const hands = () => on() && s().voiceWake;
  const tell = (o) => emit({ kind: 'voice', ...status(), ...o });
  const status = () => ({ listening: !!turn, mode: turn ? turn.mode : '', from: turn ? turn.from : '', mic: micOn, hearing: !!(turn && turn.heard), handsFree: !!hands() && micOn });
  const post = (m) => { if (engine) engine.postMessage(m); };
  const op = (name, ...args) => post({ op: name, args });

  function start() {
    if (engine || closed) return; clearTimeout(idle);
    const { voiceModel: id, voiceLanguage: lang } = s(); const mine = spawn(); engine = mine; ready = false; mine.uses = id;
    mine.on('message', (m) => { if (engine === mine) heard(m); });
    mine.on('exit', () => { if (engine !== mine) return; engine = null; ready = false; const was = turn; turn = null; falls++; if (hands() && falls < 3) start(); sound(); if (was || (hands() && !engine)) tell({ error: 'The speech engine ended. Try again.' }); });
    post({ op: 'load', model: models.config(id, HOTWORDS), precise: id === 'precise', vad: models.vadFile, platform, lang });
    if (hands()) op('wake', true); if (speaking) op('speaking', speaking);
  }
  function quit() { clearTimeout(idle); const e = engine; engine = null; ready = false; if (e) e.kill(); }
  /** The microphone is open for a turn, or all the time when hands-free is on: never otherwise. */
  function sound() {
    const want = !closed && !!(turn || (hands() && engine)); if (want !== micOn) { micOn = want; mic(want); changed(); }
    clearTimeout(idle); if (!want && engine) { idle = setTimeout(quit, idleMs); if (idle.unref) idle.unref(); }
  }
  let till = 0; let room = false; // the end of the time after a job; the last sentence in it was not meant for us
  const stays = () => on() && s().voiceStay && s().voiceAuto;
  /** The talk goes on: after a job that was spoken, and after our own answer, the next sentence needs no name and no button. */
  function next() {
    if (!owed || speaking || asking) return; const from = owed; owed = ''; if (turn || closed || isBusy() || !stays()) return;
    // Talk in the room that was not for us does not make this time any longer.
    const ms = room ? till - now() : NEXT; room = false; if (ms < 1500) { tell({ text: '', final: true, rest: true, was: from }); return; }
    till = now() + ms; falls = 0; start(); turn = { id: ++n, mode: 'tap', from, at: now(), next: true }; op('begin', 'tap', turn.id, ms); sound(); tell({ text: '', ready, next: true });
  }
  function over() { clearTimeout(ended); turn = null; sound(); }

  function heard(m) {
    if (m.kind === 'ready') { ready = true; falls = 0; if (turn) tell({ ready: true }); return; }
    if (m.kind === 'broken') { quit(); over(); tell({ error: `The speech engine does not start: ${m.text}` }); return; }
    if (m.kind === 'stop') { quiet(); if (isBusy() && isStop(m.text)) stop(m.text); return; }
    if (m.kind === 'passed') { emit({ kind: 'voice_passed' }); return; }
    if (m.kind === 'wake') { quiet(); turn = { id: m.id, mode: 'tap', from: 'name', at: now() }; warm(); show(); sound(); tell({ text: '' }); return; }
    if (!turn || (m.id !== undefined && m.id !== turn.id)) return;
    if (m.kind === 'speech') { turn.spoke = true; warm(); return; }
    if (m.kind === 'partial') { tell({ text: m.text }); return; }
    if (m.kind === 'error') { tell({ error: m.text }); return; }
    if (m.kind === 'final') { const { from, next: again } = turn; over(); tell({ text: m.text, final: true, nothing: !m.text && !again, rest: !m.text && !!again, was: from }); if (m.text) act(m.text, from, again); }
  }
  const isBusy = () => service.busy();
  const stop = async (text = '', from = '') => { await service.stop(); emit({ kind: 'voice_did', did: 'stop', text, from }); return { did: 'stop' }; };
  /** What was said becomes what is done. It is never silent: the windows show what was heard, and when it cannot be done, why; that is said aloud too. */
  async function act(text, from = '', again = false) {
    owed = ''; place = from === 'win' ? 'win' : 'next';
    if (!isBusy() && again && (isBye(text) || isStop(text))) { emit({ kind: 'voice_did', did: 'bye', ok: true, text, from }); return { did: 'bye' }; }
    if (isBusy() && nearlyStop(text)) return stop(text, from);
    if (!s().voiceAuto) { emit({ kind: 'voice_text', text, from }); return { did: 'text' }; }
    spokenJob = true; asking++; said = ''; let r;
    try { r = await service.say(text, { spoken: true, open: again }); } catch (e) { r = { ok: false, did: 'run', error: String((e && e.message) || e).slice(0, 200) }; } finally { asking--; }
    if (!isBusy() && !asking) spokenJob = false;
    emit({ kind: 'voice_did', from, ...r, text }); if (r.error && s().voiceWhy) say(r.error); if (!isBusy() && !r.needsKey && !r.needsAccess && r.did !== 'stop') { owed = place; next(); } return r;
  }
  /** Our own voice stops the moment the user has something to say. */
  function quiet() { if (speaking) { emit({ kind: 'hush' }); spoken(''); } }
  function spoken(text) {
    clearTimeout(hush);
    if (text) { speaking = String(text).slice(0, 4000); op('speaking', speaking); hush = setTimeout(() => spoken(''), 4000 + speaking.length * 150); if (hush.unref) hush.unref(); return; } // the end may never be told
    if (!speaking) return; hush = setTimeout(() => { speaking = false; op('speaking', null); next(); }, 400); if (hush.unref) hush.unref(); // the room is still for a moment longer
  }

  let said = ''; let short = false;
  /** Reads aloud what the user has to know: the job's messages, its questions and its result. */
  function aloud(e) {
    if (e.kind === 'ended') room = !!e.passed;
    if (e.kind === 'started') { said = ''; short = !!e.quick; quiet(); return; }
    if (e.kind === 'switched') short = false;
    const why = spokenJob && s().voiceWhy && e.kind === 'ended' && e.status !== 'stopped'; // spoken to, it answers
    if (e.kind === 'idle') { if (spokenJob) owed = place; if (!asking) spokenJob = false; next(); } if (!s().speak && !why) return;
    const t = e.kind === 'say' ? e.text : e.kind === 'confirm' ? e.reason || e.command : e.kind === 'confirm_pill' ? e.reason : e.kind === 'ended' && e.status !== 'stopped' && !(short && e.status === 'done') ? e.message : '';
    if (turn && e.kind === 'say') return; // while the user talks, a message is only written
    say(t);
  }
  function say(text) {
    const t = String(text || '').replace(/https?:\/\/(?:www\.)?([^/\s]+)\S*/g, '$1').replace(/[*_`#]+/g, '').trim().slice(0, 1200);
    if (!t || t === said) return;
    said = t; emit({ kind: 'speak', text: t, lang: langOf(t, s().voiceLanguage || 'en') }); spoken(speaking ? `${speaking} ${t}` : t);
  }

  return {
    status, act, aloud,
    on, handsFree: () => !!hands() && micOn,
    /** Samples from the main window; only while the microphone is meant to be on. */
    hear(samples) { if (micOn && samples instanceof Float32Array && samples.length && samples.length <= 16000) { post(samples); if (turn && !turn.heard) { turn.heard = true; tell({}); } } },
    /** `tap` ends by itself, `hold` when let go. */
    begin({ mode = 'tap', from = '' } = {}) {
      if (!on()) return { ok: false, error: 'Voice is off. Turn it on in Settings.', off: true };
      if (turn) { this.done(); return { ok: true, ended: true }; }
      quiet(); falls = 0; if (engine && engine.uses !== s().voiceModel) quit(); start();
      turn = { id: ++n, mode: mode === 'hold' ? 'hold' : 'tap', from, at: now() }; op('begin', turn.mode, turn.id); sound(); warm(); tell({ text: '', ready }); return { ok: true };
    },
    /** The key or button is still down. */
    hold() { if (turn && turn.mode === 'tap') { turn.mode = 'hold'; op('hold', turn.id); } },
    /** Key up: a short press, or a slow one before a word was said, was a tap, and goes on by itself. */
    release() { if (!turn || turn.ending) return; if (turn.mode === 'tap' && now() - turn.at < (turn.spoke ? 350 : 900)) return; this.done(); },
    done() { if (!turn || turn.ending) return; const { id } = turn; turn.ending = true; op('release', id); tell({ ending: true }); clearTimeout(ended); ended = setTimeout(() => op('finish', id), 400); if (ended.unref) ended.unref(); },
    cancel() { owed = ''; if (!turn) return; op('cancel', turn.id); over(); tell({ text: '' }); },
    micFailed(error) { if (!micOn) return; op('cancel'); turn = null; clearTimeout(ended); micOn = false; mic(false); changed(); tell({ error: String(error || 'The microphone cannot be opened.').slice(0, 200) }); },
    spoken,
    /** After a change of settings, and at the start of the app. */
    apply() {
      if (engine && (engine.uses !== s().voiceModel || !on())) { if (turn) { turn = null; tell({ text: '' }); } quit(); } else if (engine) post({ op: 'language', precise: s().voiceModel === 'precise', lang: s().voiceLanguage });
      if (hands()) start(); op('wake', !!hands()); sound(); changed(); tell({});
    },
    info: () => ({ ...status(), usable: on(), models: models.list(), getting: models.busy(), languages: LANGUAGES }),
    async get(id) {
      let told = 0; get = models.get(id, (part) => { if (now() - told > 250) { told = now(); emit({ kind: 'voice_get', id, part }); } });
      try { await get; } catch (e) { emit({ kind: 'voice_get', id, ended: true }); return { ok: false, error: e.stopped ? '' : String((e && e.message) || e).slice(0, 200) }; }
      store.set({ voice: true, voiceModel: id }); this.apply(); emit({ kind: 'voice_get', id, ended: true }); return { ok: true };
    },
    stopGet() { models.stop(); return { ok: true }; },
    drop(id) {
      if (s().voiceModel === id) { this.cancel(); quit(); }
      models.drop(id); const other = models.list().find((m) => m.has); if (s().voiceModel === id) store.set(other ? { voiceModel: other.id } : { voice: false, voiceWake: false }); this.apply(); return { ok: true };
    },
    close() { closed = true; models.stop(); turn = null; quit(); sound(); clearTimeout(hush); clearTimeout(ended); },
  };
}
/** What the precise model may expect to hear. A few words only: a long list makes it hear them everywhere. */
const HOTWORDS = 'SwoopDive, tab, Tab, Safari, Chrome';
module.exports = { createVoice, mayListen, LANGUAGES };
