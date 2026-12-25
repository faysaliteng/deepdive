'use strict';
/**
 * The page of the raw log. It asks for the lines in sight and a few around them, a hundred at a time, and has only the rows in the page that can be seen: so a
 * hundred thousand lines scroll like ten. While the user reads further down, new lines push nothing away; a button tells how many there are.
 */
const rawlog = (() => {
  const PART = 100; const list = $('log-list'); const box = $('log-rows'); const home = $('rawlog'); let parts = new Map(); let nodes = new Map(); let total = 0; let rev = 0; let turn = 0; let open = null; let extra = 0; let high = 34; let asks = false; let first = true; let info = null; let wants = 0;
  const count = (n) => Number(n).toLocaleString(); const lines = (n) => `${count(n)} ${n === 1 ? 'line' : 'lines'}`; const short = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const when = (t) => { const d = new Date(t); const two = (n, w = 2) => String(n).padStart(w, '0'); return `${d.toDateString() === new Date().toDateString() ? '' : `${short(t)} `}${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${two(d.getMilliseconds(), 3)}`; };
  const filter = () => ({ day: $('log-day').value, job: Number($('log-job').value) || 0, text: $('log-text').value, errors: $('log-errors').checked }); const chosen = () => { const f = filter(); return !!(f.day || f.job || f.text.trim() || f.errors); };
  const seen = () => !home.hidden && !document.hidden; const topOf = (i) => i * high + (open && i > open.i ? extra : 0);

  function behind(r) {
    const n = el('div', { className: 'behind' }, el('p', { textContent: r.text }), el('dl', {}, ...[['time', `${new Date(r.t).toLocaleDateString(undefined, { dateStyle: 'full' })}, ${when(r.t).slice(-12)}`], ...r.more].flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])));
    if (r.job && Number($('log-job').value) !== r.job) n.append(el('div', { className: 'row' }, button('Only this job', () => { pick($('log-job'), String(r.job)); $('log-day').value = ''; $('log-text').value = ''; $('log-errors').checked = false; anew(); }))); return n;
  }
  function row(r, i) {
    const took = r.more.find(([k]) => k === 'took'); const b = el('button', { type: 'button', className: 'line' }, el('time', { textContent: when(r.t) }), el('span', { className: 'kind', textContent: r.label }), el('span', { className: 'said', textContent: r.bad && r.more.some(([k]) => k === 'reason') ? `${r.text}: ${r.more.find(([k]) => k === 'reason')[1]}` : r.text }), el('span', { className: 'took', textContent: took ? took[1] : '' }));
    const n = el('div', { className: r.bad ? 'wrong' : '' }, b); n.setAttribute('role', 'listitem'); n.setAttribute('aria-setsize', total); n.setAttribute('aria-posinset', i + 1); b.setAttribute('aria-expanded', 'false'); b.addEventListener('click', () => { open = open && open.id === r.id ? null : { i, id: r.id }; extra = 0; draw(true); const again = nodes.get(i); if (!again) return; again.n.firstChild.focus({ preventScroll: true }); const over = topOf(i) + again.n.offsetHeight - list.scrollTop - list.clientHeight; if (over > 0) list.scrollTop = Math.min(topOf(i), list.scrollTop + over); }); return n;
  }
  /** Puts the rows in sight where they belong, and asks for the parts that are not here yet. */
  function draw(fresh = false) {
    high = parseFloat(getComputedStyle(home).getPropertyValue('--row')) || 34; if (fresh) { for (const x of nodes.values()) x.n.remove(); nodes = new Map(); } const top = list.scrollTop - (open && list.scrollTop > topOf(open.i) + extra ? extra : 0);
    const from = Math.max(0, Math.floor(top / high) - 8 - (open ? Math.ceil(extra / high) : 0)); const to = Math.min(total, Math.ceil((top + list.clientHeight) / high) + 8); const lacking = new Set();
    for (const [i, x] of nodes) if (i < from || i >= to) { if (x.n.contains(document.activeElement)) list.focus({ preventScroll: true }); x.n.remove(); nodes.delete(i); }
    for (let i = from; i < to; i++) { const part = parts.get(Math.floor(i / PART)); const r = part && part[i % PART]; if (!r) { if (!part) lacking.add(Math.floor(i / PART)); continue; } let x = nodes.get(i); if (!x || x.id !== r.id) { if (x) x.n.remove(); x = { id: r.id, n: row(r, i) }; nodes.set(i, x); box.append(x.n); }
      if (open && open.i === i && open.id === r.id && x.n.childNodes.length === 1) { x.n.append(behind(r)); x.n.firstChild.setAttribute('aria-expanded', 'true'); extra = x.n.lastChild.offsetHeight; for (const [k, y] of nodes) y.n.style.top = `${topOf(k)}px`; } x.n.style.top = `${topOf(i)}px`; }
    box.style.height = `${total * high + (open ? extra : 0)}px`; for (const p of lacking) bring(p);
  }
  const under = new Set();
  async function bring(p) { if (under.has(p)) return; under.add(p); const mine = turn; const r = await api.call('log', { ...filter(), from: p * PART, count: PART, of: total, seen: rev }); under.delete(p); if (mine !== turn || !r.ok) return; if (r.rev !== rev) { anew(true); return; } parts.set(p, r.rows); draw(); }
  function pick(select, value) { if (![...select.options].some((o) => o.value === value)) select.append(el('option', { value, textContent: 'This job' })); select.value = value; }
  function options(select, all, items) { if (document.activeElement === select) return; const was = select.value; const want = JSON.stringify(items); if (select.dataset.have === want) return; select.dataset.have = want; select.replaceChildren(el('option', { value: '', textContent: all }), ...items.map(([value, textContent]) => el('option', { value, textContent }))); if (was) pick(select, was); }
  /** What stands around the list: how long it is kept, how much there is, and what went wrong with the file. */
  function around(r) {
    info = r; const off = !r.keep; $('log-about').textContent = off ? 'No log is kept.' : r.sealed ? `It stays encrypted on this computer, and nothing of it is sent anywhere. Each line is deleted by itself after ${r.keep === 1 ? 'a day' : `${r.keep} days`}. Passwords, codes, card numbers and keys that SwoopDive recognises are covered. Pictures and whole pages of your screen are not in it; the names of what it clicked and its answers are.` : 'This copy of SwoopDive cannot keep it encrypted, so it is gone when SwoopDive quits.';
    if (!off && !S.settings.history) $('log-about').textContent += ' Your history is off, so your words and the answers are not in the log.';
    const bad = [r.refused ? 'The system did not give SwoopDive the key for the log. New lines are only in memory until it is started again.' : '', r.trouble && !off ? `${r.trouble}${r.unsaved ? ` The newest ${lines(r.unsaved)} are in memory until it works again.` : ''}` : '', r.damaged ? `${r.damaged === 1 ? 'A damaged part' : `${count(r.damaged)} damaged parts`} of the log cannot be read and ${r.damaged === 1 ? 'is' : 'are'} left out.` : ''].filter(Boolean).join(' '); $('log-bad').textContent = bad; $('log-bad').hidden = !bad;
    $('log-size').textContent = off ? 'Nothing new is written down.' : `${r.lines ? `${lines(r.lines)} since ${new Date(r.oldest).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : 'Nothing yet'}${r.size ? `, ${r.size < 100000 ? 'less than 0.1' : (r.size / 1e6).toFixed(1)} MB` : ''}. There is room for ${Math.round(r.limit / 1e6)} MB; after that the oldest lines go first.`;
    if (!asks && document.activeElement !== $('log-keep')) $('log-keep').value = String(r.keep); $('log-clear').disabled = !r.lines; $('log-save').disabled = !r.lines; options($('log-day'), 'All days', r.days.map((d) => [d.day, `${new Date(`${d.day}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} (${count(d.count)})`])); options($('log-job'), 'All jobs', r.jobs.map((j) => [String(j.id), `${when(j.at).slice(0, -7)} ${j.text}`]));
    const none = !r.total; let n = $('log-none'); if (none && !n) box.append(n = el('p', { id: 'log-none' })); if (n) { if (none) n.textContent = off ? 'No log is kept.' : chosen() ? 'No line fits.' : 'Nothing yet. The next job will be here.'; else n.remove(); } $('log-count').textContent = none ? '' : chosen() ? `${lines(r.total)} of ${count(r.lines)}` : lines(r.total);
  }
  /** From the newest line on. `stay`: at the place where the user is. */
  async function anew(stay = false) {
    const mine = ++turn; const r = await api.call('log', { ...filter(), from: 0, count: PART }); if (mine !== turn) return; if (!r.ok) { $('log-bad').textContent = r.error || 'The log cannot be read.'; $('log-bad').hidden = false; return; }
    parts = new Map([[0, r.rows]]); rev = r.rev; total = r.total; open = null; extra = 0; $('log-fresh').hidden = true; if (!stay) list.scrollTop = 0; around(r); draw(true);
  }
  /** Once a second while the page is open. */
  async function tick() {
    if (!seen() || wants) return; if (first) { first = false; await anew(); return; } const top = list.scrollTop < 4 && !open; const mine = turn; wants++; const r = await api.call('log', { ...filter(), from: 0, count: top ? PART : 1, of: top ? 0 : total, seen: rev }).finally(() => { wants--; }); if (mine !== turn || !r || !r.ok) return;
    if (r.rev !== rev) { await anew(true); return; } around(r); if (top) { const was = (parts.get(0) || [])[0]; if (r.total !== total || (r.rows[0] || {}).id !== (was || {}).id) { parts = new Map([[0, r.rows]]); total = r.total; draw(true); } } $('log-fresh').hidden = top || !r.fresh; $('log-fresh').textContent = r.fresh === 1 ? 'Show 1 new line' : `Show ${count(r.fresh)} new lines`;
  }
  const ask = (text, yes, f) => { asks = true; $('log-ask-text').textContent = text; $('log-yes').textContent = yes; $('log-ask').hidden = false; $('log-yes').onclick = async () => { done(); await f(); }; $('log-no').focus(); }; const done = () => { asks = false; $('log-ask').hidden = true; };
  $('log-no').addEventListener('click', () => { done(); $('log-keep').value = String(info ? info.keep : 7); $('log-keep').focus(); });
  $('log-keep').addEventListener('change', async () => {
    done(); const d = Number($('log-keep').value); const c = await api.call('logCuts', { days: d }); const put = async () => { await act('set', { logDays: d }, d ? 'Saved.' : 'No log is kept from now on.'); await anew(); }; if (!c.ok) { note(c.error || 'The log cannot be read.', true); return; } if (!c.count) { await put(); return; }
    ask(d ? `${c.count === c.all ? `All ${lines(c.count)}` : `${lines(c.count)} of ${count(c.all)}`} ${c.count === 1 ? 'is' : 'are'} older than ${d === 1 ? 'a day' : `${d} days`} (from before ${new Date(c.before).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}) and will be deleted now.` : `Without a log, ${c.count === 1 ? 'the one line there is' : `all ${lines(c.count)}`} will be deleted now, and nothing new is written down.`, d ? `Delete ${c.count === 1 ? 'it' : 'them'}` : 'Delete all and keep no log', put);
  });
  $('log-clear').addEventListener('click', async () => { done(); $('log-clear').disabled = true; const r = await api.call('clearLog'); note(r.ok ? 'Log cleared.' : r.error, !r.ok); await anew(); });
  $('log-save').addEventListener('click', async () => { const b = $('log-save'); b.disabled = true; const r = await api.call('saveLog', { ...($('log-what').value === 'shown' ? filter() : {}), as: $('log-as').value }); b.disabled = false; if (r.no) return; note(r.ok ? `${lines(r.lines)} saved in ${r.name}. The file is not encrypted.` : r.error, !r.ok); });
  let later = 0; $('log-text').addEventListener('input', () => { clearTimeout(later); later = setTimeout(anew, 180); }); for (const id of ['log-day', 'log-job', 'log-errors']) $(id).addEventListener('change', () => { if (id === 'log-day' && $('log-job').value) $('log-job').value = ''; anew(); }); $('log-fresh').addEventListener('click', () => anew());
  let frame = 0; const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); }; list.tabIndex = -1; list.addEventListener('scroll', soon); new ResizeObserver(() => { if (!home.hidden) { if (open) { const x = nodes.get(open.i); if (x && x.n.childNodes[1]) extra = x.n.childNodes[1].offsetHeight; } soon(); } }).observe(list);
  list.addEventListener('keydown', (e) => { const way = { ArrowDown: 1, ArrowUp: -1 }[e.key]; const now = [...nodes].find(([, x]) => x.n.firstChild === document.activeElement); if (!way || !now) return; e.preventDefault(); const to = Math.max(0, Math.min(total - 1, now[0] + way)); const y = topOf(to); if (y < list.scrollTop) list.scrollTop = y; else if (y + high > list.scrollTop + list.clientHeight) list.scrollTop = y + high - list.clientHeight; draw(); const x = nodes.get(to); if (x) x.n.firstChild.focus({ preventScroll: true }); });
  new MutationObserver(() => { if (home.hidden) { done(); return; } first = true; tick(); }).observe(home, { attributes: true, attributeFilter: ['hidden'] }); setInterval(tick, 1000); return { anew };
})();
