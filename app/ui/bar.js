'use strict';
const $ = (id) => document.getElementById(id); const api = window.deepdive;
const say = (t, bad) => { $('s').textContent = t; $('s').className = bad ? 'bad' : 'soft'; };
const busy = (on) => { $('stop').hidden = !on; $('t').disabled = on; };
$('f').addEventListener('submit', async (e) => { e.preventDefault(); const task = $('t').value.trim(); if (!task) return; const r = await api.call('run', { task }); if (!r.ok) say(r.error, true); else $('t').value = ''; });
$('stop').addEventListener('click', () => api.call('stop'));
$('open').addEventListener('click', () => api.call('window'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.call('hide'); });
api.on(async (e) => {
  if (e.kind === 'bar') { const s = await api.call('state'); busy(!!s.busy); say(s.busy ? `Working: ${s.busy.task}` : 'Enter starts. Esc closes.'); $('t').focus(); } else if (e.kind === 'started') { busy(true); say(`Working: ${e.task}`); } else if (e.kind === 'ended') say(e.message || e.status, e.status !== 'done'); else if (e.kind === 'idle') busy(false);
});
