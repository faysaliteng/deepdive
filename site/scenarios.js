// The jobs of the test: search and filters. What is chosen stands in the address, so that it can be passed on. Without this script the whole list is there.
(() => {
  const form = document.getElementById('sift'); if (!form) return; const jobs = [...document.querySelectorAll('.job')]; const found = form.querySelector('.found'); const none = document.querySelector('.none'); const map = new Map([...document.querySelectorAll('.map a')].map((a) => [a.hash.slice(1), a])); const flips = [...form.querySelectorAll('.flips button')]; const { q, group, lang } = form.elements;
  const plain = (t) => t.normalize('NFC').toLowerCase(); const text = new Map(jobs.map((j) => [j, plain(`${j.id} ${j.textContent}`)])); const on = (b) => b.getAttribute('aria-pressed') === 'true';
  const sift = () => {
    const words = plain(q.value).split(/\s+/).filter(Boolean); let n = 0;
    for (const j of jobs) { const fits = (!group.value || j.dataset.group === group.value) && (!lang.value || j.dataset.lang === lang.value) && flips.every((b) => !on(b) || b.name in j.dataset) && words.every((w) => text.get(j).includes(w)); if (!fits && j.querySelector('video')) j.querySelector('video').pause(); j.hidden = !fits; const a = map.get(j.id); if (a) a.classList.toggle('off', !fits); if (fits) n++; }
    found.textContent = n === jobs.length ? `All ${n} jobs` : `${n} of ${jobs.length} jobs`; none.hidden = n > 0;
  };
  const keep = () => { const p = new URLSearchParams(); if (q.value.trim()) p.set('q', q.value.trim()); if (group.value) p.set('group', group.value); if (lang.value) p.set('lang', lang.value); for (const b of flips) if (on(b)) p.set('only', b.name); const s = p.toString(); try { history.replaceState(null, '', `${location.pathname}${s ? `?${s}` : ''}${location.hash}`); } catch { /* the filters work without it */ } };
  const all = () => { q.value = ''; group.value = ''; lang.value = ''; for (const b of flips) b.setAttribute('aria-pressed', 'false'); };
  const change = () => { sift(); keep(); }; let soon = 0;
  form.addEventListener('submit', (e) => e.preventDefault()); q.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(change, 120); }); group.addEventListener('change', change); lang.addEventListener('change', change);
  for (const b of flips) b.addEventListener('click', () => { const was = on(b); for (const x of flips) x.setAttribute('aria-pressed', String(x === b && !was)); change(); });
  none.querySelector('button').addEventListener('click', () => { all(); change(); q.focus(); });
  // A link to one job always shows it, whatever the filters say.
  const go = () => { const j = document.getElementById(location.hash.slice(1)); if (j && j.hidden) { all(); sift(); keep(); j.scrollIntoView(); } };
  const p = new URLSearchParams(location.search); q.value = p.get('q') || ''; for (const [s, v] of [[group, p.get('group')], [lang, p.get('lang')]]) if (v && [...s.options].some((o) => o.value === v)) s.value = v; for (const b of flips) if (p.get('only') === b.name) b.setAttribute('aria-pressed', 'true');
  form.hidden = false; sift(); go(); addEventListener('hashchange', go);
})();
