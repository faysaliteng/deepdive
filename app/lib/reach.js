'use strict';
/**
 * How far the AI reaches on this computer, as the person chooses it in the settings: one window only, and which screen. Kept in a file of its own
 * (src/choice.js), because every way to start a job goes by it, Claude over MCP and the command line as well. Only the window of SwoopDive calls these.
 */
function createReach({ core, platform = process.platform, native = null, pid = process.pid, managers = () => true, choice = null, emit = () => {} } = {}) {
  if (!core.createChoice || !core.oneWindow || !core.whichScreen) return null;
  const file = choice || core.createChoice(); const offered = core.oneWindow.offered(platform); let own = native; const hand = () => (own = own || core.createNativeFor({ platform }));
  const hidden = core.createManagers({ platform, on: managers });
  /** The windows to choose from. A Terminal is none of them: whoever writes there reaches everything. Nor is what is hidden from the AI. */
  async function windows(is) {
    if (!offered) return { list: [], is: 'gone' }; let r = null;
    try { r = await hand().windows({ not: [pid], is }); } catch (_) {}
    return { is: (r && r.is) || 'gone', list: ((r && r.windows) || []).filter((w) => !core.gate.isTerminal(w.app) && !core.gate.isTerminal(w.bundle) && !hidden.of({ bundleId: w.bundle })) };
  }
  async function screens() { try { return core.whichScreen.named(((await hand().screens()) || {}).screens || []); } catch (_) { return []; } }
  const ops = {
    /** What the settings show: is it on, which window, what there is to choose from. `gone`: the chosen one is not among them any more. */
    look: async () => {
      const c = file.read({ fresh: true }); const w = c.window; const [{ list: ws, is }, ss] = await Promise.all([windows(w && w.id ? w : undefined), screens()]); const gone = !!w && (!w.id || is === 'gone');
      return { ok: true, offered, on: !!w, window: w && w.id ? { id: w.id, pid: w.pid, app: w.app, title: w.title } : null, gone, windows: ws.map(({ id, pid: p, app, title }) => ({ id, pid: p, app, title })), screens: ss.map(({ key, label }) => ({ key, label })), screen: c.screen ? c.screen.key : '' };
    },
    /** `on` without a window: nothing is open to the AI until one is chosen. */
    window: async ({ on = true, id = 0 } = {}) => {
      if (!on) { file.write({ window: null }); emit({ kind: 'changed' }); return { ok: true }; }
      if (!offered) return { ok: false, error: 'This is not possible on this computer.' };
      if (!id) { file.write({ window: {} }); emit({ kind: 'changed' }); return { ok: true }; }
      const w = (await windows()).list.find((x) => x.id === id); if (!w) return { ok: false, error: 'This window is not open any more.' };
      file.write({ window: w }); emit({ kind: 'changed' }); return { ok: true };
    },
    screen: async ({ key = '' } = {}) => {
      if (!key) { file.write({ screen: null }); return { ok: true }; }
      const d = (await screens()).find((x) => x.key === key); if (!d) return { ok: false, error: 'This screen is not connected any more.' };
      file.write({ screen: { key: d.key, name: d.name || d.label } }); return { ok: true };
    },
  };
  return {
    /** Is one window only open to the AI? */
    alone: () => !!file.read().window,
    press: ({ action = 'look', ...p } = {}) => (Object.hasOwn(ops, action) ? ops[action](p) : { ok: false, error: 'unknown' }),
    /** All settings back to the first day. */
    reset: () => { file.write({ window: null, screen: null }); },
  };
}
module.exports = { createReach };
