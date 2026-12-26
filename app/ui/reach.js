'use strict';
/** In the settings: one window only, and which screen. Both lists are read anew whenever the settings come up or the list is opened, for windows come and go. */
const reach = (() => {
  let now = null; let asked = 0; const call = (action, more = {}) => api.call('reach', { action, ...more }); const cut = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
  const nameOf = (w) => `${w.app || 'Window'}${w.title && w.title !== w.app ? ` · ${cut(w.title, 60)}` : ''}`;
  const fill = (list, options, value) => { const same = list.options.length === options.length && options.every((o, i) => list.options[i].value === o.value && list.options[i].textContent === o.text); if (!same) list.replaceChildren(...options.map((o) => el('option', { value: o.value, textContent: o.text }))); list.value = value; };
  function draw() {
    may(); if (!now || !now.ok) { $('reach').hidden = true; return; }
    const { offered, on, window: w, gone, windows, screens, screen } = now; $('reach').hidden = !offered && screens.length < 2;
    $('one-window-row').hidden = !offered; $('one-window').checked = on; $('one-window-pick').hidden = !offered || !on;
    const there = w && !gone; const all = windows.map((x) => ({ value: String(x.id), text: nameOf(x) })); if (there && !windows.some((x) => x.id === w.id)) all.unshift({ value: String(w.id), text: nameOf(w) });
    fill($('one-window-list'), [...(there ? [] : [{ value: '', text: all.length ? 'Choose a window' : 'No window is open' }]), ...all], there ? String(w.id) : '');
    $('one-window-note').hidden = !offered; $('one-window-note').textContent = !on ? 'The AI then sees and uses only the window you choose.' : there ? 'The AI sees and uses only this window, with its menus and dialogs. It cannot open anything else or turn this off. When you close the window, the job ends.' : w && gone ? 'The window you chose is closed. SwoopDive waits until you choose another one or turn this off.' : 'SwoopDive starts no job until you choose a window.';
    $('one-window-note').classList.toggle('bad', !!(on && !there));
    $('screen-row').hidden = screens.length < 2 || (on && offered); fill($('screen'), [{ value: '', text: 'Automatic: where the window is' }, ...screens.map((s) => ({ value: s.key, text: s.label }))], screens.some((s) => s.key === screen) ? screen : '');
  }
  async function refresh() { const n = ++asked; const r = await call('look'); if (n === asked) { now = r; draw(); } }
  const press = async (action, more, text) => { const r = await call(action, more); if (!r.ok) note(r.error, true); else if (text) note(text); await refresh(); };
  $('one-window').addEventListener('change', () => press('window', { on: $('one-window').checked }));
  $('one-window-list').addEventListener('change', () => { const id = Number($('one-window-list').value); if (id) press('window', { on: true, id }, 'Only this window, from the next job on.'); });
  $('one-window-list').addEventListener('focus', refresh); $('screen').addEventListener('change', () => press('screen', { key: $('screen').value }, 'Saved.'));
  api.on((e) => { if (e.kind === 'ended' || e.kind === 'changed') refresh(); }); window.addEventListener('focus', refresh); refresh();
  /** For the buttons above: is only one window open to the AI, and that no more. */
  return { refresh, on: () => !!(now && now.on), off: () => press('window', { on: false }) };
})();
