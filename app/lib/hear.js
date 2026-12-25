'use strict';
/**
 * What the computer plays, written down on this computer: a talk, a video, the other side of a call. Two halves in one file.
 *   createPieces   in the speech process: cuts the sound where the speaker takes a breath and gives each piece to the recogniser.
 *   createHear     in the app: opens the sound of the computer, starts that process, and tells what was said, piece by piece.
 * The sound itself is never kept: a piece is written down and gone. Nothing of it goes to a network.
 */
const RATE = 16000; const WINDOW = 512; const secs = (n) => n / RATE;

/** @param {object} o { vad: { accept(samples) → speaks?, reset() }, write: async (samples) → text, emit, breath: seconds of silence that end a piece, least, most: seconds of a piece; short: somebody who talks fast takes short ones, so after `long` seconds that much silence is enough } */
function createPieces({ vad, write, emit, breath = 0.45, short = 0.16, long = 5, least = 1.2, most = 12, lead = 0.25 }) {
  let at = 0; let held = []; let from = 0; let spoke = 0; let quiet = 0; let open = false; let before = []; let busy = Promise.resolve(); let left = 0; let lows = [];
  const loud = (w) => { let s = 0; for (const x of w) s += x * x; return Math.sqrt(s / w.length); };
  function flush(upTo = held.length) {
    const now = held.slice(0, upTo); const rest = held.slice(upTo); if (!now.length) return; const samples = new Float32Array(now.length * WINDOW); now.forEach((w, i) => samples.set(w, i * WINDOW)); const a = from; const b = from + samples.length; held = rest; from = b; lows = rest.map(loud); left++;
    busy = busy.then(() => write(samples)).then((t) => { const text = String(t || '').replace(/\s+/g, ' ').trim(); if (/[\p{L}\p{N}]/u.test(text)) emit({ kind: 'piece', text, from: Math.round(secs(a) * 100) / 100, to: Math.round(secs(b) * 100) / 100 }); }).catch((e) => emit({ kind: 'error', text: String((e && e.message) || e).slice(0, 200) })).then(() => { left--; });
  }
  /** Somebody who does not breathe for so long is cut where it was quietest in the last part, so that no word is torn. */
  function cut() { let best = held.length - 1; let low = Infinity; for (let i = Math.floor(held.length * 0.55); i < held.length; i++) { const l = (lows[i - 1] || lows[i]) + lows[i] + (lows[i + 1] || lows[i]); if (l < low) { low = l; best = i; } } flush(best + 1); }
  /** A quiet video is brought up to the level the recogniser knows; the loudest of the last seconds says how much. */
  let top = 0; const even = (w) => { let p = 0; for (const x of w) if (Math.abs(x) > p) p = Math.abs(x); top = Math.max(p, top * 0.998); const k = top > 0.002 ? Math.max(1, Math.min(20, 0.35 / top)) : 1; return k > 1.05 ? w.map((x) => x * k) : w; };
  function window1(w0) {
    const w = even(w0); const talks = vad.accept(w); at += WINDOW;
    if (!open) { before.push(w); if (before.length > Math.ceil((lead * RATE) / WINDOW)) before.shift(); if (!talks) return; open = true; held = before; before = []; from = at - held.length * WINDOW; lows = held.map(loud); spoke = 0; quiet = 0; } else { held.push(w); lows.push(loud(w)); }
    if (talks) { spoke += WINDOW; quiet = 0; } else quiet += WINDOW;
    if (secs(quiet) >= (secs(held.length * WINDOW) > long ? short : breath) && (secs(held.length * WINDOW) >= least || secs(quiet) >= breath * 2)) { flush(); open = false; quiet = 0; } else if (secs(held.length * WINDOW) >= most) cut();
  }
  let odd = null;
  return {
    hear(samples) { let x = samples; if (odd) { x = new Float32Array(odd.length + samples.length); x.set(odd); x.set(samples, odd.length); odd = null; } let i = 0; for (; i + WINDOW <= x.length; i += WINDOW) window1(x.slice(i, i + WINDOW)); if (i < x.length) odd = x.slice(i); },
    /** What was begun is written down as well; `finished` follows when the last piece is out. */
    async finish() { flush(); open = false; vad.reset(); await busy; emit({ kind: 'finished', seconds: Math.round(secs(at)) }); },
    waiting: () => left,
  };
}

