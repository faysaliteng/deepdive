'use strict';
/**
 * The emergency mode. The user has set it up: whom to call and through which app, what to say, how often to ask. "Are you OK?", on the screen and aloud; then
 * once more, louder, with a countdown that can be stopped; then the people are called one after the other and get the same words as a message. Any word, key or
 * click is a sign of life. It needs no AI for any of this: the words are made into sound beforehand, and the calls are made by the names of the controls;
 * an AI only helps where that finds no way. The line of a public emergency service is never called: it does not turn on with one in the list, and passes it over. What fails goes on with the next person, and is shown. After a sleep or a new start it asks again first.
 */
const { WORDS, fill, means, cries, LIMITS } = require('./help-words'); const { publicOf, NOTE, why: whyNot } = require('./public-lines');
const GAP = 90000; const RING = 45000; const PAUSE = 60000; const SAY = 20000; const SOON = 10000;
const TRIES = 5; const AGAIN = 15000; // so often, and after so long, it begins anew when no call could be made at all
const HELP = 120000; // so long an AI may look for the button; then it is the next person's turn
/** Sound, volume, microphone, windows: what fails there never holds up a call. */
const safely = (f) => (...a) => { try { const r = f(...a); if (r && r.catch) r.catch(() => {}); } catch (_) {} };
const words = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const within = (v, a, b, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.max(a, Math.min(b, Math.round(Number(v)))) : d);
const place = (p) => (p && words(p.app) ? { app: words(p.app).slice(0, 80), page: words(p.page).slice(0, 300) } : null);
function clean(c = {}) {
  const s = (v, n) => words(v).slice(0, n); const contacts = (Array.isArray(c.contacts) ? c.contacts : []).map((x) => (x && s(x.name, 80) && place(x) ? { name: s(x.name, 80), also: (Array.isArray(x.also) ? x.also : []).map((a) => s(a, 120)).filter(Boolean).slice(0, 8), number: s(x.number, 40), ...place(x), message: place(x.message) } : null)).filter(Boolean).slice(0, 10);
  return { name: s(c.name, 80), lang: WORDS[c.lang] ? c.lang : 'en', text: s(c.text, 800), line: s(c.line, 24).replace(/[^\p{Nd}+*#() \/-]/gu, '').trim(), address: s(c.address, 300), helpers: s(c.helpers, 600), contacts, everyMin: within(c.everyMin, 1, 1440, 60), waitS: within(c.waitS, 15, 900, 60), loudS: within(c.loudS, 10, 300, 30), rounds: within(c.rounds, 1, 10, 3), up: c.up !== false, practised: Number(c.practised) || 0 };
}
/** What the people hear and read. That a machine calls stands at the beginning, always. */
function theText(c) { const w = WORDS[c.lang] || WORDS.en; const dot = (t) => (/[.!?。！？।؟]$/.test(t) ? t : `${t}.`); return [fill(w.call, { name: c.name }), c.text ? dot(c.text) : '', c.address ? dot(`${w.address}: ${c.address}`) : '', c.helpers ? dot(c.helpers) : ''].filter(Boolean).join(' '); }

/**
 * @param {object} o
 * @param {object} o.keep     { read(), write(v) }: sealed; { sounds(), setSounds(v) } for the words that are ready
 * @param {object} o.hands    createHands()
 * @param {function} o.say    ({ text, lang, sound, loud }) → a promise, over when it has been said
 * @param {function} o.make   ({ text, lang }) → { rate, samples } or null
 * @param {function} o.hush   be quiet at once
 * @param {function} [o.help] (what: 'call' | 'message', contact, text) → { ok, why }: an AI finds the way
 * @param {function} [o.loud] (on) → turn the sound of the computer up, and back
 * @param {function} [o.hears] (on) → open the microphone for an answer
 */
function createWatchOver({ keep, hands, say, make = async () => null, hush = () => {}, help = null, loud = () => {}, hears = () => {}, emit = () => {}, awake = () => {}, free = () => true, cut = () => {}, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), every = 1000 }) {
  hush = safely(hush); loud = safely(loud); hears = safely(hears); awake = safely(awake); emit = safely(emit);
  const was = keep.read() || {}; let config = clean(was.config); let st = { on: false, phase: 'off', at: 0, until: 0, last: 0, practice: false, log: [], ...(was.state || {}) }; let timer = null; let off = null; let run = 0; let spoke = 0; let locked = false; let moved = 0; let pressed = 0; let helped = 0; let after = false; let saved = 0;
  let unsaved = ''; const save = () => { saved = now(); try { keep.write({ config, state: st }); unsaved = ''; } catch (e) { unsaved = String((e && e.message) || e); } };
  const log = (what, more = {}) => { st.log.push({ at: now(), what, ...more }); st.log = st.log.slice(-200); save(); show(); };
  const w = () => WORDS[config.lang] || WORDS.en; const folk = () => config.contacts.filter((c) => !publicOf(c)); const first = () => (folk()[0] || {}).name || '';
  const show = () => emit({ kind: 'watch', ...state() });
  function state() { return { on: st.on, phase: st.phase, practice: st.practice, everyMin: config.everyMin, until: st.until, left: ['asks', 'loud', 'quiet'].includes(st.phase) ? Math.max(0, Math.ceil((st.until - now()) / 1000)) : 0, who: st.who || '', why: st.phase === 'calls' ? st.why || '' : '', text: st.phase === 'asks' ? `${w().ok} ${w().any}` : st.phase === 'loud' ? fill(w().loud, { n: Math.max(0, Math.ceil((st.until - now()) / 1000)), who: first() }) : '', log: st.log, locked, ...(['asks', 'loud', 'calls', 'over'].includes(st.phase) ? { ask: { title: w().ok, any: st.phase === 'loud' ? fill(w().loud, { n: Math.max(0, Math.ceil((st.until - now()) / 1000)), who: first() }) : w().any, fine: w().fine, help: w().help, self: config.line ? fill(w().self, { n: config.line }) : '', lang: config.lang } } : {}) }; }
  const go = (phase, ms = 0) => { if (phase !== 'loud') pressed = 0; st.phase = phase; st.at = now(); st.until = ms ? now() + ms : 0; spoke = 0; save(); show(); };
  const quietly = () => { hush(); hears(false); if (after) { after = false; loud(false); } }; const louder = () => { if (config.up) { after = true; loud(true); } };
  /** The clock of the computer was set back: everything that is due moves with it, or the question would come hours too late. */
  function clock() {
    const t = now(); const d = t - st.last; if (!st.on || d >= 0) return t; const by = (v) => (v ? v + d : 0); st.last = t; st.at = by(st.at); st.until = by(st.until); spoke = by(spoke); moved = by(moved); pressed = by(pressed); helped = by(helped); saved = by(saved); return t;
  }

  function arm() { clearInterval(timer); timer = setInterval(() => { tick(); }, every); if (timer.unref) timer.unref(); awake(true); if (off) off(); off = null; try { off = hands.input((kind) => touched(kind)); } catch (_) {} }
  function disarm() { clearInterval(timer); timer = null; if (off) off(); off = null; awake(false); }
  /** A key, a click or the wheel is the user. A mouse that moves once may be a truck in the street: it has to go on moving. */
  function touched(kind) {
    if (!st.on) return; clock(); if (/key|scroll/.test(kind)) { alive('input'); return; }
    // A click may be on “I need help”: it counts as “I am OK” only when that has not come a moment later.
    if (kind === 'click') { if (!['asks', 'loud'].includes(st.phase)) alive('input'); else if (!pressed && now() - helped > 1500) pressed = now(); return; }
    const t = now(); if (moved && t - moved > 300 && t - moved < 5000) { moved = 0; alive('input'); } else if (!moved || t - moved >= 5000) moved = t; }

  /** `all`: before it is turned on, nobody may stand in the list who will not be called. Later those are passed over, so that the others still are. */
  function lacks(all = false) { if (!config.contacts.length) return 'Enter first who is to be called.'; const bad = config.contacts.find(publicOf); if (bad && (all || !folk().length)) return whyNot(bad.name); if (!config.name) return 'Enter first the name that is said in the call.'; const none = all && config.contacts.find((c) => c.app === 'phone' && !/\p{Nd}/u.test(c.number)); if (none) return `Enter first the phone number of ${none.name}, or choose another app for the call.`; return ''; }
  /** `everyMin`: "ask me every 15 minutes from now". */
  function start(patch) {
    if (patch) set(patch); const why = lacks(true); if (why) return { ok: false, error: why }; run++; quietly(); st = { on: true, phase: 'quiet', at: now(), until: 0, last: now(), practice: false, log: [] }; go('quiet', config.everyMin * 60000); arm(); prepare(); return { ok: true, note: config.practised ? '' : 'You have not made a practice run yet. Do that once: it shows whether everything is found.' };
  }
  function stop() { if (!st.on) return { ok: false }; run++; quietly(); st = { ...st, on: false, phase: 'off', until: 0, practice: false, who: '' }; disarm(); save(); show(); return { ok: true }; }
  /** Everything but the call and the message. */
  function practise(patch) { if (patch) set(patch); const why = lacks(true); if (why) return { ok: false, error: why }; if (st.on && st.phase !== 'quiet') return { ok: false, error: 'It is asking you already.' }; const back = st.on; run++; st = { on: true, phase: 'quiet', at: now(), until: 0, last: now(), practice: true, back, log: [] }; arm(); prepare(); ask(); return { ok: true }; }
  function over1() { const { back, log: l } = st; quietly(); const ok = l.filter((x) => x.what === 'call' || x.what === 'message').every((x) => x.ok) && folk().every((c) => l.some((x) => x.what === 'call' && x.ok && x.who === c.name)); if (ok) config.practised = now(); st = { on: !!back, phase: back ? 'quiet' : 'off', at: now(), until: back ? now() + config.everyMin * 60000 : 0, last: now(), practice: false, log: l }; if (!back) disarm(); save(); show(); emit({ kind: 'watch_practice', ok, log: l }); }
  function set(patch) { const before = JSON.stringify([theText(config), config.lang]); config = clean({ ...config, ...patch }); if (st.on && !st.practice && st.phase === 'quiet') { clock(); st.until = Math.min(st.until, now() + config.everyMin * 60000); } save(); if (JSON.stringify([theText(config), config.lang]) !== before) { try { keep.setSounds(null); } catch (_) {} prepare(); } return config; }
  /** The words of the call are made into sound now, so that nothing has to answer when they are needed. */
  let making = null; const key = () => JSON.stringify([config.lang, theText(config), config.waitS, config.loudS, first()]);
  function prepare() {
    if (making || !folk().length || !config.name) return making; const have = keep.sounds(); if (have && have.k === key() && have.call) return null;
    making = (async () => { for (let i = 0; i < 9; i++) { const k = key(); const out = { k }; for (const [id, text] of [['ok', `${w().ok} ${w().any}`], ['loud', fill(w().loud, { n: config.loudS, who: first() })], ['call', theText(config)], ['again', w().again]]) { const s = await make({ text, lang: config.lang }).catch(() => null); if (!s) return; if (key() !== k) break; out[id] = s; } if (key() === k) { keep.setSounds(out); return; } } })().catch(() => {}).finally(() => { making = null; }); return making; // changed meanwhile: made anew
  }
  const sound = (id) => { const s = keep.sounds(); return s && s[id] && s.k === key() ? s[id] : null; };
  const tell = (id, text, more = {}) => Promise.resolve().then(() => say({ text, lang: config.lang, sound: sound(id), ...more })).catch(() => {});

  /** Ten seconds in which it can be stopped, then the calls. Whoever cries for help again does not put them off. */
  function soon() { run++; const ms = st.phase === 'loud' ? Math.max(1, Math.min(SOON, st.until - now())) : SOON; louder(); go('loud', ms); hears(true); tell('', fill(w().loud, { n: Math.ceil(ms / 1000), who: first() }), { loud: true }); }
  /** Any answer, a key, a click. */
  function alive(how, text = '') {
    if (!st.on) return ''; clock(); const asked = ['asks', 'loud'].includes(st.phase); const m = text ? means(text) : 'fine';
    if (m === 'help' && st.phase === 'calls') { log('answer', { text: words(text).slice(0, 200), help: true }); return 'help'; } if (m === 'help' && st.phase === 'over') { log('answer', { text: words(text).slice(0, 200), help: true }); return call().ok ? 'help' : ''; }
    if (st.phase === 'quiet' && !st.practice && text && cries(text) && !lacks()) { log('answer', { text: words(text).slice(0, 200), help: true }); ask(); return 'help'; } // “Help!” into the room, before it has asked: it asks at once
    if (asked && m === 'help') { helped = now(); pressed = 0; log('answer', { text: words(text).slice(0, 200), help: true }); soon(); return 'help'; }
    if (st.phase === 'calls') { run++; quietly(); if (asking) cut(); log('back', { how }); if (st.practice) { over1(); return 'back'; } go('quiet', config.everyMin * 60000); return 'back'; } // a call that is open stays open: now the user can speak themselves
    if (asked) { run++; quietly(); log('answer', { how, text: words(text).slice(0, 200) }); if (st.practice) { over1(); return 'fine'; } tell('', w().glad); go('quiet', config.everyMin * 60000); return 'fine'; }
    if (st.phase === 'over') { quietly(); go('quiet', config.everyMin * 60000); return 'fine'; } if (st.phase === 'quiet' && !st.practice) { st.until = now() + config.everyMin * 60000; if (now() - saved > 30000) save(); } return '';
  }
  /** "Help!", said or pressed: the same way, without the first question. */
  function call() { clock(); const why = lacks(); if (why) return { ok: false, error: why }; if (st.phase === 'calls' && !st.practice) return { ok: true }; helped = now(); pressed = 0; if (!st.on) { st = { on: true, phase: 'quiet', at: now(), until: 0, last: now(), practice: false, log: [] }; arm(); } log('asked', { help: true }); soon(); return { ok: true }; }

  function ask() { log('question'); go('asks', (st.practice ? Math.min(config.waitS, 15) : config.waitS) * 1000); hears(true); }
  function warn() { go('loud', (st.practice ? Math.min(config.loudS, 15) : config.loudS) * 1000); log('warning'); louder(); }
  function tick() {
    if (!st.on) return; const t = clock(); const gap = t - st.last > GAP; const from = st.last; st.last = t; if (t - saved > 30000) save();
    // The computer slept, or the app stood still: whatever was due, the question comes first again.
    if (gap && st.phase !== 'quiet' && st.phase !== 'over') { run++; quietly(); log('gap', { from }); if (st.practice) { over1(); return; } ask(); return; }
    if (pressed && t - pressed >= 700) { pressed = 0; if (['asks', 'loud'].includes(st.phase)) { alive('input'); return; } }
    if (st.phase === 'quiet') { if (t >= st.until) ask(); return; }
    if (st.phase === 'asks') { if (t >= st.until) { warn(); return; } if (!spoke || t - spoke >= SAY) { spoke = t; tell('ok', `${w().ok} ${w().any}`); } show(); return; }
    if (st.phase === 'loud') { if (t >= st.until) { if (pressed) return; calls().catch((e) => { log('failed', { why: String((e && e.message) || e).slice(0, 200) }); if (st.phase === 'calls') { quietly(); go('over'); } }); return; } // a click a moment ago: “I am OK” or “I need help”?
      if (!spoke || t - spoke >= SAY / 2) { spoke = t; const n = Math.ceil((st.until - t) / 1000); const as = Math.abs(n - config.loudS) < 3; tell(as ? 'loud' : '', fill(w().loud, { n: as ? config.loudS : n, who: first() }), { loud: true }); } show(); }
  }

  async function calls() {
    const mine = ++run; const gone = () => run !== mine || !st.on; hears(false); hush(); if (!free()) { cut(); await sleep(500); if (gone()) return; } if (pressed) return; st.why = ''; go('calls'); const reached = new Set(); const wrote = new Set(); const rang = new Set(); const left = new Set(); let last = ''; const all = folk(); const text = theText(config); const rounds = st.practice ? 1 : config.rounds;
    for (const c of config.contacts) if (!all.includes(c)) log('call', { who: c.name, ok: false, why: 'a public emergency service is never called by SwoopDive on its own' }); if (!all.length) log('failed', { why: 'nobody is entered whom SwoopDive may call' });
    if (locked) log('failed', { why: 'the screen is locked, so no app can be used' });
    for (let n = 1; ; n++) {
      slow = false; const more = n <= rounds; // after the last round only those come again for whom no call, or no message, could be made at all
      for (const c of all) {
        if (gone()) return; if (!reached.has(c) && (more || !rang.has(c))) { st.who = c.name; st.why = ''; show(); let r; try { r = await ring(c, text, gone); } catch (e) { r = { ok: false, why: String((e && e.message) || e).slice(0, 200) }; } if (gone()) return; log('call', { who: c.name, ok: !!r.ok, why: r.why || '', round: n }); if (r.ok) reached.add(c); if (r.ok || r.rang) rang.add(c); else last = r.why || last; }
        if (!wrote.has(c) && (more || !left.has(c))) { let r; try { r = await message(c, text, gone); } catch (e) { r = { ok: false, why: String((e && e.message) || e).slice(0, 200) }; } if (gone()) return; log('message', { who: c.name, ok: !!r.ok, why: r.why || '', ...(r.first ? { first: r.first } : {}), round: n }); if (r.ok) wrote.add(c); else if (r.unsure || r.none) left.add(c); }
      }
      if (all.every((c) => reached.has(c)) || st.practice) break; if (!more || n === rounds) { if (reached.size || n >= TRIES || all.every((c) => rang.has(c))) break; }
      st.who = ''; const ms = rang.size ? PAUSE : AGAIN; if (!rang.size) { st.why = `No call could be made yet: ${last || 'no way was found'}. I try it again in ${AGAIN / 1000} seconds.`; log('failed', { why: st.why }); } show(); for (let i = 0; i < ms / 1000 && !gone(); i++) await sleep(1000); if (gone()) return; // the same way once more for those who did not answer
    }
    if (gone()) return; st.who = ''; if (st.practice) { over1(); return; } if (after) { after = false; loud(false); } go('over'); log('over', { ...(rang.size ? {} : { why: last }), called: all.filter((c) => rang.has(c)).map((c) => c.name), reached: all.filter((c) => reached.has(c)).map((c) => c.name), wrote: all.filter((c) => wrote.has(c)).map((c) => c.name) });
  }
  /** An AI looks for the way, and not for ever: one that gave no answer in time is not asked again before the next round. When the user is back meanwhile, it is stopped. */
  let asking = false; let slow = false;
  async function looks(what, c, text, gone) {
    if (slow) return { ok: false }; asking = true; try { const r = await Promise.race([Promise.resolve(help(what, c, text)).then((x) => x || { ok: false }, () => ({ ok: false })), sleep(HELP).then(() => null)]); if (r) return r; slow = true; if (!gone()) cut(); return { ok: false }; } finally { asking = false; }
  }
  /** Something that can pass stood in the way: not read in time, not in front. It is tried again before an AI is asked; that costs seconds, an AI minutes. */
  async function direct(f, gone) { let r = await f(); for (let i = 0; i < 2 && !r.ok && r.pass && !gone(); i++) { await sleep(2000); if (gone()) return r; r = await f(); } return r; }
  async function message(c, text, gone) {
    const to = c.message || (c.app === 'phone' ? null : { app: c.app, page: c.page }); if (!to) return { ok: false, none: true, why: 'no app for a message is set for this person' };
    if (st.practice) { const r = await direct(() => hands.chat(to, c), gone); return r.ok ? { ok: true, why: 'the chat was found; nothing was written' } : r; }
    const r = await direct(() => hands.write(to, c, text, { gone }), gone); if (r.ok || !help || gone()) return r; const h = await looks('message', { ...c, ...to }, text, gone); return h.ok ? { ...h, first: r.why } : { ok: false, why: r.why, ...(r.unsure ? { unsure: true } : {}) };
  }
  /** A button that was pressed while the computer did not answer in time may have worked: when a call is to be seen, no second one is started. */
  const dials = async (c, gone) => { let n = 0; return direct(async () => { if (n++) { const s = await hands.state(c, [c]); if (s.ok && s.state) return { ok: true }; if (gone()) return { ok: false }; } return hands.call(c, c, { gone }); }, gone); };
  /** `rang` in what comes back: a call was made. */
  async function ring(c, text, gone) {
    if (st.practice) { const r = await direct(() => hands.call(c, c, { practice: true }), gone); if (gone()) return r; await tell('call', text); return r.ok ? { ok: true, why: `“${r.button}” was found; nobody was called` } : r; }
    let r = await dials(c, gone); if (gone()) return r; if (!r.ok && help) { const h = await looks('call', c, text, gone); if (h.ok) r = h; } if (!r.ok || gone()) return r;
    const t0 = now(); let seen = ''; let blank = 0; let blind = false; let read = t0;
    for (;;) {
      await sleep(1000); if (gone()) return { ok: false }; const s = await hands.state(c, [c]); const t = now() - t0; const is = s.ok ? s.state : ''; if (s.ok) read = now();
      if (!s.ok && seen) { if (now() - read > 20000) { blind = true; break; } continue; } // it was there, and now the window cannot be read: that is no end of the call. After a while the text is said all the same
      if (!is) { blank++; if (seen && blank > 1) return { ok: false, rang: true, why: t < 12000 ? 'busy or declined' : 'nobody answered' }; if (!seen && t > 12000) { if (s.ok) return { ok: false, why: 'busy or declined: no call is to be seen' }; await tell('call', text, { call: true }); return { ok: false, rang: true, why: 'it cannot be seen whether there was a call; the text was said once' }; } continue; } blank = 0; seen = is;
      if (is === 'on') break; if (is === 'on?' && t > 12000) { blind = true; break; } if (t > RING) { await hands.hangUp(c, [c]); return { ok: false, rang: true, why: 'nobody answered' }; }
    }
    await sleep(1200); let said = 0;
    for (let i = 0; i < (blind ? 4 : 2); i++) { if (gone()) return { ok: false }; if (i) await tell('again', w().again, { call: true }); await tell('call', text, { call: true }); if (gone()) return { ok: false }; if (!blind) { const s = await hands.state(c, [c]); if (s.ok && !s.state) { said += i ? 1 : 0.5; break; } } said++; await sleep(blind ? 4000 : 1500); }
    await sleep(3000); if (gone()) return { ok: false }; await hands.hangUp(c, [c]).catch(() => {}); return said >= 1 ? { ok: true, why: blind ? 'the text was said, but it cannot be seen whether somebody took the call' : '' } : { ok: false, rang: true, why: 'they hung up before the text was over' };
  }
  /** SwoopDive was closed while it was on. */
  function wake() { if (!st.on || timer) return false; clock(); if (st.practice && !st.back) { st = { ...st, on: false, phase: 'off', practice: false }; save(); return false; } if (st.practice) st = { ...st, practice: false, back: false, phase: 'quiet', until: now() + config.everyMin * 60000 }; const late = st.phase !== 'quiet' && st.phase !== 'over'; const from = st.last; st.last = now(); log('gap', { from, closed: true }); arm(); prepare(); if (late || now() >= st.until) ask(); return true; }
  function lock(on) { locked = !!on; if (!st.on) return; if (on) log('locked'); else { log('unlocked'); alive('input'); } }
  return {
    start, stop, practise, set, tick, alive, call, wake, lock, touched, lacks, prepare, state, on: () => st.on, asks: () => ['asks', 'loud'].includes(st.phase), calling: () => st.phase === 'calls',
    unsaved: () => unsaved, setup: () => ({ config, text: config.name ? theText(config) : '', ready: !!sound('call'), limits: LIMITS, notes: config.contacts.filter(publicOf).map((c) => ({ who: c.name, note: NOTE })) }), forget() { stop(); config = clean(); st = { ...st, log: [] }; keep.write(null); keep.setSounds(null); },
    close() { run++; quietly(); if (st.on) { st.last = now(); save(); } disarm(); },
  };
}
module.exports = { createWatchOver, theText, clean };
