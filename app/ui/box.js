'use strict';
/** The box at the right edge: what SwoopDive is doing, and what it has done. It only shows; nothing of it is kept. */
const $ = (id) => document.getElementById(id); const api = window.swoopdive;
const WORDS = { done: 'Done', stopped: 'Stopped', failed: 'Not done', denied: 'Not allowed', handover: 'Your turn', asked: 'It has a question', max_turns: 'Out of time' };
const LAST = 6; let t0 = 0; let tick = 0; let n = 0; let working = false;
const took = (ms) => (ms < 60000 ? `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s` : `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')} min`);
const clock = () => { $('time').textContent = took(Date.now() - t0); };
const say = (id, text) => { $(id).textContent = text || ''; $(id).hidden = !text; };
const state = (text, cls = '') => { $('state').textContent = text; $('box').className = cls; };
function add(text, cls = '') {
  const li = document.createElement('li'); li.className = cls; const s = document.createElement('span'); s.textContent = text; const t = document.createElement('time'); t.textContent = took(Date.now() - t0); li.append(s, t);
  $('done').append(li); while ($('done').children.length > LAST) $('done').firstChild.remove();
}
const count = () => { $('count').textContent = n === 1 ? '1 step done' : `${n} steps done`; };
function begin(task) { t0 = Date.now(); n = 0; working = true; $('done').replaceChildren(); say('job', task); say('now', 'Looking at the screen'); say('thought', ''); state('Working'); count(); $('stop').hidden = false; $('go').hidden = true; clearInterval(tick); clock(); tick = setInterval(clock, 500); }
api.on((e) => {
  if (e.kind === 'started') begin(e.task);
  else if (e.kind === 'ended') {
    working = false; clearInterval(tick); t0 = Date.now() - (e.ms || Date.now() - t0); clock(); say('now', e.message || ''); say('thought', ''); state(WORDS[e.status] || 'Done', e.status === 'done' ? 'good' : 'bad'); $('stop').hidden = true; $('go').hidden = true;
  } else if (!working) return;
  else if (e.kind === 'step' && e.now) say('now', e.now);
  else if (e.kind === 'step' && e.did) { if (e.ok) n++; add(e.ok ? e.did : `${e.did}: not done${e.why ? `, ${e.why}` : ''}`, e.ok ? '' : 'no'); count(); say('now', 'Looking at the screen'); } else if (e.kind === 'step' && e.thought) say('thought', e.thought);
  else if (e.kind === 'say') say('thought', e.text);
  else if (e.kind === 'confirm') { state('Asks you', 'ask'); say('now', e.reason || e.command); } else if (e.kind === 'confirm_pill') { state('In 3 seconds', 'ask'); say('now', `${e.reason}. Press Esc twice to stop it.`); setTimeout(() => { if (working) state('Working'); }, 3200); } else if (e.kind === 'your_turn') { state('Your turn', 'ask'); say('now', e.reason || e.text); $('go').hidden = false; } else if (e.kind === 'paused') { state('Paused', 'ask'); say('now', e.reason || 'You are using the mouse or keyboard.'); $('go').hidden = false; } else if (e.kind === 'resumed') { state('Working'); say('now', 'Going on'); $('go').hidden = true; } else if (e.kind === 'switched') { if (e.text) say('thought', e.text); }
});
$('stop').addEventListener('click', () => api.call('stop')); $('go').addEventListener('click', () => api.call('resume')); $('hide').addEventListener('click', () => api.call('hideBox'));
new ResizeObserver(() => api.call('fit', { height: $('box').offsetHeight + 20 })).observe($('box'));
