'use strict';
/**
 * Guides: how one program is used quickly and by hand, one short file for each (guides/*.md). They all lie on the disk and none is
 * told beforehand: the AI hears the one of the program that is named in the job, or that comes to the front while it works, once in
 * a job, and of its longer parts only the one the job is about. The others it can ask for (`skill Blender > render`).
 */
const fs = require('fs'); const path = require('path');

const BASE = 1900; const PART = 2000; const PARTS = 6;
const plain = (t) => String(t || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\.(?:app|exe)$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** One file → { id, name, mac, win, sites, about, base, parts } or null when it is none. */
function parse(text) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(String(text || '')); if (!m) return null; const head = {}; for (const l of m[1].split(/\r?\n/)) { const x = /^([a-z]+):\s*(.*)$/.exec(l); if (x) head[x[1]] = x[2].trim(); }
  if (!/^[a-z0-9-]{2,40}$/.test(head.id || '') || !head.name) return null; const list = (v) => String(v || '').split(';').map((x) => x.trim()).filter(Boolean); const parts = new Map(); const pieces = m[2].split(/^## +/m); const base = pieces.shift().trim();
  for (const p of pieces.slice(0, PARTS)) { const i = p.indexOf('\n'); const name = p.slice(0, i < 0 ? undefined : i).trim().toLowerCase(); const t = i < 0 ? '' : p.slice(i).trim(); if (name && t) parts.set(name, t); }
  return base ? { id: head.id, name: head.name, mac: list(head.mac), win: list(head.win), sites: list(head.sites).map((s) => s.toLowerCase()), about: head.about || '', base, parts } : null;
}
/** Lines for the other system are left out, and so is the sign before those for this one. */
const forSystem = (t, platform) => t.split(/\r?\n/).filter((l) => !(platform === 'win32' ? /^\s*-?\s*\[mac\]/ : /^\s*-?\s*\[win\]/).test(l)).map((l) => l.replace(/^(\s*-?\s*)\[(?:mac|win)\]\s*/, '$1')).join('\n').trim();
/** Its name without the maker before it and the year or number behind it: "Adobe Photoshop 2026" is Photoshop. */
const short = (n) => n.replace(/^(?:adobe|microsoft|autodesk|google|apple) /, '').replace(/ (?:\d+ ?)+$/, '');
const cut = (t, n) => (t.length <= n ? t : t.slice(0, n).replace(/\n[^\n]*$/, ''));

function createGuides({ dir = path.join(__dirname, '..', 'guides'), platform = process.platform, read = (f) => fs.readFileSync(f, 'utf8'), names = (d) => fs.readdirSync(d) } = {}) {
  let all = null; const load = () => { if (all) return all; all = []; let files = []; try { files = names(dir).filter((f) => /^[a-z0-9-]+\.md$/.test(f)); } catch (_) {} for (const f of files) { try { const g = parse(read(path.join(dir, f))); if (g) all.push(g); } catch (_) {} } return all; };
  const here = (g) => (platform === 'win32' ? g.win : g.mac);
  /** The guide of the program with this name, or of the page at this address. */
  function of(app, url = '', title = null) {
    const at = String(url || '').toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, ''); if (at) { const site = load().filter((g) => g.sites.some((s) => at === s || at.startsWith(`${s}/`) || at.startsWith(`${s}?`) || at.split('/')[0].endsWith(`.${s}`))).sort((a, b) => Math.max(...b.sites.map((s) => s.length)) - Math.max(...a.sites.map((s) => s.length)))[0]; if (site) return site; }
    const n = plain(app); if (!n) return null; const own = load().filter((g) => [...here(g), g.name].some((x) => plain(x) === n)); if (own.length < 2) { if (own.length) return own[0]; } else { // Several programs of one maker that go by one name, as LibreOffice does: the window says which one it is.
      const t = ` ${plain(title)} `; const one = own.find((g) => t.includes(` ${plain(g.name).split(' ').pop()} `)); return one || (title === null ? own[0] : null); }
    // "Adobe Photoshop 2026", "Blender 5.1": the name with its year or its number behind it, or its maker before it.
    const alike = (x) => short(x) === short(n) || (x.length > 4 && n.startsWith(`${x} `) && /^(?:(?:trial|beta|preview|stable|mono|win64|portable|v?\d+) ?)+$/.test(n.slice(x.length + 1)));
    return load().find((g) => [...here(g), g.name].some((x) => alike(plain(x)))) || null;
  }
  // Names that are everyday words too are no program by themselves: "take notes", "the numbers", "a word with her".
  const COMMON = new Set(['notes', 'numbers', 'pages', 'word', 'maps', 'mail', 'messages', 'photos', 'calendar', 'contacts', 'reminders', 'preview', 'edge', 'signal', 'finder', 'unity', 'motion', 'paint', 'settings', 'outlook', 'calculator', 'music', 'logic', 'live', 'access', 'teams', 'zoom', 'slack', 'draw', 'files']);
  /** The programs a job names, two at most. */
  function named(task) {
    const t = ` ${plain(task)} `; const raw = String(task || ''); const out = [];
    for (const g of load()) {
      if (!here(g).length && !g.sites.length) continue; const full = plain(g.name); const w = t.includes(` ${full} `) ? full : short(full); const i = w ? t.indexOf(` ${w} `) : -1; if (i < 0) continue;
      // Written like a name, and said to be worked in: "in Notes", "open Numbers".
      if (COMMON.has(w)) { const name = `${w[0].toUpperCase()}${w.slice(1)}`; if (![...raw.matchAll(new RegExp(`(\\p{L}+)\\s+${name}(?!\\p{L})`, 'gu'))].some((m) => /^(?:in|with|open|using|use|start|launch|app|mit|öffne|dans|ouvre|con|abre|apri|em|abra)$/i.test(m[1]))) continue; }
      out.push({ g, i, n: w.length });
    }
    return out.filter((x) => !out.some((y) => y !== x && y.n > x.n && ` ${plain(y.g.name)} `.includes(` ${plain(x.g.name)} `))).sort((a, b) => a.i - b.i).slice(0, 2).map((x) => x.g);
  }
  /** The part a job is about, by its words: "let it move as an animation" → animation. */
  const partFor = (g, task) => { const w = plain(task).split(' ').filter((x) => x.length > 3); return [...g.parts.keys()].find((p) => w.some((x) => x.slice(0, Math.max(5, p.length - 3)) === p.slice(0, Math.max(5, p.length - 3)))) || ''; };
  function textOf(g, { part = '', task = '' } = {}) {
    if (part) { const k = [...g.parts.keys()].find((p) => p === plain(part)) || [...g.parts.keys()].find((p) => p.startsWith(plain(part).slice(0, 4))); return k ? `${g.name}, ${k}:\n${cut(forSystem(g.parts.get(k), platform), PART)}` : `The guide for ${g.name} has no part “${String(part).slice(0, 40)}”. It has: ${[...g.parts.keys()].join(', ') || 'none'}.`; }
    const one = partFor(g, task); const rest = [...g.parts.keys()].filter((p) => p !== one);
    return [`How ${g.name} is used quickly (from SwoopDive itself; names of menus are the English ones):\n${cut(forSystem(g.base, platform), BASE)}`, one ? `${one}:\n${cut(forSystem(g.parts.get(one), platform), PART)}` : '', rest.length ? `More, when you need it, with a line of its own: ${rest.map((p) => `skill ${g.name} > ${p}`).join(', ')}` : ''].filter(Boolean).join('\n');
  }
  /** For one job: what is told when a program comes up, each only once. */
  function forJob(task = '') {
    const had = new Set(); const give = (g) => { if (!g || had.has(g.id)) return ''; had.add(g.id); return textOf(g, { task }); };
    return { start: () => named(task).map(give).filter(Boolean).join('\n\n'), front: (app, url, title = '') => give(of(app, url, title)), panel: () => give(load().find((g) => g.id === (platform === 'win32' ? 'win-file-dialog' : 'mac-file-panel'))), had: () => [...had] };
  }
  const find = (name) => { const n = plain(name); return load().find((g) => plain(g.name) === n || g.id === n) || of(name); };
  return { of, named, textOf, forJob, find, list: () => load().map((g) => ({ id: g.id, name: g.name, about: g.about, parts: [...g.parts.keys()] })) };
}

/** The skills of a job, with the parts of the guides beside them: the same line asks for both, and a skill of the user with that name comes first. */
function withGuides(skills, guides) {
  const none = { text: '', known: '', given: [], skill: null, named: false, hears: () => '', waits: () => false, promised: () => false, take: async () => ({ say: 'Skills cannot be changed here.' }) }; const base = skills || none;
  const mine = (k) => (k.op === 'use' && k.file ? guides.find(k.name) : null);
  return { ...base, hears: (t) => base.hears(t), promised: (a, b) => base.promised(a, b), waits: (k) => k.op === 'find' || k.op === 'use' && (mine(k) ? true : base.waits(k)), async take(k) { const g = mine(k); if (g) return { say: `${guides.textOf(g, { part: k.file })}\nNow go on with the job.` }; return base.take(k); } };
}
module.exports = { createGuides, withGuides, parse };
