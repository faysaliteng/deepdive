'use strict';
/**
 * Keeps the computer awake and its screen on: while a job runs, for as long as SwoopDive is open, or not at all. Standby, the emergency mode and the plans see to it
 * themselves, whatever is chosen here.
 * @param {object} o { blocker (powerSaveBlocker of Electron), mode? ('job' | 'open' | 'off') }
 */
function createAwake({ blocker, mode = 'job' }) {
  let id = null; let how = mode; const work = new Set();
  function set() { const on = how === 'open' || (how === 'job' && work.size > 0); if (on === (id !== null)) return; if (on) id = blocker.start('prevent-display-sleep'); else { blocker.stop(id); id = null; } }
  return {
    choose(v) { how = v; set(); },
    /** `who` begins or ends something the user waits for: a job, or listening to what the computer plays. */
    work(who, on) { if (on) work.add(who); else work.delete(who); set(); },
    on: () => id !== null,
    close() { work.clear(); how = 'off'; set(); },
  };
}
module.exports = { createAwake };
