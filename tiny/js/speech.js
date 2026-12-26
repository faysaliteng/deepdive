'use strict';
/**
 * app/lib/models.js for the app in Rust: the same list and the same questions, but Rust fetches, checks and unpacks (crates/speech/src/library.rs), so that no speech model goes through this page.
 * And one part more: the speech library itself is not in the app. As long as it is missing no model counts as there; its size is part of what the user is told, and it is fetched first.
 * `require('./speech')(require('…/app/lib/models.js'))` has the same exports.
 */
const bridge = require('./bridge'); const waits = new Map(); let nth = 0;
bridge.on('speech-get', (e) => { const w = waits.get(e.id); if (!w) return; if (!e.over) { w.step(e.part); return; } waits.delete(e.id); if (e.ok) w.ok(); else w.no(Object.assign(new Error(e.error), { stopped: !!e.stopped })); });

module.exports = (M) => ({
  ...M,
  createModels(o) {
    const { dir, models = M.MODELS, vad = M.VAD, who = M.WHO, spot = M.SPOT, talk = M.TALK, host = M.HOST, library = '' } = o; const own = M.createModels(o); const all = { ...models, spot, talk }; let job = null;
    const ask = () => bridge.now('speech.library', { dir }).v; const size = ask().bytes || 0; let there = false; const has = () => there || (there = !!ask().has);
    const noVad = () => { const m = own.list()[0]; return !!m && m.bytes !== models[m.id].bytes; };
    const quit = (j) => { bridge.go('speech.get-stop', { id: j.at }).catch(() => {}); }; const stopped = () => Object.assign(new Error('The download was stopped.'), { stopped: true });
    /** Fetches one thing after the other; `step` gets a number from 0 to 1 over all of them. */
    async function get(id, list, step) {
      const mine = job = { id, part: 0, at: 0, stopped: false }; const total = list.reduce((n, x) => n + x.bytes, 0) || 1; let done = 0;
      try {
        for (const x of list) {
          if (mine.stopped) throw stopped(); mine.at = ++nth; const at = (p) => { mine.part = (done + p * x.bytes) / total; step(mine.part); };
          await new Promise((ok, no) => { waits.set(mine.at, { ok, no, step: at }); bridge.go('speech.get', { ...x, id: mine.at }).then(() => { if (mine.stopped) quit(mine); }, (e) => { waits.delete(mine.at); no(e); }); }); done += x.bytes;
        }
      } finally { job = null; }
    }
    const file = (x, to) => ({ url: (x.host || host) + x.file, bytes: x.bytes, sha256: x.sha256, to }); const engine = () => (has() ? [] : [{ what: 'library', bytes: size, ...(library ? { address: library } : {}) }]); const busy = () => { if (job) throw new Error('A download is running already.'); };
    const more = (m) => (has() ? m : { ...m, has: false, bytes: (m.has ? 0 : m.bytes) + size });
    return {
      ...own, has: (id) => own.has(id) && has(), hasWho: () => own.hasWho() && has(), list: () => own.list().map(more), talk: () => more(own.talk()),
      busy: () => job && { id: job.id, part: job.part }, stop: () => { if (job) { job.stopped = true; quit(job); } },
      async get(id, step = () => {}) {
        const m = all[id]; if (!m) throw new Error('There is no such model.'); busy(); const list = engine();
        if (!own.has(id)) { if (!m.alone && noVad()) list.push(file(vad, own.vadFile)); list.push({ ...file(m, own.home(id)), files: m.files }); }
        await get(id, list, step); if (!own.has(id) || !has()) throw new Error('The download is not the expected file: its maker may have changed it. Try the other speech model, or a newer SwoopDive.');
      },
      async getWho(step = () => {}) { busy(); const list = engine(); if (!own.hasWho()) list.push(file(who, own.whoFile)); await get('who', list, step); },
    };
  },
});
