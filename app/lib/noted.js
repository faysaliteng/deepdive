'use strict';
/**
 * After a job that ended well: is there something in the user's corrections that holds for the next one too (core.corrections)? One short question to the AI of the jobs, beside everything else, about the
 * user's own words; what comes of it goes into the memory, the bar says it in one line, and "Forget" there takes it back. Nobody waits for it, and when it does not work nothing is kept.
 */
const NEAR = 15 * 60000; // orders that belong together
const ASK = 30000;

/** @param {object} o `{ core, memory, thinks, learns, hide, emit, now }`; `thinks()`: short questions for the AI of the jobs, without any screen, or null. */
function createNoted({ core, memory, thinks, learns, hide = (t) => t, emit = () => {}, now = Date.now }) {
  const C = core.corrections; if (!C || !memory) return null; const weighed = new WeakSet(); let last = null; let era = 0;
  /** `jobs`: the talk, the newest last: { at, task, words, said, away }. `open`: it waits for a yes, so nobody knows yet whether it was right; `kept`: the AI has written a note by itself in this job. */
  async function after(jobs, { open = false, kept = false } = {}) {
    if (!learns() || open) return null; const t0 = now(); const mark = () => { for (const j of jobs) weighed.add(j); }; if (kept) { mark(); return null; } const near = []; for (const j of [...jobs].reverse()) { if (j.away || weighed.has(j) || t0 - j.at > NEAR || near.length > 3) break; near.unshift({ task: hide(j.task), words: (j.words || []).map((w) => hide(w)), said: j.said }); }
    if (!C.worth(near)) return null; const t = thinks(); if (!t) return null; mark(); const mine = era; const said = near.flatMap((j) => [j.task, ...j.words]).join('\n');
    try {
      const { text } = await t.ask(C.question(near), { rules: C.RULES, ms: ASK }); const note = hide(C.read(text)); if (!note || C.why(note, said) || mine !== era || !learns()) return null;
      const before = memory.list().facts; if (before.some((f) => f.text === note)) return null; const r = memory.add(note, { by: 'job' }); if (!r.ok) return null;
      const left = memory.list().facts; last = { id: r.item.id, text: r.item.text, gone: before.filter((f) => !left.some((x) => x.id === f.id && x.text === f.text)) }; emit({ at: now(), kind: 'memory', noted: true }); emit({ at: now(), kind: 'noted', text: r.item.text }); return r.item;
    } catch (_) { return null; }
  }
  /** The last one was not meant like that: it goes, and what it had taken the place of is there again. */
  function undo() {
    const l = last; last = null; if (!l || !memory.drop(l.id)) return { ok: false, error: 'It is not in the memory any more.' }; for (const f of [...l.gone].reverse()) memory.add(f.text, { app: f.app, by: f.by }); emit({ at: now(), kind: 'memory' }); return { ok: true };
  }
  return { after, undo, /** The memory was cleared or everything is reset: an answer that is still on its way is not kept. */ forget() { era++; last = null; } };
}
module.exports = { createNoted, NEAR };
