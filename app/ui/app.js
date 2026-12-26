'use strict';
const $ = (id) => document.getElementById(id); const api = window.swoopdive;
for (const [k, v] of new URLSearchParams(location.search)) if (/^(?:mac|win32|linux|clear|solid)$/.test(v) && ['os', 'glass'].includes(k)) document.documentElement.classList.add(v); // which system it is, and whether the system blurs what is behind the window
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null && k !== '')); return n; };
/** Words of the user, of a page or of an app: a line of their own that runs the way they are written. `apart`: inside of another line. */
const asWritten = (text, tag = 'span', ...kids) => { const n = el(tag, { className: 'as-written' }, text, ...kids); n.dir = 'auto'; return n; }; /** The buttons of a line in a list: they stay together. */ const does = (...b) => el('span', { className: 'does' }, ...b); const apart = (text) => `\u2068${text}\u2069`;
const NAMES = { openai: 'OpenAI', gemini: 'Google Gemini' }; const CLAUDE = 'Claude Code (no key)';
const NOTES = document.documentElement.classList.contains('linux') ? 'Text Editor' : 'Notes'; // no desktop for Linux has a program called Notes
const EXAMPLES = ['open Calculator, type 12*34, press return', 'scroll down', 'press page down', `open ${NOTES}, wait 1 s, type "Hello"`]; if (NOTES !== 'Notes') { $('task').placeholder = `Open ${NOTES} and write a shopping list with milk and eggs`; $('app').placeholder = NOTES; }
const TALK = 'Click and talk, or hold while you talk'; const MB = (n) => `${Math.round(n / 1e6)} MB`;
const HOWS = { approvals: { task: 'It works without asking. It only stops for 3 seconds before paying, or before deleting what you never named.', ask: 'You say yes or no: once for each app, until SwoopDive is closed, and every time before a risky step. This counts for Claude too when it uses SwoopDive; restart Claude after a change.' }, sends: { ask: 'It prepares everything, reads it back to you, and waits for your yes before it sends, posts, orders or pays. When Claude or another program uses SwoopDive, what you tell that program decides.', auto: 'One command does everything, sending and buying what you ordered included. On the page Wallet you choose whether it asks before paying.' }, mode: { background: 'A job of the AI works in its app behind your window, where that app allows it. This does not count for simple commands like “click Send” or “scroll down”: they work in the window in front of you. Nor does it count when Claude or another program uses SwoopDive.' }, awake: { job: 'The screen stays on until the job is done. A laptop with its lid closed sleeps all the same.', open: 'The screen stays on the whole time, so anybody who comes by can use this computer, and a battery runs down faster. A laptop with its lid closed sleeps all the same.', off: 'When the computer falls asleep, a job stands still. Standby, the emergency mode and plans still keep it awake while they need it.' } };
const KEYS = ['shortcut', 'pauseKey', 'windowKey']; let S = null; let t0 = 0; let noteTimer = 0;

