'use strict';
const $ = (id) => document.getElementById(id); const api = window.swoopdive;
const IDLE = 'Enter starts. Esc closes.'; let working = ''; let steers = false; let talking = false; let typed = false; let heard = ''; let last = '';
const say = (t, bad) => { $('s').textContent = t; $('s').className = bad ? 'bad' : 'soft'; };
const busy = (on) => { $('stop').hidden = !on; $('t').disabled = on && !steers; $('t').placeholder = on && steers ? 'Tell it something while it works' : 'What should SwoopDive do?'; };
async function send() {
  const text = $('t').value.trim(); if (!text) return; typed = false;
  if (working && steers) { const r = await api.call('steer', { text }); if (r && r.ok) { $('t').value = ''; say('Told.'); } return; }
  const r = await api.call('run', { task: text }); if (!r.ok) say(r.error, true); else $('t').value = '';
}
$('f').addEventListener('submit', (e) => { e.preventDefault(); if (talking) api.call('done'); else send(); });
$('t').addEventListener('input', () => { typed = true; if (talking) api.call('unlisten'); }); // typing is an answer too
$('stop').addEventListener('click', () => api.call('stop'));
$('open').addEventListener('click', () => api.call('window'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { api.call('hide'); return; } if (talking && e.repeat && !e.target.closest('button')) { e.preventDefault(); api.call('held'); } });
// The keys of the shortcut were pressed before this window was in front; the first one let go ends a held sentence.
document.addEventListener('keyup', (e) => { if (talking && !typed && e.key !== 'Escape') api.call('release'); }); window.addEventListener('blur', () => { if (talking) api.call('release'); });
const down = () => api.call('listen', { from: 'bar' }); const up = () => api.call('release');
$('talk').addEventListener('pointerdown', (e) => { if (e.button === 0) { $('talk').setPointerCapture(e.pointerId); down(); } }); $('talk').addEventListener('pointerup', up); $('talk').addEventListener('pointercancel', up);
$('talk').addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (e.repeat) api.call('held'); else down(); });
/** What was heard always stands there; with a reason when it could not be done. */
const told = (text, why = '') => { heard = text; return `I heard: “${text}”.${why ? ` ${why}` : ''}`; };
function voice(e) {
  const on = e.listening && e.from !== 'win'; const was = talking; talking = on; if (on && !was) typed = false;
  $('talk').setAttribute('aria-pressed', String(on)); $('talk').setAttribute('aria-label', on ? 'Done talking' : 'Talk'); $('talk').classList.toggle('hears', on && e.hearing);
  if ((on || was) && e.text !== undefined && !typed) $('t').value = e.text;
  if (e.error) say(e.error, true); else if (e.next) say(`${last ? `${last} ` : ''}I am listening: what next?`); else if (e.rest) say(`${last ? `${last} ` : ''}${e.handsFree ? 'Say “Hey SwoopDive” to go on.' : 'Click the microphone to go on.'}`); else if (on && last && !e.hearing && !e.ending) { /* the result stays readable until the user speaks */ } else if (on) say(e.ending ? 'One moment…' : e.hearing ? 'Listening. Stop talking to send it.' : 'Opening the microphone…'); else if (was && e.nothing) say(e.handsFree ? 'I am still here: say “Hey SwoopDive” when you want something.' : 'I did not hear any words. Try again.'); else if (was && e.final) say(told(e.text)); else if (was && !e.final) say(working ? `Working: ${working}` : IDLE);
}
api.on(async (e) => {
  if (e.kind === 'bar') {
    const s = await api.call('state'); working = s.busy ? s.busy.task : ''; steers = !!s.busy && !s.busy.quick; $('talk').hidden = !(s.voice && s.voice.usable); busy(!!s.busy);
    if (!talking) say(s.busy ? `Working: ${s.busy.task}` : s.voice && s.voice.handsFree ? 'On standby: say “Hey SwoopDive”, or type here.' : s.voice && s.voice.usable ? `${IDLE} Or click the microphone and talk.` : IDLE); $('t').focus();
  } else if (e.kind === 'started') { last = ''; working = e.task; steers = !e.quick; busy(true); $('t').value = ''; say(`Working: ${e.task}`); } else if (e.kind === 'switched') { steers = true; busy(true); if (e.text) say(e.text); }
  else if (e.kind === 'ended') { const t = [e.message || e.status, e.note].filter(Boolean).join(' '); last = t; say(heard && e.status !== 'done' && e.status !== 'stopped' ? told(heard, t) : t, e.status !== 'done'); } else if (e.kind === 'idle') { working = ''; steers = false; heard = ''; busy(false); } else if (e.kind === 'voice') voice(e);
  else if (e.kind === 'voice_text' && e.from !== 'win') { $('t').value = e.text; $('t').focus(); say('Enter starts it.'); } else if (e.kind === 'voice_did') {
    if (e.error || e.why) { say(told(e.text, e.error || e.why), !!e.error); $('t').value = ''; } else if (e.did === 'steer') { $('t').value = ''; say(`Told: “${e.text}”.`); } else if (e.did === 'stop') { $('t').value = ''; say('Stopped.'); } else if (e.did === 'nothing') { $('t').value = ''; say(told(e.text)); }
  }
});
new ResizeObserver(() => api.call('fit', { height: $('bar').offsetHeight + 28 })).observe($('bar'));
