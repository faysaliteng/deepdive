'use strict';
/**
 * "Shows on, but does not work": macOS gives a permission to one build of an app. After an update the switch in System Settings can still stand on while macOS refuses
 * the new build. Then only taking the old entry away helps, and turning it on again. This does the first half, with macOS's own `tccutil`, and only
 * - for SwoopDive itself: the name is the one above in mac-app.js, and the running app has to bear it;
 * - for the one permission the user pressed the button for, once for each while the app runs;
 * - when the user presses it. Nothing here runs by itself, and the yes in System Settings stays the user's.
 */
const fs = require('fs'); const path = require('path'); const { OWN, run: start, appOf, about } = require('./mac-app');

/** What tccutil calls the two; the ids are those of the page "Access". */
const SERVICES = { control: 'Accessibility', screen: 'ScreenCapture' };
const SAYS = {
  none: 'There is nothing to repair here.', busy: 'SwoopDive is working. Try again when it is done.', once: 'That was done already. Quit SwoopDive and open it again, then look here once more.',
  source: 'This copy runs from its source code. To macOS it is Electron, so there is no entry of SwoopDive’s own to remove.', other: 'macOS knows this copy by another name than SwoopDive’s, so nothing was changed.',
};

/** @param {object} o { mac, packed, shop, version, file (what was on with which version), open(id): the settings page, busy(), note({ text, ok, why }), run?, exec? } */
function createRepair({ mac, packed, shop = false, version, file, open, busy = () => false, note = () => {}, run = start, exec = process.execPath }) {
  const here = mac && !shop; const pressed = new Set(); const refused = new Set(); const has = (id) => Object.hasOwn(SERVICES, String(id)); let was = {};
  try { const w = JSON.parse(fs.readFileSync(file, 'utf8')); for (const id of Object.keys(SERVICES)) if (w && typeof w[id] === 'string') was[id] = w[id].slice(0, 20); } catch (_) {}
  const keep = () => { try { fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 }); fs.writeFileSync(file, `${JSON.stringify(was)}\n`, { mode: 0o600 }); } catch (_) {} };
  return {
    /**
     * A line of the page "Access" with what belongs beside it: `mend` is 'small', 'big' when it looks as if it were that fault, or 'done'. It looks like it when the permission was
     * on with another version and is off now, or when macOS says it is on and still gave no picture.
     */
    mark(a) {
      if (!here || !has(a.id)) return a; if (a.on && packed && was[a.id] !== version) { was = { ...was, [a.id]: version }; keep(); }
      const before = packed && !a.on && was[a.id] && was[a.id] !== version ? was[a.id] : ''; return { ...a, mend: pressed.has(a.id) ? 'done' : before || (a.on && refused.has(a.id)) ? 'big' : 'small', ...(before ? { before } : {}) };
    },
    /** A job found out that macOS gives no picture. */
    refused(id) { if (here && has(id)) refused.add(id); },
    /** The user has read what it does, and pressed the button. */
    async mend(id) {
      if (!here || !has(id)) return { ok: false, error: SAYS.none }; if (!packed) return { ok: false, error: SAYS.source }; if (busy()) return { ok: false, error: SAYS.busy }; if (pressed.has(id)) return { ok: false, error: SAYS.once }; pressed.add(id);
      const app = appOf(exec); const own = app ? await about(app, { run }) : { id: '' }; if (own.id !== OWN) { pressed.delete(id); return { ok: false, error: SAYS.other }; }
      const r = await run('/usr/bin/tccutil', ['reset', SERVICES[id], OWN], 15000); const why = r.ok ? '' : (r.err || r.out).replace(/\s+/g, ' ').trim().slice(0, 160); refused.delete(id); if (r.ok) { const { [id]: _, ...rest } = was; was = rest; keep(); }
      note({ text: `SwoopDive's own entry for ${SERVICES[id]} was removed from macOS, because the user pressed the button`, ok: r.ok, ...(why ? { why } : {}) }); open(id);
      return r.ok ? { ok: true } : { ok: false, error: `macOS did not remove the entry${why ? `: ${why}` : ''}. In the settings that are open now, take SwoopDive out of the list with the minus button, and add it again.` };
    },
  };
}
module.exports = { createRepair, SERVICES, SAYS };