function note(text, bad = false) { $('note').textContent = text; $('note').className = bad ? 'bad' : ''; $('note').hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $('note').hidden = true; }, bad ? 9000 : 4000); }
function page(name) {
  for (const s of document.querySelectorAll('main section')) s.hidden = s.id !== name;
  for (const b of document.querySelectorAll('nav button[data-page]')) { if (b.dataset.page === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  if (name !== 'wallet') wallet.leave(); document.querySelector('main').scrollTop = 0; const now = document.querySelector('nav [aria-current]').textContent; $('pages').textContent = now; $('pages').setAttribute('aria-label', `Pages. This one: ${now}`); pages(false);
}
/** In a narrow window the pages are a list that opens; in a wide one it always stands there. */
const pages = (on) => $('pages').setAttribute('aria-expanded', String(on));
const link = (text, f) => { const b = el('button', { type: 'button', className: 'link', textContent: text }); b.addEventListener('click', f); return b; };
const button = (text, f, cls = '') => { const b = el('button', { type: 'button', textContent: text, className: cls }); b.addEventListener('click', f); return b; };
const took = (ms) => (ms < 1000 ? `${ms} ms` : ms < 90000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 60000)} min`);
const WORDS = { done: 'Done', stopped: 'Stopped', failed: 'Not done', denied: 'Not allowed', handover: 'Your turn', asked: 'It has a question', max_turns: 'Out of time' };

const card = (name, about, using, ...rest) => el('div', { className: 'card' }, el('div', { className: 'row' }, el('strong', { textContent: name }), el('span', { className: 'soft', textContent: about }), el('span', { className: 'grow' }), el('span', { className: 'good', textContent: using ? 'In use' : '' })), ...rest);
async function trial(b, op, payload, name) { b.disabled = true; b.textContent = 'Testing…'; const r = await api.call(op, payload); b.disabled = false; b.textContent = 'Test'; note(r.ok ? `${name} answered in ${took(r.ms)}.` : r.error, !r.ok); }
async function refresh() { S = await api.call('state'); draw(); absent.refresh(); skills.draw(S); schedule.refresh(); wallet.draw(S); updates.refresh(); }
async function act(op, payload, good) { const r = await api.call(op, payload); if (r && r.ok === false && r.error) note(r.error, true); else if (good) note(good); await refresh(); return r; }

// Every model of a service, to choose from. A list is asked for when it is opened, and kept while the window is open.
const LISTS = new Map(); const entry = (m, on) => ({ ...m, on, about: m.sees === false ? 'sees no pictures' : '' });
async function modelsOf(key, payload) { let l = LISTS.get(key); if (!l || Date.now() - l.at > 600000) { const r = await api.call('serviceModels', payload); if (!r.ok) throw new Error(r.error); l = { at: Date.now(), models: r.models }; LISTS.set(key, l); } return l.models; }
/** Puts a model to work: it is tried first, and the one before stays when it does not answer. */
async function employ(x, model, p) {
  p.busy('Testing…'); const r = await api.call(x.model === model ? 'useService' : 'saveService', { id: x.id, model }); p.busy('');
  note(r.ok ? (r.ms ? `${model} answered in ${took(r.ms)}. It is in use.${r.sees === false ? ' It sees no pictures: it works from the words on the screen.' : ''}` : `${model} is in use.`) : `${model} is not in use. ${r.error}`, !r.ok); await refresh();
}
function modelOf(x, using) { const p = picker({ label: 'Model', load: async () => ({ groups: [{ items: (await modelsOf(x.id, { id: x.id })).map((m) => entry(m, using && m.id === x.model)) }] }), pick: (m) => employ(x, m.id, p) }); p.set(x.model); return p; }
/** The other command-line programs of this computer, each with the plan the user has there. */
const PLANS = { codex: ['your ChatGPT plan', 'OpenAI'], grok: ['your Grok plan', 'xAI'], copilot: ['your GitHub Copilot plan', 'GitHub'], cursor: ['your Cursor plan', 'Cursor'], kimi: ['your Kimi plan', 'Moonshot AI'], opencode: ['the accounts you have set up there', 'the service of the model'] };
async function plansModels(id) { const k = `plan:${id}`; let l = LISTS.get(k); if (!l || Date.now() - l.at > 600000) { const r = await api.call('planModels', { id }); if (!r.ok) throw new Error(r.error); l = { at: Date.now(), models: r.models }; LISTS.set(k, l); } return l.models; }
async function hire(id, m, p) { if (p) p.busy('Testing…'); else note('Testing…'); const r = await api.call('usePlan', m ? { id, model: m.id, sees: m.sees } : { id }); if (p) p.busy(''); note(r.ok ? `${m && m.id ? m.id : r.name} answered in ${took(r.ms)}. It is in use.` : `It is not in use. ${r.error}`, !r.ok); await refresh(); }
function planOf(x, using) {
  const [on, to] = PLANS[x.id]; const p = picker({ label: 'Model', hint: 'its own choice', load: async () => ({ groups: [{ items: (await plansModels(x.id)).map((m) => ({ id: m.id, title: m.name === m.id ? undefined : m.name, sees: m.sees, on: using && (x.model ? m.id === x.model : m.own), about: m.sees === false ? 'sees no pictures' : m.own ? 'its own choice' : '' })) }] }), pick: (m) => hire(x.id, { id: m.id, sees: m.sees !== false }, p) }); p.set(x.model);
  const quick = el('input', { type: 'checkbox', checked: S.settings.planFast === true }); quick.setAttribute('aria-describedby', 'quick-say'); quick.addEventListener('change', () => act('set', { planFast: quick.checked }));
  return card(x.name, `on ${on}`, using, p.node, x.id === 'codex' && using ? el('label', { className: 'tick' }, quick, ' Quicker answers') : '', x.id === 'codex' && using ? el('p', { className: 'soft', id: 'quick-say', textContent: 'Codex\'s own “fast” speed. The same model answers sooner, and your ChatGPT plan is used up faster.' }) : '', el('p', { className: 'soft', textContent: `It is on this computer. Pictures of your screen go to ${to} while a job runs. It only gives the steps: its own tools are off.` }), el('div', { className: 'row' }, using ? '' : button('Use this one', () => hire(x.id), 'main')));
}
/** On the job page: everything that can do the job, every model of every saved service. */
const jobAi = picker({ label: 'AI', hint: 'Choose an AI', free: false,
  load: async () => { const s = S.settings; const own = [...(S.claudeCode ? [{ id: 'claude', title: 'Claude Code', about: 'on your Claude plan', on: S.who === 'claude', use: 'claude' }] : []), ...S.plans.map((x) => ({ id: `plan:${x.id}`, title: x.name, about: `on ${PLANS[x.id][0]}`, on: S.who === 'plan' && s.plan === x.id, plan: x.id })), ...Object.keys(NAMES).filter((b) => S.keys[b].saved).map((b) => ({ id: b, title: NAMES[b], about: 'live video', on: S.who === b, use: b }))];
    const rest = await Promise.all(S.services.map(async (x) => { const using = S.who === 'service' && s.service === x.id; try { return { name: x.name, items: (await modelsOf(x.id, { id: x.id })).map((m) => ({ ...entry(m, using && m.id === x.model), x })) }; } catch (e) { return { name: x.name, error: e.message, items: [{ id: x.model, on: using, x }] }; } }));
    return { groups: [...(own.length ? [{ name: '', items: own }] : []), ...rest] }; },
  pick: (m) => (m.plan ? hire(m.plan, null, jobAi) : m.use ? act('set', { backend: m.use }, `${m.title} is in use.`) : employ(m.x, m.id, jobAi)) });

function draw() {
  const s = S.settings; const has = !!S.who; const missing = S.access.filter((a) => a.needed && !a.on);
  $('version').textContent = S.version ? `Version ${S.version}` : '';
  $('access-dot').hidden = !missing.length;
  // The way in: what is still to do before the first job.
  for (const id of ['nav-claude', 'no-key', 'login-row', 'captcha-row', 'captcha-note']) $(id).hidden = S.shop; $('yes').hidden = S.agreed; $('yes-row').hidden = !S.shop || !S.agreed;
  const ready = has || S.claude.connected; $('first').hidden = !S.agreed || (ready && !missing.length);
  const li = (done, text, go, where) => { const n = el('li', { className: done ? 'done' : '' }, done ? `${text}: done` : ''); if (!done) n.append(link(text, () => page(go)), where || ''); return n; };
  $('first').replaceChildren(el('h3', { textContent: 'Before the first job' }), el('ol', {}, li(ready, S.shop ? 'Add an AI' : 'Add an AI, or use Claude', 'ai', '. Simple commands work without.'), li(!missing.length, 'Turn on access', 'access', missing.length ? `: ${missing.map((a) => a.name).join(' and ')}.` : '')));
  const planned = S.who === 'plan' ? S.plans.find((x) => x.id === s.plan) : null;
  $('who').textContent = planned ? `${planned.name} does the job, on ${PLANS[planned.id][0]}${planned.model ? ` (${planned.model})` : ''}. It sees your whole screen while it runs.` : S.who === 'claude' ? 'Claude Code does the job, on your Claude plan. It sees your whole screen while it runs.' : S.who === 'service' && S.service.own === 'here' ? `${S.service.model} in ${S.service.name} does the job. It runs on this computer, so nothing of your screen leaves it.` : has ? `${S.who === 'service' ? `${S.service.model} at ${S.service.name}` : NAMES[S.who]} does the job and sees your whole screen while it runs.` : !S.agreed ? 'Until you say yes, only simple commands run, without an AI.' : 'No AI yet, and no Claude Code on this computer: only simple commands will run.';
  const mine = S.services.find((x) => x.id === s.service); if (!jobAi.isOpen()) jobAi.set(S.who, planned ? `${planned.name}${planned.model ? ` · ${planned.model}` : ''}` : S.who === 'claude' ? 'Claude Code' : S.who === 'service' && mine ? `${mine.model} · ${mine.name}` : S.who ? `${NAMES[S.who]} (live video)` : '');
  $('job-ai').hidden = !S.claudeCode && !S.plans.length && !S.services.length && !Object.keys(NAMES).some((b) => S.keys[b].saved);
  gifts.show(S.files || {}); $('run').disabled = !!S.busy; $('live').hidden = !S.busy && !$('log').children.length;
  $('stop').hidden = !S.busy; $('steer-form').hidden = !S.busy;
  $('saved-title').hidden = !S.jobs.saved.length;
  $('saved').replaceChildren(...S.jobs.saved.map((j) => el('li', {}, el('div', {}, asWritten(j.name), j.app ? el('small', { textContent: `in ${j.app}` }) : ''), does(button('Start', () => start(j.task, j.app)), button('Edit', () => fill(j)), button('Remove', () => act('unsave', { id: j.id }))))));

  $('key-safe').textContent = S.sealed ? 'A key is kept encrypted on this computer and sent only to its own service.' : S.unsafe || 'This copy of SwoopDive cannot keep a key encrypted, so it forgets it when it quits.';
  $('claude-code').replaceChildren(el('div', { className: 'row' }, el('strong', { textContent: CLAUDE }), el('span', { className: 'grow' }), S.who === 'claude' ? el('span', { className: 'good', textContent: 'In use' }) : S.claudeCode ? button('Use this one', () => act('set', { backend: 'claude' }), 'main') : ''),
    el('p', { className: 'soft', textContent: S.claudeCode ? 'It is on this computer. Jobs run on your Claude plan; pictures of your screen go to Anthropic while a job runs. When an OpenAI or Google account has no credit left, it takes the job over.' : 'It is not on this computer. Install Claude Code and sign in once; then jobs run on your Claude plan, without a key.' }));
  if (!$('plans').contains(document.activeElement)) $('plans').replaceChildren(...S.plans.map((x) => planOf(x, S.who === 'plan' && s.plan === x.id)));
  const live = Object.keys(NAMES).filter((b) => S.keys[b].saved).map((b) => {
    const using = S.who === b; const model = el('input', { value: s.models[b], placeholder: S.defaults[b] }); model.addEventListener('change', () => act('set', { models: { [b]: model.value } }, 'Saved.'));
    return card(NAMES[b], `live video · key ends in ${S.keys[b].end}`, using, el('label', {}, 'Live model ', el('span', { className: 'soft', textContent: '(empty: the usual one)' }), model),
      el('div', { className: 'row' }, using ? '' : button('Use this one', () => act('set', { backend: b }), 'main'), button('Test', (e) => trial(e.target, 'testKey', { backend: b }, NAMES[b])), button('Remove key', () => act('removeKey', { backend: b }, 'The key is removed from this computer.'))));
  });
  const others = S.services.map((x) => {
    const using = S.who === 'service' && s.service === x.id; const about = [x.own === 'here' ? 'on this computer' : x.own === 'cloud' ? 'runs on Ollama’s servers' : x.own === 'near' ? 'in your network' : '', x.key.saved ? `key ends in ${x.key.end}` : 'no key', `${x.format === 'anthropic' ? 'Anthropic' : 'OpenAI'} format`].filter(Boolean).join(' · ');
    return card(x.name, about, using, modelOf(x, using).node, x.sees ? '' : el('p', { className: 'soft', textContent: 'This model does not see pictures. It works from the names and words on the screen, so jobs with drawings, photos or videos are not for it.' }), x.own === 'near' ? el('p', { className: 'soft', textContent: 'The way to this address is not encrypted. Use it only in a network you trust.' }) : '',
      el('div', { className: 'row' }, using ? '' : button('Use this one', () => act('useService', { id: x.id }), 'main'), button('Test', (e) => trial(e.target, 'testService', { id: x.id }, x.name)), button('Remove', () => act('removeService', { id: x.id }, 'The address and its key are removed from this computer.'))));
  });
  if (!$('providers').contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') $('providers').replaceChildren(...live, ...others); // what is being typed there is left alone
  $('ai-title').textContent = live.length || others.length ? 'Add another AI' : 'Add an AI';
  if (!$('ai-chips').childElementCount) chips();
  if (!$('ai-service').options.length) {
    const group = (label, list) => Object.assign(el('optgroup', {}, ...list.map((x) => el('option', { value: x.id, textContent: x.live ? `${x.name} (live video)` : x.name }))), { label }); const cloud = S.catalog.filter((x) => !x.local);
    $('ai-service').append(el('option', { value: '', textContent: 'Choose…' }), group('Sees your screen as live video', cloud.filter((x) => x.live)), group('Any model of', cloud.filter((x) => !x.live)), group('On this computer', S.catalog.filter((x) => x.local)), group('Everything else', [{ id: 'other', name: 'Another address (OpenAI or Anthropic format)' }]));
  }

  const c = S.claude;
  $('claude-state').textContent = c.broken ? 'Claude’s settings file cannot be read, so SwoopDive leaves it alone.' : !c.installed ? 'Claude Desktop is not on this computer.' : c.connected && c.current ? 'Connected. Ask Claude: “Use SwoopDive to open Calculator and add 2 and 3.”' : c.connected ? 'Claude has a different SwoopDive. Connect again to use this one.' : 'Adds SwoopDive to Claude’s tools. Then quit Claude and open it again.';
  $('connect').disabled = !c.installed || !!c.broken || !!c.current; $('disconnect').hidden = !c.connected; $('claude-line').textContent = c.line; $('claude-mac').hidden = S.platform !== 'darwin';

  $('access-list').replaceChildren(...S.access.map((a) => el('li', {}, el('div', {}, a.name, el('small', { textContent: a.why }), mends(a)), a.on ? el('span', { className: 'good', textContent: a.needed ? 'On' : 'Ready' }) : a.how === 'none' ? '' : a.how === 'line' ? does(el('code', { textContent: a.line }), button('Copy', () => act('access', { id: a.id }, 'Copied. Paste it in a terminal.'))) : button('Turn on', () => act('access', { id: a.id }), 'main'))));

  $('history-note').textContent = !s.history ? 'No history is kept.' : S.sealed ? 'Your jobs, kept encrypted on this computer.' : 'Your jobs until SwoopDive quits.';
  $('past').replaceChildren(...S.jobs.past.map((j) => el('li', {}, el('div', {}, asWritten(j.task), el('small', {}, el('span', { className: j.status === 'done' ? 'good' : 'bad', textContent: WORDS[j.status] || j.status }), ` · ${new Date(j.at).toLocaleString()} · ${took(j.ms)}${j.files ? ` · with ${j.files.map((f) => apart(f.name)).join(', ')}` : ''}`), j.message ? asWritten(j.message, 'small') : ''), does(...(j.away ? [] : [button('Again', () => start(j.task, j.app, j.files ? j.at : 0))]), ...(j.facts && j.facts.length ? [button('Save the list', () => act('saveFacts', { at: j.at }, 'Saved.'))] : []), ...(j.away ? [] : [button('Save', () => act('save', j, 'Saved under Job.'))]), button('Delete', () => act('unpast', { at: j.at }))))));
  $('forget').hidden = !S.jobs.past.length; if (document.activeElement !== $('historyDays')) $('historyDays').value = s.history ? String(s.historyDays) : 'off';
  const { facts, ways } = S.memory; $('memory-on').checked = s.memory; $('known-on').checked = s.knownStart !== false; $('seek-on').checked = s.findSkills !== false; $('known-row').hidden = !s.memory; $('remember-form').hidden = !s.memory; $('memory-note').textContent = `${S.sealed ? 'It is kept encrypted on this computer' : 'This copy cannot keep it encrypted, so it is gone when SwoopDive quits'}. What fits a job goes to the AI that does it. Passwords are never kept here.${s.memory ? '' : ' It is off now: nothing is added and nothing is used.'}`;
  const known = (title, list) => (list.length ? [el('h2', { textContent: title }), el('ul', { className: 'list' }, ...list.map(([text, small, id]) => el('li', {}, el('div', {}, asWritten(text), small ? el('small', { textContent: small }) : ''), button('Forget', () => act('memory', { action: 'drop', id })))))] : []);
  const on = (at) => new Date(at).toLocaleDateString(); $('memory-list').replaceChildren(...known('About you', facts.filter((f) => !f.app).map((f) => [f.text, `${f.by === 'user' ? 'You said so' : 'From a job'} · ${on(f.at)}`, f.id])), ...known('About your apps', facts.filter((f) => f.app).map((f) => [f.text, `${apart(f.app)} · ${on(f.at)}`, f.id])), ...known('Jobs it knows the way for', ways.map((w) => [w.task, `${w.steps} ${w.steps === 1 ? 'step' : 'steps'}${w.ms ? ` · ${took(w.ms)}` : ''} · ${w.times === 1 ? 'went well once' : `went well ${w.times} times`} · ${on(w.at)}`, w.id])));
  if (!facts.length && !ways.length) $('memory-list').replaceChildren(el('p', { className: 'soft', textContent: 'Nothing yet.' })); $('clear-memory').hidden = !facts.length && !ways.length;

  for (const k of ['approvals', 'mode', 'speed', 'sends', 'awake']) $(k).value = s[k]; $('sends-row').hidden = s.approvals === 'ask'; for (const k of ['approvals', 'sends', 'awake', 'mode']) $(`${k}-how`).textContent = HOWS[k][s[k]] || ''; $('mode-how').hidden = s.mode !== 'background'; $('sends-how').hidden = s.approvals === 'ask'; glow();
  for (const k of KEYS) $(k).value = pretty(s[k]); $('key-settings').textContent = pretty('CommandOrControl+,'); $('show-box').checked = s.box; $('box-stays').checked = s.boxStays; $('bar-fades').checked = s.barFades; $('bar-fades').disabled = !s.boxStays; $('openAtLogin').checked = s.openAtLogin; $('captcha').checked = s.captcha; $('hide-managers').checked = s.hideManagers !== false; $('system-questions').checked = s.systemQuestions !== false;
  $('logins-note').textContent = `When you have it open an account, SwoopDive makes a strong password and types it only on that site. ${S.platform === 'darwin' ? 'They are kept in your Mac’s Keychain' : S.platform === 'linux' ? 'They are kept in the keyring of your desktop' : 'They are kept sealed for your Windows user'}; the AI never sees them.`;
  $('logins').replaceChildren(...S.logins.map((l) => el('li', {}, el('div', {}, asWritten(l.site.replace(/^app /, '')), el('small', { textContent: `${l.old ? `${l.user.replace(/\.before-.*$/, '')} · the password before the newest` : l.user} · ${new Date(l.at).toLocaleDateString()}` })), does(button('Copy password', () => act('copyLogin', { site: l.site, user: l.user }, 'Copied. The clipboard is cleared after a minute.')), sure('Remove', 'Remove for good?', () => act('dropLogin', { site: l.site, user: l.user }, 'The password is removed from this computer.'))))));
  drawVoice(s, S.voice);
}
/** The ring around the sign, as on the bar. */
let aloud = false; let ear = {};
function glow() { const on = { talks: aloud, hears: !aloud && !!ear.listening && !!ear.hearing, listens: !aloud && !!ear.listening && !ear.hearing, busy: !aloud && !ear.listening && !!(S && S.busy), ears: !!(S && S.voice && S.voice.handsFree) }; for (const k of Object.keys(on)) $('brand').classList.toggle(k, on[k]); }
/** The speech model for the languages this computer is set to: the first of them that is not among the languages of "Quick" decides. */
function suits(models, tongues) {
  const quick = models.find((m) => m.id === 'quick'); const precise = models.find((m) => m.id === 'precise'); if (!quick || !precise) return null;
  for (const t of tongues || []) { const [base] = String(t).split('-'); const l = { no: 'nb', nn: 'nb', tl: 'fil', iw: 'he', in: 'id' }[base] || base; if (!l || quick.languages.includes(l)) continue; return { language: l, id: precise.languages.includes(l) ? 'precise' : 'world' }; }
  return null;
}
/** What cannot be undone takes a second click. */
const twice = (b, again, f) => () => { if (b.dataset.sure) { delete b.dataset.sure; f(); } else { const text = b.textContent; b.dataset.sure = '1'; b.textContent = again; setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 4000); } };
function sure(text, again, f) { const b = button(text, () => {}); b.addEventListener('click', twice(b, again, f)); return b; }
function drawVoice(s, v) {
  if (!v) return;
  $('talk').hidden = !v.usable; $('mic-on').hidden = !v.handsFree; const any = v.models.some((m) => m.has);
  $('voice-options').hidden = !any; $('voice').checked = s.voice; $('voiceAuto').value = s.voiceAuto ? 'yes' : 'no'; $('voiceStay').checked = s.voiceStay; $('voiceWake').checked = s.voiceWake; $('voiceWake').disabled = !v.usable;
  $('mic-on-text').textContent = `Microphone on. Say “Hey ${s.callName}”.`; $('voice-wake-text').textContent = `Always on standby: answer when I say “Hey ${s.callName}”`; if (document.activeElement !== $('callName')) $('callName').value = s.callName; $('voiceOnly').checked = s.voiceOnly && v.knowsMe; $('teach').textContent = v.knowsMe ? 'Teach it again' : 'Teach it my voice'; $('teach').disabled = !v.usable || !!v.teaching; $('forget-voice').hidden = !v.knowsMe; if (!v.teaching) $('teach-box').hidden = true;
  const how = s.callName === 'SwoopDive' ? '' : !v.hearsName ? (v.getting && v.getting.id === 'spot' ? `The small part that hears “${s.callName}” is being downloaded.` : `The small part that hears “${s.callName}” well (33 MB) is not here yet. It is fetched the next time SwoopDive starts with an internet connection.`) : !s.voiceWake ? 'Tick “Always on standby” above, then call it.' : `Now say “Hey ${s.callName}”: the bar comes up and listens.`; if ($('name-how').textContent !== how) $('name-how').textContent = how;
  $('voice-how').textContent = s.shortcut ? `Hold ${pretty(s.shortcut)} and talk, or press it once and stop talking when you are done. Say “stop” to stop a job.` : 'Hold the microphone button and talk, or click it once and stop talking when you are done. Say “stop” to stop a job.';
  $('voice-language').hidden = s.voiceModel !== 'precise';
  if (!$('voiceLanguage').options.length) { const name = new Intl.DisplayNames(['en'], { type: 'language' }); $('voiceLanguage').append(...v.languages.map((l) => el('option', { value: l, textContent: l ? name.of(l) : 'Find out by itself' }))); }
  $('voiceLanguage').value = s.voiceLanguage;
  const best = suits(v.models, S.tongues); const named = best ? new Intl.DisplayNames(['en'], { type: 'language' }).of(best.language) : ''; const title = (id) => (v.models.find((m) => m.id === id) || {}).name || '';
  $('voice-which').textContent = `${best ? `This computer also uses ${named}: take ${title(best.id)} for it. ` : ''}For Hindi and Bengali take Precise, and then choose yours under “Language you speak”. For a language that neither Quick nor Precise knows, take Worldwide.`;
  const load = async (m) => { getting({ id: m.id, part: 0 }); const r = await api.call('getModel', { id: m.id }); if (r.ok) note('Voice is on.'); else if (r.error) note(r.error, true); refresh(); };
  $('voice-models').replaceChildren(...v.models.map((m) => el('li', {}, el('div', {}, m.name, best && best.id === m.id ? el('span', { className: 'tag', textContent: `For ${named}` }) : '', el('small', { textContent: `${m.about} ${m.has ? `Uses ${(m.disk / 1e9).toFixed(1)} GB of disk.` : `Download: ${MB(m.bytes)}.`}` })),
    m.has && s.voiceModel === m.id ? el('span', { className: 'good', textContent: 'In use' }) : '', m.has && s.voiceModel !== m.id ? button('Use this one', () => act('set', { voiceModel: m.id, voice: true })) : '',
    m.has ? button('Remove', () => act('dropModel', { id: m.id }, 'Removed.')) : Object.assign(button(any ? `Download (${MB(m.bytes)})` : `Turn on voice (${MB(m.bytes)})`, () => load(m), !any && m.id === 'quick' ? 'main' : ''), { disabled: !!v.getting }))));
  $('voice-credit').textContent = `Speech models: ${v.models.map((m) => m.credit).join('. ')}. Speech engine: sherpa-onnx, Apache 2.0. Voice detection: Silero VAD, MIT. Telling voices apart: CAM++ by 3D-Speaker, Apache 2.0. Hearing your own name for it: keyword spotter by the k2-fsa project, Apache 2.0.`;
  drawTalk(s, v);
  getting(v.getting);
}
/** The voice it talks back with. */
function drawTalk(s, v) {
  const n = v.natural; const here = !!(n && n.has); $('talks').value = s.talks; $('talks-more').hidden = s.talks === 'off' && !here; $('talk-get').hidden = !n || here; $('talk-drop').hidden = !here;
  const list = [...(here ? ['Female', 'Male'].map((sex) => Object.assign(el('optgroup', {}, ...n.voices.filter((x) => x.sex === sex).map((x) => el('option', { value: x.id, textContent: `${x.name}, ${x.sex.toLowerCase()}: ${x.about}` }))), { label: sex })) : []), el('option', { value: 'system', textContent: 'The computer’s own voice' })];
  $('talkVoice').replaceChildren(...list); $('talkVoice').value = here ? s.talkVoice : 'system'; $('talkTone').value = s.talkTone; $('talkSpeed').value = String(s.talkSpeed);
  $('talk-credit').textContent = n ? `${n.credit}.` : ''; if (n) { $('talk-licence').href = n.licence; $('talk-load').textContent = `Agree and download (${MB(n.bytes)})`; $('talk-load').disabled = !!v.getting; }
}
/** It learns the user's voice: one sentence after the other to read aloud. */
function lesson(e) {
  $('teach-box').hidden = !!e.ended; if (e.ended) { if (e.ok) note(`It knows your voice now, and answers to “Hey ${S.settings.callName}”.`); else if (e.error) note(e.error, true); refresh(); return; }
  $('teach-at').textContent = `Sentence ${e.at} of ${e.of}. Read it aloud, the way you always talk:`; $('teach-text').textContent = `“${e.text}”`; $('teach-why').hidden = !e.why; $('teach-why').textContent = e.why || ''; $('teach').disabled = true; $('teach-box').scrollIntoView({ block: 'nearest' });
}
async function teach() { $('teach').disabled = true; const r = await api.call('teach'); if (!r.ok) { if (r.error) note(r.error, true); refresh(); } }
function getting(g) {
  const home = $(g && g.id === 'talk' ? 'talk-get' : 'voice-get-home'); if ($('voice-get').parentNode !== home) home.append($('voice-get')); $('voice-get').hidden = !g; if (!g) return; if (g.id === 'talk') $('talk-load').disabled = true; // next to the button that started it
  $('voice-get-bar').value = g.part; const t = g.part < 0.8 ? `Downloading${g.id === 'spot' ? ' what hears your own name' : g.id === 'talk' ? ' the natural voices' : ''}: ${Math.round((g.part / 0.8) * 100)} %` : 'Checked. Unpacking…'; if ($('voice-get-text').textContent !== t) $('voice-get-text').textContent = t;
}
const pretty = (x) => (!x ? 'Off' : S.platform === 'darwin' ? x.replace('CommandOrControl', '⌘').replace('Control', '⌃').replace('Alt', '⌥').replace('Shift', '⇧').replace(/\+/g, ' ') : x.replace('CommandOrControl', 'Ctrl').replace(/\+/g, ' + '));

function fill(j) { page('job'); $('task').value = j.task; $('app').value = j.app || ''; $('task').focus(); }
/** Files dropped on the window, pasted or chosen: the next job takes them along, or the one that is running with the next word to it. */
const gifts = takesFiles({ list: $('files'), note: $('files-note'), plus: $('plus'), call: api.call, pathOf: api.pathOf, said: (r) => { if (r.why || r.error) note(r.why || r.error, true); if (r.ok !== false) { page('job'); (S && S.busy ? $('steer') : $('task')).focus(); } } });
async function start(task, app = '', from = 0) {
  const r = await api.call('run', { task, app, from });
  if (r.said) { note(r.said); if (r.page) page(r.page); refresh(); return; }
  if (!r.ok) { note(r.error, true); if (r.needsKey) page('ai'); if (r.needsAccess) page('access'); if (r.needsYes) page('job'); } else page('job');
}
function line(text, cls = '') { const n = el('li', { className: cls }, el('time', { textContent: t0 ? `${((Date.now() - t0) / 1000).toFixed(1)} s` : '' }), asWritten(text)); $('log').append(n); $('log').scrollTop = 1e6; }
function event(e) {
  if (['standby', 'watch', 'watch_practice'].includes(e.kind)) { absent.event(e); return undefined; }
  if (e.kind === 'schedule') { schedule.event(e); return undefined; }
  if (e.kind === 'updates') return updates.event(e);
  if (e.kind === 'note') return note(e.text, true);
  if (e.kind === 'goto') { page(e.page); return refresh(); }
  if (e.kind === 'mic') return mic(e.on);
  if (['speak', 'sound'].includes(e.kind)) { aloud = true; glow(); } if (e.kind === 'speak') return speak(e); if (e.kind === 'sound') return play(e); if (e.kind === 'hush') { speechSynthesis.cancel(); return silence(); }
  if (e.kind === 'files') return gifts.show(e); if (e.kind === 'sends') return refresh();
  if (e.kind === 'voice') return heard(e);
  if (e.kind === 'voice_teach') return lesson(e);
  if (e.kind === 'voice_get') { if (e.ended) { if (e.id === 'spot' && e.error) note(`What hears your own name could not be downloaded. ${e.error}`, true); refresh(); } else getting(e); return undefined; }
  if (e.kind === 'voice_text' && e.from === 'win') { const box = S && S.busy ? $('steer') : $('task'); box.value = e.text; box.focus(); return undefined; }
  if (e.kind === 'voiceless') { note(e.text); return undefined; }
  if (e.kind === 'noted') { line(`Noted for later: ${e.text}`, 'say'); return undefined; }
  if (e.kind === 'skills' && e.use) line(e.from === 'online' ? `With notes from the internet: ${e.use}` : `By your skill: ${e.use}`, 'say'); if (e.kind === 'skills' && 'seek' in e) line(`Looked on the internet for: ${e.seek}${e.found ? '' : ' (nothing that fits)'}`, 'say'); if (e.kind === 'memory' || e.kind === 'skills') return refresh();
  if (e.kind === 'switched') { if (e.text) line(e.text, 'say'); return undefined; }
  if (e.kind === 'voice_did' && e.from === 'win' && (e.error || e.why)) { $('talk-note').hidden = false; $('talk-note').className = e.error ? 'bad' : 'soft'; $('talk-note').textContent = `I heard: “${e.text}”. ${e.error || e.why}`; }
  if (e.kind === 'voice_did') { if (e.did === 'steer' && e.ok) line(`You: ${e.text}`); if (e.error) { note(e.error, true); if (e.needsKey) page('ai'); if (e.needsAccess) page('access'); if (e.needsYes) page('job'); } return undefined; }
  if (e.kind === 'started') { t0 = Date.now(); $('log').replaceChildren(); $('live-title').textContent = e.files ? `${e.task} (${e.files.join(', ')})` : e.task; line('Started'); } else if (e.kind === 'action') { const t = e.text || e.command; line(e.ok === false ? `${t}: ${e.held ? e.why : `not done${e.why ? `, ${e.why}` : ''}`}` : t); } else if (e.kind === 'say') { line(e.text, 'say'); } else if (e.kind === 'system_asks') line(e.reason, 'say'); else if (e.kind === 'confirm') line(`Asks you: ${e.reason || e.command}`, 'say'); else if (e.kind === 'confirm_pill') line(`In 3 seconds: ${e.reason}. Esc twice stops it.`, 'say'); else if (e.kind === 'paused') { if (!e.still) line(e.dark ? `Paused: ${e.reason}. It goes on when ${e.until}.` : `Paused: ${e.reason}. Let go, and it goes on.`); } else if (e.kind === 'resumed') { line('Goes on'); } else if (e.kind === 'rests') { line(e.on ? 'You paused it' : 'Goes on'); } else if (e.kind === 'live' && e.ok === false) line(e.error, 'bad'); else if (e.kind === 'ended') { line(`${WORDS[e.status] || e.status}: ${e.message || ''}`, e.status === 'done' ? 'good' : 'bad'); }
  if (['started', 'ended', 'idle'].includes(e.kind)) refresh();
  return undefined;
}

// The microphone lives in this window, also for the floating bar. It is open only when the app asks for it.
let sound = null; let stream = null; let wanted = 0;
async function mic(on) {
  const mine = ++wanted; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } if (sound && sound.from) { sound.from.disconnect(); sound.from = null; }
  if (!on) { if (sound) sound.ctx.suspend(); api.call('micClosed'); return; }
  try {
    const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    if (mine !== wanted) { got.getTracks().forEach((t) => t.stop()); return; }
    stream = got; if (!sound) { const ctx = new AudioContext({ sampleRate: 16000 }); await ctx.audioWorklet.addModule('mic-worklet.js'); const node = new AudioWorkletNode(ctx, 'samples', { numberOfOutputs: 0 }); node.port.onmessage = (e) => api.sound(e.data); sound = { ctx, node }; }
    if (mine !== wanted) return;
    await sound.ctx.resume(); sound.from = sound.ctx.createMediaStreamSource(got); sound.from.connect(sound.node);
    got.getAudioTracks()[0].addEventListener('ended', () => { if (mine === wanted) api.call('micFailed', { error: 'The microphone was unplugged.' }); });
  } catch (e) {
    if (mine !== wanted) return;
    const why = e.name === 'NotAllowedError' ? 'SwoopDive may not use the microphone. Turn it on under Access.' : e.name === 'NotFoundError' ? 'This computer has no microphone.' : 'The microphone cannot be opened.';
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } api.call('micFailed', { error: why });
  }
}
/** The system's own voices only: nothing that is read aloud leaves the computer. */
function speak({ text, lang }) {
  const all = speechSynthesis.getVoices(); const kin = lang === 'no' ? ['no', 'nb', 'nn'] : [lang]; const own = all.filter((v) => v.localService && kin.includes(v.lang.toLowerCase().split(/[-_]/)[0]));
  if (all.length && !own.length) { quietAgain(); api.call('speaking', { text: '', none: lang }); return; } // another language's voice would stay silent or spell it out
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.voice = own.find((v) => v.default) || own[0] || null;
  u.onend = u.onerror = () => { if (!speechSynthesis.pending) { quietAgain(); api.call('speaking', { text: '' }); } }; speechSynthesis.speak(u);
}
/** The natural voices come as sound, sentence by sentence, and are played one right after the other. */
let out = null; let until = 0; let playing = [];
function play({ samples, rate, last }) {
  if (!samples || !samples.length) return; if (!out) out = new AudioContext(); out.resume(); const b = out.createBuffer(1, samples.length, rate); b.copyToChannel(samples instanceof Float32Array ? samples : new Float32Array(samples), 0);
  const s = out.createBufferSource(); s.buffer = b; s.connect(out.destination); const at = Math.max(out.currentTime + 0.03, until); s.start(at); until = at + b.duration + 0.12; playing.push(s);
  s.onended = () => { playing = playing.filter((x) => x !== s); if (last && !playing.length) { quietAgain(); api.call('speaking', { text: '' }); setTimeout(() => { if (!playing.length && out) out.suspend(); }, 500); } };
}
const quietAgain = () => { aloud = false; glow(); };
function silence() { quietAgain(); for (const s of playing) { s.onended = null; try { s.stop(); } catch (_) {} } playing = []; until = 0; }
let talking = false;
function heard(e) {
  ear = e; glow();
  const mine = e.listening && e.from === 'win'; $('talk').setAttribute('aria-pressed', String(mine)); $('talk').setAttribute('aria-label', mine ? 'Done talking' : 'Talk'); $('talk').classList.toggle('hears', mine && e.hearing); $('mic-on').hidden = !e.handsFree;
  if (mine && !talking) { page('job'); $('talk').focus(); }
  if ((mine || talking) && e.text) (S && S.busy ? $('steer') : $('task')).value = e.text;
  const t = mine ? (e.ending ? 'One moment…' : e.hearing ? 'Listening. Stop talking to send it.' : 'Opening the microphone…') : e.error || (talking && e.nothing ? `I did not hear any words. ${e.handsFree ? `Say “Hey ${S.settings.callName}” when you want something.` : 'Try again.'}` : talking && e.final ? `I heard: “${e.text}”.` : ''); $('talk-note').hidden = !t; $('talk-note').textContent = t; $('talk-note').className = e.error ? 'bad' : 'soft';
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
navigator.mediaDevices.addEventListener('devicechange', () => api.call('micChanged'));
$('mic-off').addEventListener('click', () => act('set', { voiceWake: false }, 'The microphone is off.'));
$('voice-get-stop').addEventListener('click', () => api.call('stopGet'));
$('callName').addEventListener('change', () => act('set', { callName: $('callName').value }, 'Saved.').then(() => { $('callName').value = S.settings.callName; })); $('teach').addEventListener('click', teach); $('teach-stop').addEventListener('click', () => api.call('stopTeach')); $('forget-voice').addEventListener('click', () => act('forgetVoice', {}, 'Your voice is forgotten. It answers to everybody again.'));
$('voiceOnly').addEventListener('change', () => { if ($('voiceOnly').checked && !S.voice.knowsMe) { $('voiceOnly').checked = false; teach(); } else act('set', { voiceOnly: $('voiceOnly').checked }, 'Saved.'); });
$('voice').addEventListener('change', () => act('set', { voice: $('voice').checked })); $('voiceWake').addEventListener('change', () => act('set', { voiceWake: $('voiceWake').checked })); $('voiceStay').addEventListener('change', () => act('set', { voiceStay: $('voiceStay').checked })); $('voiceAuto').addEventListener('change', () => act('set', { voiceAuto: $('voiceAuto').value === 'yes' }, 'Saved.')); $('voiceLanguage').addEventListener('change', () => act('set', { voiceLanguage: $('voiceLanguage').value }, 'Saved.'));

for (const b of document.querySelectorAll('nav button[data-page]')) b.addEventListener('click', () => { page(b.dataset.page); refresh(); });
$('pages').addEventListener('click', () => pages($('pages').getAttribute('aria-expanded') !== 'true')); document.querySelector('nav').addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('pages').getAttribute('aria-expanded') === 'true') { pages(false); $('pages').focus(); } }); document.addEventListener('pointerdown', (e) => { if (!e.target.closest('nav')) pages(false); });
for (const a of document.querySelectorAll('[data-go]')) a.addEventListener('click', (e) => { e.preventDefault(); page(a.dataset.go); });
$('job-form').addEventListener('submit', (e) => { e.preventDefault(); start($('task').value, $('app').value); });
$('task').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); start($('task').value, $('app').value); } });
$('keep').addEventListener('click', () => act('save', { task: $('task').value, app: $('app').value }, 'Saved.'));
$('stop').addEventListener('click', () => api.call('stop'));
$('steer-form').addEventListener('submit', async (e) => { e.preventDefault(); const text = $('steer').value.trim(); if (!text && $('files').hidden) return; $('steer').value = ''; const r = await api.call('steer', { text }); if (r && r.ok) line(text ? `You: ${text}` : 'It has your file.'); });
$('examples').append(...EXAMPLES.map((x) => button(x, () => fill({ task: x }))));

// One form for every AI: paste a key, or choose a service, or let it look on this computer.
let picked = false; const newModel = picker({ label: 'Model', load: async () => { const r = await api.call('serviceModels', typed()); if (!r.ok) throw new Error(r.error); return { groups: [{ items: r.models.map((m) => entry(m, false)) }] }; }, pick: (m) => newModel.set(m.id) });
$('ai-model').append(newModel.node); $('job-ai').append(jobAi.node); const inCatalog = (id) => S.catalog.find((x) => x.id === id) || null;
/** The fields that belong to the chosen service. */
function choose(id, { url = '', model = null } = {}) {
  $('ai-service').value = id; const x = inCatalog(id); const live = !!(x && x.live); $('ai-more').hidden = !id || live; $('ai-url-row').hidden = id !== 'other' && !(x && x.local);
  $('ai-url').value = url || (x && x.url) || (id === 'other' && !inCatalogUrl($('ai-url').value) ? $('ai-url').value : ''); newModel.forget(); newModel.set(model == null ? (x && x.model) || '' : model);
  $('ai-key').placeholder = x && x.local ? 'None is needed' : 'Paste a key of any AI service'; $('ai-get').hidden = !(x && x.get); if (x && x.get) { $('ai-get').href = x.get; $('ai-get').textContent = x.local ? `Get ${x.name}` : 'Get a key'; }
  $('ai-note').textContent = !id ? '' : live ? 'The test opens a connection and closes it again. Nothing of your screen is sent.' : x && x.local ? 'The model should see pictures; without eyes it works from the words on the screen. In Ollama and LM Studio, give it a context length of 32,000 or more. The test sends a red square.' : 'The model should see pictures; without eyes it works from the words on the screen. The test sends a red square, nothing of your screen.';
}
const inCatalogUrl = (u) => S.catalog.some((x) => x.url && x.url === u);
$('ai-service').addEventListener('change', () => { picked = true; choose($('ai-service').value); });
/** The services by name, to press. The first ones are those most people have; the rest opens on demand. */
let allChips = false; const FIRST = ['openai', 'gemini', 'anthropic', 'openrouter', 'deepseek', 'xai', 'vercel', 'trustedrouter', 'moonshot', 'qwen', 'zai', 'mistral'];
function chips() {
  const list = S.catalog.filter((x) => !x.local && !/-chat$/.test(x.id)); const first = FIRST.map((id) => list.find((x) => x.id === id)).filter(Boolean); const rest = list.filter((x) => !FIRST.includes(x.id));
  $('ai-chips').replaceChildren(...[...first, ...(allChips ? rest : [])].map((x) => button(x.name, () => { picked = true; choose(x.id); window.open(x.get, '_blank', 'noreferrer'); $('ai-key').focus(); })), ...(allChips || !rest.length ? [] : [button(`${rest.length} more`, () => { allChips = true; chips(); })]));
}
$('ai-key').addEventListener('input', async () => {
  const v = $('ai-key').value.trim(); const w = v ? await api.call('whose', { key: v }) : {}; if (v !== $('ai-key').value.trim()) return;
  $('ai-whose').textContent = !v ? 'SwoopDive sees whose key it is.' : !w.id ? 'SwoopDive does not know this kind of key. Choose its service, or type the address.' : w.sure ? `This is a key of ${w.name}.` : `This looks like a key of ${w.name}, but other services make the same kind. Choose the right one.`;
  if (w.id && (w.sure || !picked) && $('ai-service').value !== w.id && !(w.live && $('ai-service').value === `${w.id}-chat`)) choose(w.id);
});
const typed = () => ({ url: $('ai-url').value.trim(), key: $('ai-key').value.trim(), model: newModel.value() });
$('ai-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const id = $('ai-service').value; const x = inCatalog(id); if (!id) { note($('ai-key').value ? 'Choose the service this key is for.' : 'Paste a key, or choose a service.', true); $('ai-service').focus(); return; }
  if (!(x && x.live) && !newModel.value()) { newModel.open(); return; }
  const b = $('ai-save'); b.disabled = true; b.textContent = 'Testing…'; const r = x && x.live ? await api.call('saveKey', { key: $('ai-key').value, backend: id }) : await api.call('saveService', typed()); b.disabled = false; b.textContent = 'Test and save';
  if (r.ok) { $('ai-key').value = ''; $('ai-whose').textContent = 'SwoopDive sees whose key it is.'; $('found').replaceChildren(); picked = false; choose(''); note(`${r.name || NAMES[r.backend]} answered${r.ms ? ` in ${took(r.ms)}` : ''}. It is saved and in use.${r.sees === false ? ' This model does not see pictures: it works from the words on the screen.' : ''}`); } else note(r.error, true);
  await refresh(); if (r.ok) document.querySelector('main').scrollTop = 0;
});
$('find-local').addEventListener('click', async () => {
  const b = $('find-local'); b.disabled = true; b.textContent = 'Looking…'; const r = await api.call('findLocal'); b.disabled = false; b.textContent = 'Find AI on this computer'; const found = (r && r.found) || [];
  if (!found.length) note('No AI server answers on this computer. Start Ollama, LM Studio or another one, switch its server on, then look again.', true);
  $('found').replaceChildren(...found.map((x) => el('li', {}, el('div', {}, x.name, el('small', { textContent: x.models.length ? `${x.models.length === 1 ? '1 model' : `${x.models.length} models`}: ${x.models.slice(0, 4).map((m) => ((x.cloud || []).includes(m) ? `${m} (runs on Ollama’s servers)` : m)).join(', ')}${x.models.length > 4 ? '…' : ''}` : 'It runs, but it has no model that writes text.' })),
    x.models.length ? button('Choose', () => { picked = true; choose(x.id, { url: x.url, model: x.models[0] }); $('ai-model').scrollIntoView({ block: 'center' }); }, 'main') : '')));
});

$('connect').addEventListener('click', () => act('connect', {}, 'Connected. Quit Claude and open it again.')); $('disconnect').addEventListener('click', () => act('disconnect', {}, 'SwoopDive is removed from Claude.'));
$('copy').addEventListener('click', () => { const r = document.createRange(); r.selectNodeContents($('claude-line')); const x = getSelection(); x.removeAllRanges(); x.addRange(r); document.execCommand('copy'); note('Copied.'); });
$('check').addEventListener('click', async () => { $('check').disabled = true; $('check').textContent = 'Checking…'; const list = await api.call('check'); $('check').disabled = false; $('check').textContent = 'Check my computer'; $('check-list').replaceChildren(...(Array.isArray(list) ? list : [{ name: 'Check', ok: false, note: list.error }]).map((c) => el('li', {}, el('div', {}, c.name, el('small', { textContent: [c.note, c.ms != null ? took(c.ms) : ''].filter(Boolean).join(' · ') })), el('span', { className: c.ok ? 'good' : c.soft ? 'soft' : 'bad', textContent: c.ok ? 'Works' : c.soft ? 'Not set' : 'Does not work' })))); refresh(); });
$('forget').addEventListener('click', () => act('forget', {}, 'History cleared.'));
$('historyDays').addEventListener('change', async () => { const v = $('historyDays').value; await act('set', v === 'off' ? { history: false } : { history: true, historyDays: Number(v) }, v === 'off' ? 'New jobs are not kept. What is there stays until you clear it.' : 'Saved.'); });
$('known-on').addEventListener('change', () => act('set', { knownStart: $('known-on').checked }));
$('seek-on').addEventListener('change', () => act('set', { findSkills: $('seek-on').checked }));
$('hide-managers').addEventListener('change', () => act('set', { hideManagers: $('hide-managers').checked }));
$('system-questions').addEventListener('change', () => act('set', { systemQuestions: $('system-questions').checked }));
$('memory-on').addEventListener('change', () => act('set', { memory: $('memory-on').checked }));
$('remember-form').addEventListener('submit', async (e) => { e.preventDefault(); const text = $('remember').value.trim(); if (!text) return; const r = await api.call('memory', { action: 'add', text }); if (r.ok) $('remember').value = ''; note(r.ok ? 'I will remember that.' : r.error, !r.ok); refresh(); });
$('clear-memory').addEventListener('click', twice($('clear-memory'), 'Clear all of it for good?', () => act('memory', { action: 'clear' }, 'The memory is empty.')));
$('reset-row').append(sure('Reset all settings', 'Really reset?', () => act('reset', {}, 'All settings are back to the first day.')), sure('Erase everything', 'Erase all of it for good?', async () => { const r = await act('reset', { all: true }, 'Everything is erased.'); if (r && r.note) note(r.note, true); page('job'); }));
for (const k of ['approvals', 'mode', 'speed', 'sends', 'awake']) $(k).addEventListener('change', () => act('set', { [k]: $(k).value }, 'Saved.'));
$('say-yes').addEventListener('click', () => act('set', { agreed: true }, 'Thank you. You can take it back in Settings.')); $('unyes').addEventListener('click', () => act('set', { agreed: false }, 'Taken back. No AI sees your screen until you say yes again.'));
$('show-box').addEventListener('change', () => act('set', { box: $('show-box').checked })); $('box-stays').addEventListener('change', () => act('set', { boxStays: $('box-stays').checked })); $('bar-fades').addEventListener('change', () => act('set', { barFades: $('bar-fades').checked })); $('openAtLogin').addEventListener('change', () => act('set', { openAtLogin: $('openAtLogin').checked })); $('captcha').addEventListener('change', () => act('set', { captcha: $('captcha').checked }));
for (const field of KEYS) $(field).addEventListener('keydown', (e) => {
  if (e.key === 'Tab') return; e.preventDefault();
  if (e.key === 'Backspace') { act('set', { [field]: '' }, 'The shortcut is off.'); return; }
  const k = e.code === 'Space' ? 'Space' : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d{1,2}$/.test(e.code) ? e.code : '';
  const mac = S.platform === 'darwin'; const mods = [(mac ? e.metaKey : e.ctrlKey) && 'CommandOrControl', mac && e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!k || (!mods.some((m) => m !== 'Shift') && !/^F/.test(k))) return;
  act('set', { [field]: [...mods, k].join('+') }, 'Saved.');
});
// A new voice, speed or way of talking is heard at once.
for (const k of ['talks', 'talkVoice', 'talkTone', 'talkSpeed']) $(k).addEventListener('change', async () => { await act('set', { [k]: k === 'talkSpeed' ? Number($(k).value) : $(k).value }); if (k !== 'talks' && k !== 'talkTone') api.call('sampleVoice'); });
$('sample').addEventListener('click', () => api.call('sampleVoice')); $('talk-drop').addEventListener('click', () => act('dropModel', { id: 'talk' }, 'The natural voices are removed.'));
$('talk-load').addEventListener('click', async () => { getting({ id: 'talk', part: 0 }); const r = await api.call('getModel', { id: 'talk' }); if (r.ok) { note('The natural voices are here.'); api.call('sampleVoice'); } else if (r.error) note(r.error, true); refresh(); });
window.addEventListener('focus', () => { if (document.readyState !== 'loading') refresh(); }); // before that the other scripts are not there yet
window.addEventListener('DOMContentLoaded', () => { api.on(event); page('job'); refresh(); }); // the pages of absent.js are there then; an answer that comes at once would not find them