/**
 * @param {object} o
 * @param {Function} o.spawn    → the speech process { postMessage, on, kill }
 * @param {object} o.models     { has(id), list(), config(id), vadFile }
 * @param {Function} o.settings → { voiceModel, voiceLanguage }
 * @param {Function} o.sound    (on) → opens or closes the sound of the computer; what comes goes to `hear`. Resolves to { ok } or { ok: false, error }
 * @param {Function} [o.onPiece]
 */
function createHear({ spawn, models, settings, sound, platform = process.platform, readyMs = 60000 }) {
  let live = null; const gone = (me) => { if (!me) return; try { me.engine.kill(); } catch (_) {} if (live === me) live = null; };
  /** The best model that is there: the one the user listens with, else the most exact one. */
  const model = () => { const s = settings(); return [s.voiceModel, 'precise', 'quick', 'world'].find((id) => models.has(id)) || ''; };
  return {
    able: () => !!model(), on: () => !!live && !live.over,
    async start({ onPiece, onError = () => {}, language } = {}) {
      if (live) return { ok: false, error: 'The sound of the computer is being written down already.' }; const id = model(); if (!id) return { ok: false, needsModel: true, error: 'For this SwoopDive needs a speech model. Get one under Voice first.' };
      const me = live = { engine: spawn(), over: false, quiet: 0, first: 0, ended: null }; let ready; let fail; const begun = new Promise((y, n) => { ready = y; fail = n; }); const late = setTimeout(() => fail(new Error('The speech model did not start.')), readyMs);
      me.engine.on('message', (m) => { if (m.kind === 'ready') ready(); else if (m.kind === 'broken') fail(new Error(m.text || 'The speech model does not start.')); else if (m.kind === 'piece') { if (!me.over || me.ended) onPiece({ ...m, at: me.first + m.to * 1000 }); } else if (m.kind === 'finished') { if (me.ended) me.ended(); } else if (m.kind === 'error') onError(m.text); });
      me.engine.on('exit', () => { fail(new Error('The speech process ended.')); if (me.ended) me.ended(); else if (live === me) { live = null; sound(false); onError('The speech process ended.'); } });
      me.engine.postMessage({ op: 'load', pieces: true, model: models.config(id), precise: id === 'precise', vad: models.vadFile, platform, lang: language != null ? language : settings().voiceLanguage || '' });
      const heard = Promise.resolve(sound(true)).catch((e) => ({ ok: false, error: String((e && e.message) || e) })); try { await begun; } catch (e) { clearTimeout(late); gone(me); sound(false); return { ok: false, error: e.message }; } clearTimeout(late);
      const s = await heard; if (!s || !s.ok) { gone(me); return { ok: false, error: (s && s.error) || 'The sound of this computer cannot be heard.' }; } return { ok: true, model: id };
    },
    /** Samples from the window that holds the sound, 16 kHz. What SwoopDive says itself is not to be written down: then silence goes in, so that the times stay right. */
    hear(samples) { if (!live || live.over || !(samples instanceof Float32Array)) return; if (!live.first) live.first = Date.now(); live.engine.postMessage(live.quiet > Date.now() ? new Float32Array(samples.length) : samples); },
    /** SwoopDive speaks (or has stopped: a moment later the last of it has left the loudspeaker). */
    own(on) { if (live) live.quiet = on ? Infinity : Date.now() + 400; },
    async stop() { const me = live; if (!me || me.over) return { ok: false }; me.over = true; sound(false); const end = new Promise((r) => { me.ended = r; setTimeout(r, 15000); }); try { me.engine.postMessage({ op: 'finish' }); } catch (_) {} await end; gone(me); return { ok: true }; },
    close() { if (live) { live.over = true; sound(false); gone(live); } },
  };
}
module.exports = { createPieces, createHear, RATE };
