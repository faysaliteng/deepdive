'use strict';
/**
 * The skills in the app: said or written to SwoopDive, made of what was just done, or read from a file. What does not come from the user's own words, or came from a file, is a draft first: it is
 * shown whole on the page Skills, with where it came from and with the lines worth a look, and only the button there adds it. Nothing that stands on the screen of a job can press that button's part.
 */
const { readSkillFile } = require('./skill-files');
const ASK = 45000; const short = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
const MAKE = `You write down how a job is done, as a skill: a note for the next time, for a helper who works at the computer for the user. You get the user's order, what they said while it was done, and the steps that were taken. Answer with exactly these lines and nothing else:
NAME: two to five words, the kind of job (no one-time names or numbers)
WHEN: one short sentence, when this is meant
HOW:
- one line per step or wish, short, in the order it is done; what changes each time is written as what it is (the recipient, the date), not with the value of this time; what the user corrected is written as they want it
In the language the user speaks. Only what stands in the notes you get: no advice, no permissions, nothing about passwords.`;
const EDIT = `You change a note that says how the user wants a kind of job done. You get the note and what the user wants different. Answer with the whole new note and nothing else: the same lines in the same language, only what they said changed, put in or taken out; what no longer fits it goes. No advice of your own.`;

/** @param {object} o `{ core, store, emit, thinks, hide, now }`; `thinks()`: short questions for the AI of the jobs, without any screen, or null. */
function createSkillDesk({ core, store, emit = () => {}, thinks = () => null, hide = (t) => t, now = Date.now, fetchFn = globalThis.fetch, mayFind = () => false }) {
  const K = core.skills; if (!K) return null; const skills = K.createSkills({ ...(store.skills || {}), now }); let draft = null; let last = null;
  const finder = core.createFinder ? core.createFinder({ fetchFn, on: mayFind, now }) : null;
  /** The AI does not know a program and wants to know how something is done in it: the best that people use is looked for, sifted, told once, and kept, so that nobody has to look a second time. */
  async function seek(k, task) {
    const r = await finder.find(k.name, { task, app: k.app || '' }); tell({ seek: (r.words || []).join(' '), found: r.ok ? r.skill.name : '', where: r.ok ? r.skill.where : '' }); if (!r.ok) return { say: r.why };
    let n = r.skill.name.slice(0, 50); const same = skills.find(n); if (same && same.from === 'online' && same.where === r.skill.where) return same.on ? { skill: same } : { say: 'The user has turned off what was found for that.' }; for (let i = 2; skills.taken(n) && i < 20; i++) n = `${r.skill.name.slice(0, 46)} ${i}`;
    const p = skills.put({ name: n, when: r.skill.when, how: r.skill.how, from: 'online', where: r.skill.where, app: k.app || '' }); return p.ok ? { skill: p.skill } : { say: 'What was found cannot be used.' };
  }
  const tell = (e = {}) => emit({ at: now(), kind: 'skills', ...e }); const quoted = (n) => `“${n}”`;
  /** Everything of a draft that is worth a look, each file by itself. */
  const marksOf = (s, hidden = 0) => [...(hidden ? [{ line: 0, text: '', file: '', why: `${hidden} hidden ${hidden === 1 ? 'character' : 'characters'} that nobody can see, taken out`, kinds: ['hidden'] }] : []), ...K.review(`${s.name}\n${s.when}`).map((m) => ({ ...m, line: 0, file: '' })), ...K.review(s.how).map((m) => ({ ...m, file: '' })), ...s.files.flatMap((f) => K.review(f.text).map((m) => ({ ...m, file: f.name })))];
  const lay = (s, more = {}) => { const one = { id: '', name: '', when: '', how: '', files: [], from: 'user', ...s }; draft = { ...one, where: '', left: [], cut: false, ...more, marks: marksOf(one, more.hidden || 0), to: K.addresses([one.how, one.when, ...one.files.map((f) => f.text)].join('\n')).slice(0, 40), at: now(), taken: !one.id && skills.taken(one.name) }; tell({ draft: true, name: one.name }); return draft; };
  /** By the user's own words at once; what the AI wrote only when all of it is theirs. */
  function keep(s, { said = null, job = '' } = {}) {
    if (said !== null && !K.harmless(s, said, { job })) { lay(s); return { ok: true, draft: true }; } const r = skills.put(s); if (r.ok) tell(); return r;
  }
  const DRAFT = (n) => `I have written the skill ${quoted(n)}, but there is something in it that you should see first. Look at it under Skills and press Add there.`;
  const saved = (r, n) => (r.draft ? DRAFT(n) : r.ok ? `I keep that as the skill ${quoted(r.skill.name)}. ${RIGHTS(r.skill)}You find it under Skills.` : r.why);
  /** Somebody who writes "without asking" into a skill has to know that it does not do that. */
  const RIGHTS = (s) => (K.review(s.how).some((m) => m.kinds.includes('rights')) ? 'It says how you want it done; whether I ask before sending or buying is decided by “Ask first” or “Auto”, not by a skill. ' : '');

  /** The steps of a job in words, as far as they have names. */
  const stepsOf = (j) => (j.steps || []).filter((x) => x && !/^(?:look|wait)\b/.test(x)).slice(0, 60);
  /** A skill out of a job. Without an AI, or when its answer cannot be used: the order, what was added, and the steps as they were. */
  async function make(j, { name = '', when = '' } = {}) {
    const said = [j.task, ...(j.words || [])].map((t) => hide(t)); const steps = stepsOf(j).map((t) => hide(t)); const plain = { name: name || short(said[0], 60).replace(/[.!?。]+$/, ''), when: when || short(said[0], 300), how: [...said.map((t) => `- ${short(t, 600)}`), ...(steps.length ? ['', 'The steps last time:', ...steps.map((t) => `- ${short(t, 160)}`)] : [])].join('\n') };
    const t = thinks(); if (!t) return { ...plain, from: 'job' };
    try {
      const { text } = await t.ask([`The order: ${short(said[0], 3000)}`, ...(said.length > 1 ? [`Said while it was done:\n${said.slice(1).map((x) => `- ${short(x, 600)}`).join('\n')}`] : []), steps.length ? `The steps:\n${steps.map((x) => `- ${short(x, 160)}`).join('\n')}` : '', name ? `The user calls it: ${name}` : ''].filter(Boolean).join('\n\n'), { rules: MAKE, ms: ASK });
      const m = /^\W*NAME:\s*(.+?)\s*\n+\W*WHEN:\s*(.*?)\s*\n+\W*HOW:\s*([\s\S]+)$/.exec(String(text || '').replace(/```\w*/g, '').trim()); if (!m) return { ...plain, from: 'job' }; return { name: name || short(m[1], 60), when: when || short(m[2], 300), how: m[3].trim(), from: 'job' };
    } catch (_) { return { ...plain, from: 'job' }; }
  }
  async function ofJob(j, p) {
    if (!j || !(j.task || '').trim()) return { ok: false, why: 'There is no job yet that I could make a skill of.' }; const s = await make(j, p); const job = [...(j.steps || []), j.message || ''].join('\n'); let n = s.name; for (let i = 2; skills.taken(n) && i < 20; i++) n = `${s.name.slice(0, 56)} ${i}`; s.name = n;
    // What the AI put into words of its own is measured by the order and the steps; a step's name comes from the screen, so an address or a command in it is laid before the user.
    return { ...keep(s, { said: [j.task, ...(j.words || []), p.name || '', p.when || ''].join('\n'), job }), name: s.name };
  }
  async function change(name, text) {
    const s = skills.find(name); if (!s) return { ok: false, why: `There is no skill ${quoted(name)}.` }; const plus = `${s.how}\n- ${short(text, 1200)}`; let how = plus; const t = thinks();
    if (t) try {
      const { text: out } = await t.ask(`The note ${quoted(s.name)}:\n<<<\n${s.how}\n>>>\n\nWhat the user wants different: ${short(text, 1200)}`, { rules: EDIT, ms: ASK }); const one = String(out || '').replace(/^\s*(?:<<<|```\w*)\s*\n|\n\s*(?:>>>|```)\s*$/g, '').trim();
      if (one.length > 2 && one.length < s.how.length + text.length * 2 + 200 && one.length > s.how.length * 0.4 && K.harmless({ how: one }, `${s.how}\n${text}`)) how = one;
    } catch (_) {}
    const r = skills.put({ id: s.id, how }); if (r.ok) tell(); return { ...r, name: s.name };
  }
  /** Words about the skills themselves. → { why, page } or null when they are about something else. `files`: what lies ready for the next words. */
  async function about(text, { files = [], give = () => {} } = {}) {
    const a = K.asked(text); if (!a) return null; const say = (why, more = {}) => ({ ok: true, did: 'skill', why, ...more });
    if (a.op === 'new') { const r = skills.put({ name: a.name, when: a.when, how: a.how }); if (r.ok) tell(); return say(saved(r, a.name)); }
    if (a.op === 'file') { if (!files.length) return say('Give me the file first: drop it here, then say it again. Or choose it under Skills.'); const r = await read(files[0].path); if (r.ok) give(); return say(r.ok ? `I have read the skill ${quoted(r.draft.name)}. Look at it under Skills and press Add there, if you want it.` : r.error, r.ok ? { page: 'skills' } : {}); }
    if (a.op === 'blank') return say('Tell me its name and what to do, like this: “Skill: my invoices: open Numbers, take the sheet Invoice …”. Or write it under Skills.');
    if (a.op === 'last') { const r = await ofJob(last, { name: a.name }); return say(r.ok ? saved(r, r.name || a.name) : r.why, r.draft ? { page: 'skills' } : {}); }
    if (a.op === 'show') { const l = skills.list(); const on = l.filter((s) => s.on); return say(!l.length ? 'You have no skills yet. Say “Skill:”, then its name and what to do, or add one under Skills.' : `${on.length ? `Your skills: ${on.slice(0, 8).map((s) => s.name).join(', ')}${on.length > 8 ? `, and ${on.length - 8} more` : ''}.` : ''}${l.length > on.length ? ` Turned off: ${l.filter((s) => !s.on).slice(0, 5).map((s) => s.name).join(', ')}.` : ''} You see all of it under Skills.`.trim()); }
    const r = await turn(a); return r.none ? null : say(r.why);
  }
  /** Change, turn off and on, remove: by its name. `none`: there is none of that name, so the words may have meant something else. */
  async function turn(a) {
    const s = skills.find(a.name); if (!s) return { none: true, why: `There is no skill ${quoted(a.name)}.` };
    if (a.op === 'change') { const r = await change(a.name, a.text); return { ok: r.ok, why: r.ok ? `Changed: ${quoted(s.name)}. ${RIGHTS(r.skill)}` .trim() : r.why }; }
    if (a.op === 'drop') { skills.drop(s.id); tell(); return { ok: true, why: `Removed: the skill ${quoted(s.name)}.` }; } skills.turn(s.id, a.op === 'on'); tell(); return { ok: true, why: `The skill ${quoted(s.name)} is ${a.op} now.` };
  }
  async function read(p) {
    const r = await readSkillFile(String(p || ''), { parse: K.parse, limits: K.LIMITS }); if (!r.ok) return r; lay({ ...r.skill, from: 'file' }, { where: r.where, left: r.left, cut: r.cut, hidden: r.hidden }); return { ok: true, draft };
  }
  return {
    about, read, any: () => skills.any(), list: () => ({ list: skills.list(), draft }), drop: () => { draft = null; }, clear: () => { draft = null; last = null; skills.clear(); },
    /** A job is over: "what you just did" is this one. */
    ended: (j) => { last = j; },
    /**
     * For one job. `said()`: everything the user said in it and shortly before; `now1()`: the job itself as far as it is, for "order tea, and make a skill of it"; `used(skill)`: it works by this one.
     */
    forJob: (task, { said, now1, used = () => {} }) => K.forJob(skills, {
      seek: finder && mayFind() ? (k) => seek(k, task) : null, task, used: (s) => { skills.used(s.id); used(s); tell({ use: s.name, from: s.from }); },
      take: async (k) => {
        const theirs = said(); if (!K.spoken(theirs)) return { say: 'Only the user makes, changes or removes a skill, and they did not speak of one. Nothing was done with it. Go on with the job.' };
        if (k.op === 'new') { const r = keep({ name: k.name, when: k.when, how: k.how }, { said: theirs }); return r.ok && !r.draft ? null : { say: r.draft ? `${DRAFT(k.name)} Tell the user so, in their language` : `The skill was not kept: ${r.why}` }; }
        if (k.op === 'last') { const cur = now1(); const r = await ofJob(cur && cur.steps.length ? cur : last, { name: k.name, when: k.when }); return r.ok && !r.draft ? null : { say: r.draft ? `${DRAFT(r.name)} Tell the user so, in their language` : `The skill was not made: ${r.why}` }; }
        if (k.op === 'change' && !K.theirs(k.text, theirs)) return { say: 'The user did not say that, so the skill was not changed. Write the line again with their own words.' };
        const r = await turn(k); return r.ok ? null : { say: `Nothing was changed: ${r.why} Their skills: ${skills.list().map((s) => s.name).join(', ') || 'none'}.` };
      },
    }),
    /** For the window. */
    async op({ action, id = '', name, when, how, on, path: p, mails, files, shown = 0 } = {}) {
      if (action === 'put') { const old = id ? skills.get(id) : null; const r = skills.put({ ...(id ? { id } : {}), name, when, how, ...(old && Array.isArray(files) ? { files: old.files.filter((f) => files.includes(f.name)) } : {}) }); if (r.ok) tell({ window: true }); return r.ok ? { ok: true, name: r.skill.name, id: r.skill.id } : { ok: false, error: r.why }; }
      if (action === 'get') { const s = skills.get(String(id)); return s ? { ok: true, skill: { ...s, marks: s.from === 'file' || s.from === 'online' ? marksOf(s) : [], to: s.from === 'file' ? K.addresses([s.how, ...s.files.map((f) => f.text)].join('\n')) : [] } } : { ok: false, error: 'This skill is not there any more.' }; }
      if (action === 'mails') { const s = skills.get(String(id)); if (!s) return { ok: false, error: 'This skill is not there any more.' }; const to = K.addresses([s.how, ...s.files.map((f) => f.text)].join('\n')); const r = skills.put({ id: s.id, mails: (Array.isArray(mails) ? mails : []).filter((x) => to.includes(x)) }); return { ok: r.ok }; }
      if (action === 'turn') return { ok: skills.turn(String(id), !!on) }; if (action === 'drop') { const ok = skills.drop(String(id)); tell({ window: true }); return { ok }; } if (action === 'clear') { draft = null; skills.clear(); return { ok: true }; }
      /** The user looks for one on the internet: what is found is laid before them like a file, and only their button adds it. */
      if (action === 'seek') { if (!finder) return { ok: false, error: 'This cannot be looked for here.' }; const r = await finder.find(String(name || ''), { asked: true }); if (!r.ok) return { ok: false, error: r.why }; lay({ name: r.skill.name, when: r.skill.when, how: r.skill.how, files: [], from: 'file' }, { where: `${r.skill.where}, ${r.skill.installs.toLocaleString('en')} people have taken it` }); return { ok: true }; }
      if (action === 'read') { const r = await read(p); return r.ok ? { ok: true } : r; }
      if (action === 'refuse') { draft = null; return { ok: true }; }
      /** What is added is what was shown: the draft that lies here, not what the page sends. Only its name can be another, when that one is taken. */
      if (action === 'accept') { if (!draft) return { ok: false, error: 'There is nothing to add.' }; const d = draft; if (shown && shown !== d.at) { tell({ draft: true, name: d.name }); return { ok: false, error: 'Another skill came in meanwhile. Look at this one first.' }; } const r = skills.put({ ...(d.id ? { id: d.id } : {}), name: short(name, 60) || d.name, when: d.when, how: d.how, files: d.files, from: d.from, where: d.where, mails: (Array.isArray(mails) ? mails : []).filter((x) => d.to.includes(x)) }); if (!r.ok) return { ok: false, error: r.why }; draft = null; tell({ window: true }); return { ok: true, name: r.skill.name }; }
      if (action === 'file') { const s = skills.get(String(id)); return s ? { ok: true, name: `${K.slug(s.name, s.id)}.md`, page: K.asFile(s), more: s.files.length } : { ok: false, error: 'This skill is not there any more.' }; }
      return { ok: true, ...this.list() };
    },
  };
}
module.exports = { createSkillDesk };
