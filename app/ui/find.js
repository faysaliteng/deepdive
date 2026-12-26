'use strict';
/**
 * “Find a setting”: every setting by its own words, by what stands behind its “?”, and by other words people use for it (`data-words` in the page). The list is read from the page itself, so
 * a setting that is added later is found as well. Choosing one opens its page and its tab, scrolls to it and puts the keyboard on it.
 */
const find = (() => {
  const input = $('find-text'); const box = $('find-list'); let hits = []; let at = -1; const plain = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); const words = (t) => plain(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (/^[a-z]{2,}[^s]s$/.test(w) ? w.slice(0, -1) : w)); // “asks” is “ask”
  /** What is no setting of the app: fields of a card, an address, a skill, a plan, a job; and what is switched off for this computer. */
  const NOT = '#job, #ai-form, #card-form, #address-form, #skill-form, #skill-draft, #remember-form, #plan-add, #plan-list, #plan-over, #log-find, .people, .picker, .list'; const PAGE = 'main > section, [role="tabpanel"], .more';
  const off = (e) => { for (let x = e; x && x.tagName !== 'MAIN'; x = x.parentElement) if (x.hidden && !x.matches(PAGE)) return true; return false; };
  const nameOf = (e) => { const n = e.cloneNode(true); for (const x of n.querySelectorAll('select, input, textarea, button, .soft, .more, .dot')) x.remove(); return n.textContent.replace(/\s+/g, ' ').trim(); };
  const placeOf = (e) => { const s = e.closest('main > section'); const p = e.closest('[role="tabpanel"]'); const title = document.querySelector(`nav [data-page="${s.id}"] span`).textContent; const tab = p ? nameOf($(`tab-${p.id}`)) : ''; return tab && tab !== title ? `${title} › ${tab}` : title; };
  function all() {
    const out = []; const had = new Set();
    for (const e of document.querySelectorAll('main .set label, main label, main [data-words]:not(.set)')) {
      const l = e.matches('label'); if (e.closest(NOT) || off(e)) continue; const control = l ? e.control : e; if (!control || had.has(control)) continue; had.add(control); const set = e.closest('.set'); const name = e.matches('[role="tab"]') ? nameOf(e) : nameOf(l ? e : e.matches('summary, button, h2, h3') ? e : e.querySelector('label') || e); if (!name) continue;
      const how = set ? [...set.querySelectorAll('.more')].map((m) => m.textContent).join(' ') : l && e.nextElementSibling && e.nextElementSibling.matches('.soft') ? e.nextElementSibling.textContent : ''; const options = control.tagName === 'SELECT' ? [...control.options].slice(0, 20).map((o) => o.textContent).join(' ') : '';
      out.push({ e: control, name, tab: e.matches('[role="tab"]'), place: e.matches('[role="tab"]') ? placeOf($(e.dataset.page)).split(' › ')[0] : placeOf(e), a: words(name), b: words(`${e.dataset.words || ''} ${set && set.dataset.words ? set.dataset.words : ''}`), c: words(`${options} ${how}`), d: words(placeOf(e.matches('[role="tab"]') ? $(e.dataset.page) : e)) });
    }
    return out;
  }
  /** Every word that is typed has to fit somewhere; the name counts most, then the other words, then the explanation. */
  function look(text) {
    const q = words(text); if (!q.length) return []; const fits = (list, w) => (list.includes(w) ? 1 : list.some((x) => x.startsWith(w)) ? 0.8 : w.length > 3 && list.some((x) => x.length > 3 && (x.includes(w) || w.startsWith(x))) ? 0.4 : 0);
    return all().map((x, i) => { let sum = 0; for (const w of q) { const n = Math.max(10 * fits(x.a, w), 7 * fits(x.b, w), 3 * fits(x.c, w), 2 * fits(x.d, w)); if (!n && !/^(?:the|a|an|my|me|your|to|of|for|in|on|it|its|is|be|are|how|do|does|i|you|can|with|and|or|when|where|what|please|so|make|let|set|setting|settings|change|use|want)$/.test(w)) return null; sum += n; } return { ...x, i, sum }; }).filter((x) => x && x.sum > 0).sort((a, b) => b.sum - a.sum || a.i - b.i).slice(0, 8);
  }
  const mark = (n) => { at = n; for (const [i, o] of [...box.children].entries()) o.setAttribute('aria-selected', String(i === at)); if (at >= 0) { input.setAttribute('aria-activedescendant', `find-${at}`); box.children[at].scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant'); };
  function draw() {
    const text = input.value.trim(); hits = look(text); const on = !!text; $('page-list').classList.toggle('seeking', on); box.hidden = !hits.length; input.setAttribute('aria-expanded', String(!!hits.length)); $('find-none').hidden = !on || !!hits.length; if (on && !hits.length) $('find-none').textContent = `Nothing fits “${text}”. Try another word.`;
    box.replaceChildren(...hits.map((h, i) => { const o = el('div', { id: `find-${i}`, className: 'hit' }, el('strong', { textContent: h.name }), el('small', { textContent: h.place })); o.setAttribute('role', 'option'); o.addEventListener('click', () => go(h)); return o; })); mark(hits.length ? 0 : -1);
  }
  const clear = () => { input.value = ''; draw(); };
  function go(h) {
    clear(); if (h.tab) { page(h.e.dataset.page); h.e.focus(); refresh(); return; } const p = h.e.closest('[role="tabpanel"], main > section'); page(p.id); refresh(); for (let d = h.e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    const row = h.e.closest('.set, label') || h.e; row.scrollIntoView({ block: 'center' }); if (h.e.matches('h2, h3')) h.e.tabIndex = -1; h.e.focus({ preventScroll: true }); row.classList.add('found'); setTimeout(() => row.classList.remove('found'), 2200);
  }
  input.addEventListener('input', draw); input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) { e.stopPropagation(); clear(); } else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); go(hits[at]); } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && hits.length) { e.preventDefault(); mark((at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); }
  });
  return { look, go, all };
})();
