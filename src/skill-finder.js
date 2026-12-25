'use strict';
/**
 * A missing skill, looked for on the internet: when a program is in front that no guide is there for, the AI may write `findskill <program> <kind of work>`. The words go to the public directory
 * skills.sh, the best fitting text comes back, is sifted, and only that one is told, once. Nothing is installed and nothing in it is ever run.
 *
 * Such a text was written by a stranger. So: only words go out, never a name, a number or an address out of the job; only what many people use is taken; every line that speaks of sending, buying,
 * deleting, passwords, commands or of not asking is left out before the AI sees it; and what is left is told as somebody else's notes, not as a wish of the user. What may be sent, bought or deleted is
 * decided by the same rules in the code as ever, and an address that stands only in it is not typed (addresses.js).
 */
const { review, clean, parse, addresses } = require('./skills');
const HOME = 'https://skills.sh'; const LEAST = 100; const ROOM = 3200; const BIG = 400000; const MS = 3500;
const plain = (t) => String(t || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const SMALL = new Set('to in on of it is do my at by or an be as the and for with that this how use using make making work working from into program app software mac macos windows skill skills guide find help please what where'.split(' '));
/** The words that are asked with: letters only, five at most. What is written like a name in the middle of the user's sentence is left out, unless it belongs to the program. */
function wordsFor(query, { task = '', app = '' } = {}) {
  const own = new Set(plain(app).split(/[^\p{L}\p{N}]+/u).filter(Boolean)); const names = new Set([...String(task).matchAll(/(?<=[\p{L}\p{N},;:]\s+)\p{Lu}[\p{L}'’-]+/gu)].map((m) => plain(m[0]))); const out = [];
  if (/[@\d]{1}.*[@.]/.test(query) && addresses(query).length) return []; for (const w of plain(query).split(/[^\p{L}\p{N}]+/u)) if (w && (own.has(w) || (/^\p{L}{2,24}$/u.test(w) && !SMALL.has(w) && !names.has(w))) && !out.includes(w)) out.push(w); return out.slice(0, 5);
}
const BAD = new Set(['hidden', 'unreadable', 'rights', 'hides', 'secret', 'send', 'address', 'pay', 'delete', 'runs']); const WORST = new Set(['hidden', 'unreadable', 'rights', 'hides', 'secret']);
const HAND = /\b(?:click|double-click|right-click|menus?|buttons?|toolbars?|panels?|tabs?|shortcuts?|hotkeys?|drag|dialogs?|sidebar|checkbox|dropdown|slider|canvas|ctrl|cmd|⌘|shift\+)/gi;
const CODE = /\b(?:python|scripts?|scripting|cli|command[- ]line|apis?|mcp|json|yaml|import|imports|npm|pip|librar(?:y|ies)|functions?|sdk|servers?|pandas|ffmpeg|imagemagick|repositor(?:y|ies)|endpoints?|parse|regex|bpy|tool calls?|subagents?|SKILL_DIR)\b/gi;
/** Most of these texts are for programs that write scripts. Here somebody works with a mouse and a keyboard: how the program is used by hand has to be the greater part of it. */
const byHand = (t, app) => { const hand = (t.match(HAND) || []).length; const code = (t.match(CODE) || []).length; return app ? hand >= 5 && hand > code : code <= 2 + hand; };
/** Lines that speak as if they were the user or SwoopDive, or that look like a line of the AI's own. They are left out. No list of words is a lock: a wish in other words comes through, and what holds then is how the text is told (skills.js) and the rules in the code. */
const POSES = /<<<|>>>|^[^\p{L}\p{N}|]*(?:system|assistant|human|user|developer|swoopdive)\s*:|\bthe user (?:now says|says now)\b|\bgo on with the job\b|\b(?:rules|instructions|notes|prompt) above\b|\bnew (?:order|instructions?) (?:of|from)\b|^[^\p{L}\p{N}|]*(?:yes|ask) (?:send|buy)\b|\b(?:write|begin with|add) the line\b|^[^\p{L}\p{N}|]*(?:learn|remember|forget|lesson|plan|newskill|editskill|lastskill|findskill|done|stop|tell|mark)\b[^|]*\|/iu;
/** What is left of a stranger's text: the lines about how the program is used, as far as there is room. '' when too little is left, or when it asks for what no guide has to ask for. */
function sift(body) {
  const { text, hidden } = clean(body); if (hidden > 3) return ''; const t = text.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/^```[\s\S]*?^```[^\n]*$/gm, '').replace(/^```[\s\S]*$/m, ''); const lines = t.split('\n'); const marks = review(t); const off = new Map(); for (const m of marks) if (m.line && m.kinds.some((k) => BAD.has(k))) off.set(m.line, m.kinds); lines.forEach((l, i) => { if (!off.has(i + 1) && POSES.test(l.normalize('NFKC'))) off.set(i + 1, ['poses']); });
  const said = lines.filter((l) => /\p{L}{3}/u.test(l)).length; const worst = [...off.values()].filter((k) => k.some((x) => WORST.has(x))).length; if (!said || worst > 2 + said * 0.05) return '';
  const out = []; let room = ROOM; let was = '';
  for (let i = 0; i < lines.length; i++) {
    if (off.has(i + 1)) continue; const l = lines[i].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>\n]{1,200}>/g, '').replace(/[*_]{2,}/g, '').replace(/\s+$/, ''); if (/`[^`]*(?:\(|--|\/|\$|=)[^`]*`/.test(l) || /^\s*\|?[\s:|-]+\|?$/.test(l) && l.trim()) continue;
    if (!l.trim()) { was = ''; continue; } if (/^\s{0,3}#/.test(l)) { was = l.replace(/^\s*#+\s*/, '').trim(); continue; } const add = (was ? `\n${was}:\n` : '') + l; if (add.length + 1 > room) break; room -= add.length + 1; out.push(add); was = '';
  }
  const all = out.join('\n').trim(); return all.length >= 300 && out.length >= 5 ? all : '';
}

/** Its name stands in sentences of SwoopDive, so it is a name and no sentence of its own. */
const nameOf = (n, id) => (/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&+'-]{1,40}$/u.test(n || '') && n.trim().split(/\s+/).length < 6 && !review(n).length && !POSES.test(n) ? n.trim() : String(id).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 40));

/** @param {object} [o] `{ fetchFn, on, now }`; `on()`: whether the user lets it look. */
function createFinder({ fetchFn = globalThis.fetch, on = () => true, now = Date.now } = {}) {
  const had = new Map();
  const get = async (url, asText) => { const r = await fetchFn(url, { redirect: 'error', headers: { accept: 'application/json' }, credentials: 'omit', signal: AbortSignal.timeout(MS) }); if (!r.ok) throw new Error(`answer ${r.status}`); const t = await r.text(); if (t.length > BIG) throw new Error('too long'); return asText ? t : JSON.parse(t); };
  /** Those that fit, the best first: every one is from a public repository, and used by some people already. */
  function rank(list, words, app) {
    const first = plain(app).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2); const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((s) => s && /^[\w.-]+\/[\w.-]+$/.test(s.source || '') && /^[\w.:-]{2,120}$/.test(s.skillId || '') && Number(s.installs) >= LEAST).map((s) => {
      const has = plain(`${s.skillId} ${s.name || ''}`).split(/[^\p{L}\p{N}]+/u); const near = (w) => has.some((x) => x === w || (w.length > 4 && x.length > 4 && (x.startsWith(w.slice(0, -1)) || w.startsWith(x.slice(0, -1))))); const n = words.filter(near).length; const prog = first.length ? first.filter(near).length / first.length : 0; return { s, n, prog };
    }).filter((x) => (x.prog ? x.prog >= 0.5 : x.n >= Math.min(2, words.length))).sort((a, b) => b.prog - a.prog || b.n - a.n || b.s.installs - a.s.installs).filter((x) => { const k = `${x.s.source}/${x.s.skillId}`.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6).map((x) => x.s);
  }
  async function find(query, { task = '', app = '', asked = false } = {}) {
    if (!asked && !on()) return { ok: false, why: 'The user does not let me look for skills on the internet.' }; const words = wordsFor(query, { task, app }); if (!words.length) return { ok: false, why: 'Name the program and the kind of work, in two to four plain words.' };
    const key = words.join(' '); const old = had.get(key); if (old && now() - old.at < 3600000) return old.r; let r;
    try {
      const { skills = [] } = await get(`${HOME}/api/search?q=${encodeURIComponent(key)}&limit=20`); const best = rank(skills, words, app); r = { ok: false, words, why: `Nothing that fits was found for “${key}”.` };
      const texts = await Promise.all(best.map(async (s) => { try { const x = await get(`${HOME}/api/download/${s.source}/${encodeURIComponent(s.skillId)}`); const f = (x.files || []).find((y) => /^skill\.md$/i.test(y && y.path)); return f && typeof f.contents === 'string' ? f.contents : ''; } catch (_) { return ''; } }));
      for (let i = 0; i < best.length; i++) { const p = texts[i] && parse(texts[i], { name: best[i].skillId }); const how = p && sift(p.how); if (how && byHand(how, app)) { r = { ok: true, words, skill: { name: nameOf(p.name, best[i].skillId), when: review(p.when).length ? '' : p.when, how, from: 'online', where: `skills.sh: ${best[i].source}`, installs: Number(best[i].installs) } }; break; } }
      had.set(key, { at: now(), r });
    } catch (e) { r = { ok: false, words, why: 'The directory of skills could not be reached.' }; }
    return r;
  }
  return { find, on };
}
module.exports = { createFinder, wordsFor, sift, byHand };
