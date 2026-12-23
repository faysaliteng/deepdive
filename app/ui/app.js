'use strict';
const $ = (id) => document.getElementById(id); const api = window.deepdive;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null && k !== '')); return n; };
const NAMES = { openai: 'OpenAI', gemini: 'Google Gemini' };
const EXAMPLES = ['open Calculator, type 12*34, press return', 'scroll down', 'press page down', 'open Notes, wait 1 s, type "Hello"'];
let S = null; let t0 = 0; let noteTimer = 0;

function note(text, bad = false) { $('note').textContent = text; $('note').className = bad ? 'bad' : ''; $('note').hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $('note').hidden = true; }, bad ? 9000 : 4000); }
function page(name) {
  for (const s of document.querySelectorAll('main section')) s.hidden = s.id !== name;
  for (const b of document.querySelectorAll('nav button')) { if (b.dataset.page === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  document.querySelector('main').scrollTop = 0;
}
const link = (text, f) => { const b = el('button', { type: 'button', className: 'link', textContent: text }); b.addEventListener('click', f); return b; };
const button = (text, f, cls = '') => { const b = el('button', { type: 'button', textContent: text, className: cls }); b.addEventListener('click', f); return b; };
const took = (ms) => (ms < 1000 ? `${ms} ms` : ms < 90000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 60000)} min`);
const WORDS = { done: 'Done', stopped: 'Stopped', failed: 'Not done', denied: 'Not allowed', handover: 'Your turn', asked: 'It has a question', max_turns: 'Out of time' };

async function refresh() { S = await api.call('state'); draw(); }
async function act(op, payload, good) { const r = await api.call(op, payload); if (r && r.ok === false && r.error) note(r.error, true); else if (good) note(good); await refresh(); return r; }

function draw() {
  const s = S.settings; const has = S.keys[s.backend].saved; const missing = S.access.filter((a) => a.needed && !a.on);
  $('version').textContent = S.version ? `Version ${S.version}` : '';
  $('access-dot').hidden = !missing.length;
  // The way in: what is still to do before the first job.
  const ready = has || S.claude.connected; $('first').hidden = ready && !missing.length;
  const li = (done, text, go, where) => { const n = el('li', { className: done ? 'done' : '' }, done ? `${text}: done` : ''); if (!done) n.append(link(text, () => page(go)), where || ''); return n; };
  $('first').replaceChildren(el('h3', { textContent: 'Before the first job' }), el('ol', {}, li(ready, 'Add a key, or connect Claude', has ? 'ai' : 'ai', '. Simple commands work without.'), li(!missing.length, 'Turn on access', 'access', missing.length ? `: ${missing.map((a) => a.name).join(' and ')}.` : '')));
  $('who').textContent = has ? `${NAMES[s.backend]} does the job and sees your whole screen while it runs.` : 'No key saved: only simple commands will run.';
  $('run').disabled = !!S.busy; $('live').hidden = !S.busy && !$('log').children.length;
  $('stop').hidden = !S.busy; $('steer-form').hidden = !S.busy;
  $('saved-title').hidden = !S.jobs.saved.length;
  $('saved').replaceChildren(...S.jobs.saved.map((j) => el('li', {}, el('div', {}, j.name, j.app ? el('small', { textContent: `in ${j.app}` }) : ''), button('Start', () => start(j.task, j.app)), button('Edit', () => fill(j)), button('Remove', () => act('unsave', { id: j.id })))));

  $('key-safe').textContent = S.sealed ? 'Kept encrypted on this computer, and sent only to that company.' : 'This computer offers no safe place for keys, so the key is forgotten when Deepdive quits.';
  $('providers').replaceChildren(...Object.keys(NAMES).filter((b) => S.keys[b].saved).map((b) => {
    const using = s.backend === b; const model = el('input', { value: s.models[b], placeholder: S.defaults[b] }); model.addEventListener('change', () => act('set', { models: { [b]: model.value } }, 'Saved.'));
    return el('div', { className: 'card' }, el('div', { className: 'row' }, el('strong', { textContent: NAMES[b] }), el('span', { className: 'soft', textContent: `key ends in ${S.keys[b].end}` }), el('span', { className: 'grow' }), el('span', { className: 'good', textContent: using ? 'In use' : '' })),
      el('label', {}, 'Live model ', el('span', { className: 'soft', textContent: '(empty: the usual one)' }), model),
      el('div', { className: 'row' }, using ? '' : button('Use this one', () => act('set', { backend: b }), 'main'), button('Test', async (e) => { e.target.disabled = true; const r = await api.call('testKey', { backend: b }); e.target.disabled = false; note(r.ok ? `${NAMES[b]} answered in ${took(r.ms)}.` : r.error, !r.ok); }), button('Remove key', () => act('removeKey', { backend: b }, 'The key is removed from this computer.'))));
  }));

  const c = S.claude;
  $('claude-state').textContent = c.broken ? 'Claude’s settings file cannot be read, so Deepdive leaves it alone.' : !c.installed ? 'Claude Desktop is not on this computer.' : c.connected && c.current ? 'Connected. Ask Claude: “Use Deepdive to open Calculator and add 2 and 3.”' : c.connected ? 'Claude has a different Deepdive. Connect again to use this one.' : 'Adds Deepdive to Claude’s tools. Then quit Claude and open it again.';
  $('connect').disabled = !c.installed || !!c.broken || !!c.current; $('disconnect').hidden = !c.connected; $('claude-line').textContent = c.line; $('claude-mac').hidden = S.platform !== 'darwin';

  $('access-list').replaceChildren(...S.access.map((a) => el('li', {}, el('div', {}, a.name, el('small', { textContent: a.why })), a.on ? el('span', { className: 'good', textContent: a.needed ? 'On' : 'Ready' }) : button('Turn on', () => act('access', { id: a.id }), 'main'))));

  $('history-note').textContent = !s.history ? 'History is off in Settings.' : S.sealed ? 'Your last 50 jobs, kept encrypted on this computer.' : 'Your jobs until Deepdive quits.';
  $('past').replaceChildren(...S.jobs.past.map((j) => el('li', {}, el('div', {}, j.task, el('small', {}, el('span', { className: j.status === 'done' ? 'good' : 'bad', textContent: WORDS[j.status] || j.status }), ` · ${new Date(j.at).toLocaleString()} · ${took(j.ms)} · ${j.message}`)), button('Again', () => start(j.task, j.app)), button('Save', () => act('save', j, 'Saved under Job.')))));
  $('forget').hidden = !S.jobs.past.length;

  for (const k of ['approvals', 'mode', 'speed']) $(k).value = s[k];
  $('shortcut').value = pretty(s.shortcut); $('speak').checked = s.speak; $('openAtLogin').checked = s.openAtLogin; $('keep-history').checked = s.history;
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
  if (e.kind === 'started') { t0 = Date.now(); $('log').replaceChildren(); $('live-title').textContent = e.task; line('Started'); } else if (e.kind === 'action') line(e.ok === false ? `${e.command}: not done${e.why ? `, ${e.why}` : ''}` : e.command); else if (e.kind === 'say') { line(e.text, 'say'); if (S && S.settings.speak) speechSynthesis.speak(new SpeechSynthesisUtterance(e.text)); } else if (e.kind === 'confirm') line(`Asks you: ${e.reason || e.command}`, 'say'); else if (e.kind === 'confirm_pill') line(`In 3 seconds: ${e.reason}. Esc twice stops it.`, 'say'); else if (e.kind === 'paused') { line(`Paused: ${e.reason}`); $('resume').hidden = false; } else if (e.kind === 'resumed') { line('Goes on'); $('resume').hidden = true; } else if (e.kind === 'live' && e.ok === false) line(e.error, 'bad'); else if (e.kind === 'ended') { line(`${WORDS[e.status] || e.status}: ${e.message || ''}`, e.status === 'done' ? 'good' : 'bad'); $('resume').hidden = true; }
  if (['started', 'ended', 'idle'].includes(e.kind)) refresh();
  return undefined;
}

for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => { page(b.dataset.page); refresh(); });
for (const a of document.querySelectorAll('[data-go]')) a.addEventListener('click', (e) => { e.preventDefault(); page(a.dataset.go); });
$('job-form').addEventListener('submit', (e) => { e.preventDefault(); start($('task').value, $('app').value); });
$('task').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); start($('task').value, $('app').value); } });
$('keep').addEventListener('click', () => act('save', { task: $('task').value, app: $('app').value }, 'Saved.'));
$('stop').addEventListener('click', () => api.call('stop')); $('resume').addEventListener('click', () => api.call('resume'));
$('steer-form').addEventListener('submit', async (e) => { e.preventDefault(); const text = $('steer').value.trim(); if (!text) return; $('steer').value = ''; await api.call('steer', { text }); line(`You: ${text}`); });
$('examples').append(...EXAMPLES.map((x) => button(x, () => fill({ task: x }))));

$('key').addEventListener('input', async () => { const v = $('key').value; const w = await api.call('whose', { key: v }); $('key-whose').textContent = !v ? 'Deepdive sees whose key it is.' : w.other ? `This is an ${w.other} key.` : w.backend ? `This is a key from ${NAMES[w.backend]}.` : 'Deepdive does not know this kind of key.'; $('key-which').hidden = !v || !!w.backend || !!w.other; });
$('key-form').addEventListener('submit', async (e) => { e.preventDefault(); $('key-save').disabled = true; $('key-save').textContent = 'Testing…'; const r = await api.call('saveKey', { key: $('key').value, backend: $('key-backend').value }); $('key-save').disabled = false; $('key-save').textContent = 'Test and save'; if (r.ok) { $('key').value = ''; $('key-which').hidden = true; $('key-whose').textContent = 'Deepdive sees whose key it is.'; note(`${NAMES[r.backend]} answered. The key is saved.`); } else note(r.error, true); refresh(); });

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
