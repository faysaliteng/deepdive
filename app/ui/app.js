'use strict';
const $ = (id) => document.getElementById(id); const api = window.deepdive;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null && k !== '')); return n; };
const NAMES = { openai: 'OpenAI', gemini: 'Google Gemini' }; const CLAUDE = 'Claude Code (no key)';
const EXAMPLES = ['open Calculator, type 12*34, press return', 'scroll down', 'press page down', 'open Notes, wait 1 s, type "Hello"'];
const TALK = 'Click and talk, or hold while you talk'; const MB = (n) => `${Math.round(n / 1e6)} MB`;
let S = null; let t0 = 0; let noteTimer = 0;

function note(text, bad = false) { $('note').textContent = text; $('note').className = bad ? 'bad' : ''; $('note').hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $('note').hidden = true; }, bad ? 9000 : 4000); }
function page(name) {
  for (const s of document.querySelectorAll('main section')) s.hidden = s.id !== name;
  for (const b of document.querySelectorAll('nav button[data-page]')) { if (b.dataset.page === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  document.querySelector('main').scrollTop = 0;
}
const link = (text, f) => { const b = el('button', { type: 'button', className: 'link', textContent: text }); b.addEventListener('click', f); return b; };
const button = (text, f, cls = '') => { const b = el('button', { type: 'button', textContent: text, className: cls }); b.addEventListener('click', f); return b; };
const took = (ms) => (ms < 1000 ? `${ms} ms` : ms < 90000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 60000)} min`);
const WORDS = { done: 'Done', stopped: 'Stopped', failed: 'Not done', denied: 'Not allowed', handover: 'Your turn', asked: 'It has a question', max_turns: 'Out of time' };

async function refresh() { S = await api.call('state'); draw(); }
async function act(op, payload, good) { const r = await api.call(op, payload); if (r && r.ok === false && r.error) note(r.error, true); else if (good) note(good); await refresh(); return r; }

function draw() {
  const s = S.settings; const has = !!S.who; const missing = S.access.filter((a) => a.needed && !a.on);
  $('version').textContent = S.version ? `Version ${S.version}` : '';
  $('access-dot').hidden = !missing.length;
  // The way in: what is still to do before the first job.
  const ready = has || S.claude.connected; $('first').hidden = ready && !missing.length;
  const li = (done, text, go, where) => { const n = el('li', { className: done ? 'done' : '' }, done ? `${text}: done` : ''); if (!done) n.append(link(text, () => page(go)), where || ''); return n; };
  $('first').replaceChildren(el('h3', { textContent: 'Before the first job' }), el('ol', {}, li(ready, 'Add a key, or use Claude', 'ai', '. Simple commands work without.'), li(!missing.length, 'Turn on access', 'access', missing.length ? `: ${missing.map((a) => a.name).join(' and ')}.` : '')));
  $('who').textContent = S.who === 'claude' ? 'Claude Code does the job, on your Claude plan. It sees your whole screen while it runs.' : has ? `${S.who === 'service' ? `${S.service.model} at ${S.service.name}` : NAMES[S.who]} does the job and sees your whole screen while it runs.` : 'No key saved, and no Claude Code on this computer: only simple commands will run.';
  $('run').disabled = !!S.busy; $('live').hidden = !S.busy && !$('log').children.length;
  $('stop').hidden = !S.busy; $('steer-form').hidden = !S.busy;
  $('saved-title').hidden = !S.jobs.saved.length;
  $('saved').replaceChildren(...S.jobs.saved.map((j) => el('li', {}, el('div', {}, j.name, j.app ? el('small', { textContent: `in ${j.app}` }) : ''), button('Start', () => start(j.task, j.app)), button('Edit', () => fill(j)), button('Remove', () => act('unsave', { id: j.id })))));

  $('key-safe').textContent = S.sealed ? 'Kept encrypted on this computer, and sent only to that company.' : 'This computer offers no safe place for keys, so the key is forgotten when Deepdive quits.';
  $('claude-code').replaceChildren(el('div', { className: 'row' }, el('strong', { textContent: CLAUDE }), el('span', { className: 'grow' }), S.who === 'claude' ? el('span', { className: 'good', textContent: 'In use' }) : S.claudeCode ? button('Use this one', () => act('set', { backend: 'claude' }), 'main') : ''),
    el('p', { className: 'soft', textContent: S.claudeCode ? 'It is on this computer. Jobs run on your Claude plan; pictures of your screen go to Anthropic while a job runs. When an OpenAI or Google account has no credit left, it takes the job over.' : 'It is not on this computer. Install Claude Code and sign in once; then jobs run on your Claude plan, without a key.' }));
  $('providers').replaceChildren(...Object.keys(NAMES).filter((b) => S.keys[b].saved).map((b) => {
    const using = S.who === b; const model = el('input', { value: s.models[b], placeholder: S.defaults[b] }); model.addEventListener('change', () => act('set', { models: { [b]: model.value } }, 'Saved.'));
    return el('div', { className: 'card' }, el('div', { className: 'row' }, el('strong', { textContent: NAMES[b] }), el('span', { className: 'soft', textContent: `key ends in ${S.keys[b].end}` }), el('span', { className: 'grow' }), el('span', { className: 'good', textContent: using ? 'In use' : '' })),
      el('label', {}, 'Live model ', el('span', { className: 'soft', textContent: '(empty: the usual one)' }), model),
      el('div', { className: 'row' }, using ? '' : button('Use this one', () => act('set', { backend: b }), 'main'), button('Test', async (e) => { e.target.disabled = true; const r = await api.call('testKey', { backend: b }); e.target.disabled = false; note(r.ok ? `${NAMES[b]} answered in ${took(r.ms)}.` : r.error, !r.ok); }), button('Remove key', () => act('removeKey', { backend: b }, 'The key is removed from this computer.'))));
  }));

  // Another AI service: what is being typed in is left alone.
  const v = S.service; const typing = ['service-url', 'service-key', 'service-model'].includes((document.activeElement || {}).id);
  if (!typing && v && !$('service-url').value) { $('service-url').value = s.serviceUrl; $('service-model').value = s.models.service; }
  $('service-key').placeholder = S.keys.service.saved ? `saved, ends in ${S.keys.service.end}` : 'none is needed for a model on this computer';
  $('service-state').textContent = S.who === 'service' ? 'In use' : ''; $('service-use').hidden = !v || S.who === 'service'; $('service-remove').hidden = !v;

  const c = S.claude;
  $('claude-state').textContent = c.broken ? 'Claude’s settings file cannot be read, so Deepdive leaves it alone.' : !c.installed ? 'Claude Desktop is not on this computer.' : c.connected && c.current ? 'Connected. Ask Claude: “Use Deepdive to open Calculator and add 2 and 3.”' : c.connected ? 'Claude has a different Deepdive. Connect again to use this one.' : 'Adds Deepdive to Claude’s tools. Then quit Claude and open it again.';
  $('connect').disabled = !c.installed || !!c.broken || !!c.current; $('disconnect').hidden = !c.connected; $('claude-line').textContent = c.line; $('claude-mac').hidden = S.platform !== 'darwin';

  $('access-list').replaceChildren(...S.access.map((a) => el('li', {}, el('div', {}, a.name, el('small', { textContent: a.why })), a.on ? el('span', { className: 'good', textContent: a.needed ? 'On' : 'Ready' }) : button('Turn on', () => act('access', { id: a.id }), 'main'))));

  $('history-note').textContent = !s.history ? 'History is off in Settings.' : S.sealed ? 'Your last 50 jobs, kept encrypted on this computer.' : 'Your jobs until Deepdive quits.';
  $('past').replaceChildren(...S.jobs.past.map((j) => el('li', {}, el('div', {}, j.task, el('small', {}, el('span', { className: j.status === 'done' ? 'good' : 'bad', textContent: WORDS[j.status] || j.status }), ` · ${new Date(j.at).toLocaleString()} · ${took(j.ms)} · ${j.message}`)), button('Again', () => start(j.task, j.app)), button('Save', () => act('save', j, 'Saved under Job.')))));
  $('forget').hidden = !S.jobs.past.length;

  for (const k of ['approvals', 'mode', 'speed']) $(k).value = s[k];
  $('shortcut').value = pretty(s.shortcut); $('speak').checked = s.speak; $('openAtLogin').checked = s.openAtLogin; $('keep-history').checked = s.history;
  drawVoice(s, S.voice);
}
function drawVoice(s, v) {
  if (!v) return;
  $('talk').hidden = !v.usable; $('mic-on').hidden = !v.handsFree; const any = v.models.some((m) => m.has);
  $('voice-options').hidden = !any; $('voice').checked = s.voice; $('voiceAuto').value = s.voiceAuto ? 'yes' : 'no'; $('voiceWhy').checked = s.voiceWhy; $('voiceStay').checked = s.voiceStay; $('voiceWake').checked = s.voiceWake; $('voiceWake').disabled = !v.usable;
  $('voice-how').textContent = s.shortcut ? `Hold ${pretty(s.shortcut)} and talk, or press it once and stop talking when you are done. Say “stop” to stop a job.` : 'Hold the microphone button and talk, or click it once and stop talking when you are done. Say “stop” to stop a job.';
  $('voice-language').hidden = s.voiceModel !== 'precise';
  if (!$('voiceLanguage').options.length) { const name = new Intl.DisplayNames(['en'], { type: 'language' }); $('voiceLanguage').append(...v.languages.map((l) => el('option', { value: l, textContent: l ? name.of(l) : 'Find out by itself' }))); }
  $('voiceLanguage').value = s.voiceLanguage;
  const load = async (m) => { getting({ id: m.id, part: 0 }); const r = await api.call('getModel', { id: m.id }); if (r.ok) note('Voice is on.'); else if (r.error) note(r.error, true); refresh(); };
  $('voice-models').replaceChildren(...v.models.map((m) => el('li', {}, el('div', {}, m.name, el('small', { textContent: `${m.about} ${m.has ? `Uses ${(m.disk / 1e9).toFixed(1)} GB of disk.` : `Download: ${MB(m.bytes)}.`}` })),
    m.has && s.voiceModel === m.id ? el('span', { className: 'good', textContent: 'In use' }) : '', m.has && s.voiceModel !== m.id ? button('Use this one', () => act('set', { voiceModel: m.id, voice: true })) : '',
    m.has ? button('Remove', () => act('dropModel', { id: m.id }, 'Removed.')) : Object.assign(button(any ? `Download (${MB(m.bytes)})` : `Turn on voice (${MB(m.bytes)})`, () => load(m), !any && m.id === 'quick' ? 'main' : ''), { disabled: !!v.getting }))));
  $('voice-credit').textContent = `Speech models: ${v.models.map((m) => m.credit).join('. ')}. Speech engine: sherpa-onnx, Apache 2.0. Voice detection: Silero VAD, MIT.`;
  getting(v.getting);
}
function getting(g) {
  $('voice-get').hidden = !g; if (!g) return;
  $('voice-get-bar').value = g.part; const t = g.part < 0.8 ? `Downloading: ${Math.round((g.part / 0.8) * 100)} %` : 'Checked. Unpacking…'; if ($('voice-get-text').textContent !== t) $('voice-get-text').textContent = t;
}
const pretty = (x) => (!x ? 'Off' : S.platform === 'darwin' ? x.replace('CommandOrControl', '⌘').replace('Control', '⌃').replace('Alt', '⌥').replace('Shift', '⇧').replace(/\+/g, ' ') : x.replace('CommandOrControl', 'Ctrl').replace(/\+/g, ' + '));

function fill(j) { page('job'); $('task').value = j.task; $('app').value = j.app || ''; $('task').focus(); }
async function start(task, app = '') {
  const r = await api.call('run', { task, app });
  if (!r.ok) { note(r.error, true); if (r.needsKey) page('ai'); if (r.needsAccess) page('access'); } else page('job');
}
function line(text, cls = '') { const n = el('li', { className: cls }, el('time', { textContent: t0 ? `${((Date.now() - t0) / 1000).toFixed(1)} s` : '' }), el('span', { textContent: text })); $('log').append(n); $('log').scrollTop = 1e6; }
function event(e) {
  if (e.kind === 'note') return note(e.text, true);
  if (e.kind === 'mic') return mic(e.on);
  if (e.kind === 'speak') return speak(e); if (e.kind === 'hush') return speechSynthesis.cancel();
  if (e.kind === 'voice') return heard(e);
  if (e.kind === 'voice_get') { if (e.ended) refresh(); else getting(e); return undefined; }
  if (e.kind === 'voice_text' && e.from === 'win') { const box = S && S.busy ? $('steer') : $('task'); box.value = e.text; box.focus(); return undefined; }
  if (e.kind === 'switched') { if (e.text) line(e.text, 'say'); return undefined; }
  if (e.kind === 'voice_did' && e.from === 'win' && (e.error || e.why)) { $('talk-note').hidden = false; $('talk-note').className = e.error ? 'bad' : 'soft'; $('talk-note').textContent = `I heard: “${e.text}”. ${e.error || e.why}`; }
  if (e.kind === 'voice_did') { if (e.did === 'steer' && e.ok) line(`You: ${e.text}`); if (e.error) { note(e.error, true); if (e.needsKey) page('ai'); if (e.needsAccess) page('access'); } return undefined; }
  if (e.kind === 'started') { t0 = Date.now(); $('log').replaceChildren(); $('live-title').textContent = e.task; line('Started'); } else if (e.kind === 'action') line(e.ok === false ? `${e.command}: not done${e.why ? `, ${e.why}` : ''}` : e.command); else if (e.kind === 'say') { line(e.text, 'say'); } else if (e.kind === 'confirm') line(`Asks you: ${e.reason || e.command}`, 'say'); else if (e.kind === 'confirm_pill') line(`In 3 seconds: ${e.reason}. Esc twice stops it.`, 'say'); else if (e.kind === 'paused') { line(`Paused: ${e.reason}`); $('resume').hidden = false; } else if (e.kind === 'resumed') { line('Goes on'); $('resume').hidden = true; } else if (e.kind === 'live' && e.ok === false) line(e.error, 'bad'); else if (e.kind === 'ended') { line(`${WORDS[e.status] || e.status}: ${e.message || ''}`, e.status === 'done' ? 'good' : 'bad'); $('resume').hidden = true; }
  if (['started', 'ended', 'idle'].includes(e.kind)) refresh();
  return undefined;
}

// The microphone lives in this window, also for the small bar. It is open only when the app asks for it.
let sound = null; let stream = null; let wanted = 0;
async function mic(on) {
  const mine = ++wanted; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } if (sound && sound.from) { sound.from.disconnect(); sound.from = null; }
  if (!on) { if (sound) sound.ctx.suspend(); return; }
  try {
    const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    if (mine !== wanted) { got.getTracks().forEach((t) => t.stop()); return; }
    stream = got; if (!sound) { const ctx = new AudioContext({ sampleRate: 16000 }); await ctx.audioWorklet.addModule('mic-worklet.js'); const node = new AudioWorkletNode(ctx, 'samples', { numberOfOutputs: 0 }); node.port.onmessage = (e) => api.sound(e.data); sound = { ctx, node }; }
    if (mine !== wanted) return;
    await sound.ctx.resume(); sound.from = sound.ctx.createMediaStreamSource(got); sound.from.connect(sound.node);
    got.getAudioTracks()[0].addEventListener('ended', () => { if (mine === wanted) api.call('micFailed', { error: 'The microphone was unplugged.' }); });
  } catch (e) {
    if (mine !== wanted) return;
    const why = e.name === 'NotAllowedError' ? 'Deepdive may not use the microphone. Turn it on under Access.' : e.name === 'NotFoundError' ? 'This computer has no microphone.' : 'The microphone cannot be opened.';
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } api.call('micFailed', { error: why });
  }
}
/** The system's own voices only: nothing that is read aloud leaves the computer. */
function speak({ text, lang }) {
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; const own = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang)); u.voice = own.find((v) => v.default) || own[0] || null;
  u.onend = u.onerror = () => { if (!speechSynthesis.pending) api.call('speaking', { text: '' }); }; speechSynthesis.speak(u);
}
let talking = false;
function heard(e) {
  const mine = e.listening && e.from === 'win'; $('talk').setAttribute('aria-pressed', String(mine)); $('talk').setAttribute('aria-label', mine ? 'Done talking' : 'Talk'); $('talk').classList.toggle('hears', mine && e.hearing); $('mic-on').hidden = !e.handsFree;
  if (mine && !talking) { page('job'); $('talk').focus(); }
  if ((mine || talking) && e.text) (S && S.busy ? $('steer') : $('task')).value = e.text;
  const t = mine ? (e.ending ? 'One moment…' : e.hearing ? 'Listening. Stop talking to send it.' : 'Opening the microphone…') : e.error || (talking && e.nothing ? 'I did not hear any words. Try again.' : talking && e.final ? `I heard: “${e.text}”.` : ''); $('talk-note').hidden = !t; $('talk-note').textContent = t; $('talk-note').className = e.error ? 'bad' : 'soft';
  talking = mine; if (e.error) note(e.error, true);
}
/** Click: talk until you stop. Held, with the mouse or the space bar: talk until you let go. */
function talkButton(b) {
  const down = () => api.call('listen', { from: 'win' }); const up = () => api.call('release');
  b.addEventListener('pointerdown', (e) => { if (e.button === 0) { b.setPointerCapture(e.pointerId); down(); } }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (e.repeat) api.call('held'); else down(); }); b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } });
}
talkButton($('talk')); speechSynthesis.getVoices();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && talking) api.call('unlisten'); });
$('mic-off').addEventListener('click', () => act('set', { voiceWake: false }, 'The microphone is off.'));
$('voice-get-stop').addEventListener('click', () => api.call('stopGet'));
$('voice').addEventListener('change', () => act('set', { voice: $('voice').checked })); $('voiceWake').addEventListener('change', () => act('set', { voiceWake: $('voiceWake').checked })); $('voiceWhy').addEventListener('change', () => act('set', { voiceWhy: $('voiceWhy').checked })); $('voiceStay').addEventListener('change', () => act('set', { voiceStay: $('voiceStay').checked })); $('voiceAuto').addEventListener('change', () => act('set', { voiceAuto: $('voiceAuto').value === 'yes' }, 'Saved.')); $('voiceLanguage').addEventListener('change', () => act('set', { voiceLanguage: $('voiceLanguage').value }, 'Saved.'));

for (const b of document.querySelectorAll('nav button[data-page]')) b.addEventListener('click', () => { page(b.dataset.page); refresh(); });
for (const a of document.querySelectorAll('[data-go]')) a.addEventListener('click', (e) => { e.preventDefault(); page(a.dataset.go); });
$('job-form').addEventListener('submit', (e) => { e.preventDefault(); start($('task').value, $('app').value); });
$('task').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); start($('task').value, $('app').value); } });
$('keep').addEventListener('click', () => act('save', { task: $('task').value, app: $('app').value }, 'Saved.'));
$('stop').addEventListener('click', () => api.call('stop')); $('resume').addEventListener('click', () => api.call('resume'));
$('steer-form').addEventListener('submit', async (e) => { e.preventDefault(); const text = $('steer').value.trim(); if (!text) return; $('steer').value = ''; const r = await api.call('steer', { text }); if (r && r.ok) line(`You: ${text}`); });
$('examples').append(...EXAMPLES.map((x) => button(x, () => fill({ task: x }))));

$('key').addEventListener('input', async () => { const v = $('key').value; const w = await api.call('whose', { key: v }); $('key-whose').textContent = !v ? 'Deepdive sees whose key it is.' : w.other ? `This is an ${w.other} key.` : w.backend ? `This is a key from ${NAMES[w.backend]}.` : 'Deepdive does not know this kind of key.'; $('key-which').hidden = !v || !!w.backend || !!w.other; });
$('key-form').addEventListener('submit', async (e) => { e.preventDefault(); $('key-save').disabled = true; $('key-save').textContent = 'Testing…'; const r = await api.call('saveKey', { key: $('key').value, backend: $('key-backend').value }); $('key-save').disabled = false; $('key-save').textContent = 'Test and save'; if (r.ok) { $('key').value = ''; $('key-which').hidden = true; $('key-whose').textContent = 'Deepdive sees whose key it is.'; note(`${NAMES[r.backend]} answered. The key is saved.`); } else note(r.error, true); refresh(); });

const typedService = () => ({ url: $('service-url').value.trim(), key: $('service-key').value.trim(), model: $('service-model').value.trim() });
$('service-list').addEventListener('click', async () => { $('service-list').disabled = true; const r = await api.call('serviceModels', typedService()); $('service-list').disabled = false; if (!r.ok) return note(r.error, true); $('service-models').replaceChildren(...r.models.map((m) => el('option', { value: m }))); if (!r.models.includes($('service-model').value)) $('service-model').value = ''; $('service-model').focus(); note(`${r.models.length} models: choose one in the field Model.`); });
$('service-form').addEventListener('submit', async (e) => { e.preventDefault(); $('service-save').disabled = true; $('service-save').textContent = 'Testing…'; const r = await api.call('saveService', typedService()); $('service-save').disabled = false; $('service-save').textContent = 'Test and save'; if (r.ok) { $('service-key').value = ''; note(`${r.name} sees pictures and answered in ${took(r.ms)}. It is saved and in use.`); } else note(r.error, true); refresh(); });
$('service-use').addEventListener('click', () => act('set', { backend: 'service' })); $('service-remove').addEventListener('click', async () => { for (const id of ['service-url', 'service-key', 'service-model']) $(id).value = ''; await act('removeService', {}, 'The address and the key are removed from this computer.'); });

$('connect').addEventListener('click', () => act('connect', {}, 'Connected. Quit Claude and open it again.')); $('disconnect').addEventListener('click', () => act('disconnect', {}, 'Deepdive is removed from Claude.'));
$('copy').addEventListener('click', () => { const r = document.createRange(); r.selectNodeContents($('claude-line')); const x = getSelection(); x.removeAllRanges(); x.addRange(r); document.execCommand('copy'); note('Copied.'); });
$('check').addEventListener('click', async () => { $('check').disabled = true; $('check').textContent = 'Checking…'; const list = await api.call('check'); $('check').disabled = false; $('check').textContent = 'Check my computer'; $('check-list').replaceChildren(...(Array.isArray(list) ? list : [{ name: 'Check', ok: false, note: list.error }]).map((c) => el('li', {}, el('div', {}, c.name, el('small', { textContent: [c.note, c.ms != null ? took(c.ms) : ''].filter(Boolean).join(' · ') })), el('span', { className: c.ok ? 'good' : c.soft ? 'soft' : 'bad', textContent: c.ok ? 'Works' : c.soft ? 'Not set' : 'Does not work' })))); refresh(); });
$('forget').addEventListener('click', () => act('forget', {}, 'History cleared.'));
for (const k of ['approvals', 'mode', 'speed']) $(k).addEventListener('change', () => act('set', { [k]: $(k).value }, 'Saved.'));
$('speak').addEventListener('change', () => act('set', { speak: $('speak').checked })); $('openAtLogin').addEventListener('change', () => act('set', { openAtLogin: $('openAtLogin').checked })); $('keep-history').addEventListener('change', () => act('set', { history: $('keep-history').checked }));
$('shortcut').addEventListener('keydown', (e) => {
  if (e.key === 'Tab') return; e.preventDefault();
  if (e.key === 'Backspace') { act('set', { shortcut: '' }, 'The shortcut is off.'); return; }
  const k = e.code === 'Space' ? 'Space' : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d{1,2}$/.test(e.code) ? e.code : '';
  const mac = S.platform === 'darwin'; const mods = [(mac ? e.metaKey : e.ctrlKey) && 'CommandOrControl', mac && e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!k || (!mods.some((m) => m !== 'Shift') && !/^F/.test(k))) return;
  act('set', { shortcut: [...mods, k].join('+') }, 'Saved.');
});
window.addEventListener('focus', refresh);
api.on(event); page('job'); refresh();
