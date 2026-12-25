'use strict';
/**
 * A skill from a file: a SKILL.md, any .md or .txt, a folder or a .zip with one in it. What comes out is only text, laid before the user before it becomes a skill. Nothing in it is run, no link in a
 * folder is followed, and what is too large, too much or no text is left out and named.
 */
const fs = require('fs'); const path = require('path'); const zlib = require('zlib'); const { execFile } = require('child_process');
const WHOLE = 2 * 1024 * 1024; const ONE = 256 * 1024; const OPEN = 4 * 1024 * 1024; const ENTRIES = 300; const DEEP = 4;
const TEXT = /\.(?:md|markdown|txt|text|csv|tsv|json|ya?ml|xml)$/i; const MAIN = /(?:^|\/)skill\.(?:md|markdown|txt)$/i; const JUNK = /(?:^|\/)(?:__MACOSX|\.git|node_modules|\.DS_Store|Thumbs\.db)(?:\/|$)|(?:^|\/)\._/;
const no = (why) => { throw Object.assign(new Error(why), { told: true }); };

/** Bytes as text, or null when they are none. */
function asText(buf) {
  if (buf.length > 1 && buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf.subarray(2)); if (buf.length > 1 && buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder('utf-16be').decode(buf.subarray(2));
  if (buf.includes(0)) return null; try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (_) { return null; }
}
/** The files of a zip, from its own list at the end. Names that lead out of it, links and encrypted ones are left out; what unpacks to more than it says is not unpacked further. */
function unzip(buf) {
  let end = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; } if (end < 0) no('This is no .zip that can be read.');
  const n = buf.readUInt16LE(end + 10); let at = buf.readUInt32LE(end + 16); if (n > ENTRIES) no(`There are ${n} files in it. A skill has a few.`); const out = []; let sum = 0;
  for (let i = 0; i < n; i++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) no('This .zip is damaged.'); const flags = buf.readUInt16LE(at + 8); const how = buf.readUInt16LE(at + 10); const packed = buf.readUInt32LE(at + 20); const size = buf.readUInt32LE(at + 24); const a = buf.readUInt16LE(at + 28); const b = buf.readUInt16LE(at + 30); const c = buf.readUInt16LE(at + 32); const mode = buf.readUInt32LE(at + 38) >>> 16; const from = buf.readUInt32LE(at + 42);
    const name = buf.subarray(at + 46, at + 46 + a).toString('utf8').replace(/\\/g, '/'); at += 46 + a + b + c; if (/\/$/.test(name) || JUNK.test(name)) continue;
    const bad = /^\/|^[a-z]:|(?:^|\/)\.\.(?:\/|$)|[\u0000-\u001f]/i.test(name) || (mode & 0o170000) === 0o120000; if (bad) { out.push({ name: path.posix.basename(name), why: 'leads somewhere else' }); continue; } if (!TEXT.test(name)) { out.push({ name, why: 'no text' }); continue; } if (flags & 1) { out.push({ name, why: 'locked with a password' }); continue; } if (size > ONE) { out.push({ name, why: 'too large' }); continue; }
    if (from + 30 > buf.length || buf.readUInt32LE(from) !== 0x04034b50) no('This .zip is damaged.'); const start = from + 30 + buf.readUInt16LE(from + 26) + buf.readUInt16LE(from + 28); const raw = buf.subarray(start, start + packed); let data = null;
    try { data = how === 0 ? raw : how === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: ONE + 1 }) : null; } catch (_) { data = null; } if (!data || data.length > ONE) { out.push({ name, why: 'cannot be unpacked' }); continue; } sum += data.length; if (sum > OPEN) no('It unpacks to more than a skill can be.'); const text = asText(data); out.push(text === null ? { name, why: 'no text' } : { name, text });
  }
  return out;
}
function folder(dir) {
  const out = []; let seen = 0; let sum = 0;
  const walk = (at, rel, deep) => {
    for (const e of fs.readdirSync(at, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
      const name = rel ? `${rel}/${e.name}` : e.name; if (JUNK.test(name)) continue; if (++seen > ENTRIES) no(`There are more than ${ENTRIES} files in this folder. Give me the folder of one skill.`);
      if (e.isSymbolicLink()) { out.push({ name, why: 'leads somewhere else' }); continue; } if (e.isDirectory()) { if (deep < DEEP) walk(path.join(at, e.name), name, deep + 1); else out.push({ name: `${name}/`, why: 'too many folders deep' }); continue; } if (!e.isFile()) continue; if (!TEXT.test(name)) { out.push({ name, why: 'no text' }); continue; }
      const p = path.join(at, e.name); const size = fs.statSync(p).size; if (size > ONE) { out.push({ name, why: 'too large' }); continue; } sum += size; if (sum > OPEN) no('There is more in this folder than a skill can be.'); const text = asText(fs.readFileSync(p)); out.push(text === null ? { name, why: 'no text' } : { name, text });
    }
  }; walk(dir, '', 0); return out;
}
/** The site a file was downloaded from, as the system noted it down; '' when it did not. Only the site: the rest of the address may be somebody's own. */
function site(p) {
  const host = (t) => { const m = /https?:\/\/([^/"\s:]+)/.exec(String(t || '')); return m ? m[1].replace(/^www\./, '') : ''; };
  if (process.platform === 'win32') { try { return host((/HostUrl=(\S+)/.exec(fs.readFileSync(`${p}:Zone.Identifier`, 'utf8')) || [])[1]); } catch (_) { return ''; } } if (process.platform !== 'darwin') return '';
  return new Promise((done) => execFile('/usr/bin/mdls', ['-raw', '-name', 'kMDItemWhereFroms', p], { timeout: 1500 }, (e, out) => done(e ? '' : host(out))));
}

/** → { ok, skill: { name, when, how, files }, where, left: [{ name, why }], cut, hidden } or { ok: false, error }. `parse`: that of the core. */
async function readSkillFile(p, { parse, limits }) {
  try {
    const st = fs.statSync(p); const base = path.basename(p); const place = path.basename(path.dirname(p)); let all;
    if (st.isDirectory()) all = folder(p); else { if (!st.isFile()) no('This is no file that can be read.'); if (st.size > WHOLE) no('This file is too large for a skill: 2 MB at the most.'); const buf = fs.readFileSync(p); if (buf.length > 3 && buf.readUInt32LE(0) === 0x04034b50) all = unzip(buf); else { if (!TEXT.test(base)) no('A skill is a SKILL.md, another .md or .txt file, or a folder or a .zip with one in it.'); const text = asText(buf); if (text === null) no('This file is no text that can be read.'); all = [{ name: base, text }]; } }
    const texts = all.filter((f) => f.text != null); const near = (a, b) => a.name.split('/').length - b.name.split('/').length || a.name.length - b.name.length; const mains = texts.filter((f) => MAIN.test(f.name)).sort(near); if (mains.length > 1 && !mains.some((f) => !f.name.includes('/'))) no(`There are ${mains.length} skills in it. Add them one by one: ${mains.slice(0, 5).map((f) => f.name).join(', ')}.`);
    const own = texts.filter((f) => /\.(?:md|markdown|txt|text)$/i.test(f.name)).sort(near); const main = mains[0] || (own.length === 1 ? own[0] : null); if (!main) no(own.length ? 'There are several texts in it and none is named SKILL.md, so I cannot tell which one is the skill.' : 'There is no SKILL.md in it.');
    const dir = main.name.includes('/') ? main.name.slice(0, main.name.lastIndexOf('/') + 1) : ''; const one = parse(main.text, { name: MAIN.test(main.name) ? (dir ? path.posix.basename(dir) : place) : path.posix.basename(main.name) }); if (one.how.length < 3) no('There is a name in this file, but nothing that says what to do.');
    const left = all.filter((f) => f.why).map((f) => ({ name: f.name, why: f.why })); const files = []; let hidden = one.hidden; for (const f of texts) { if (f === main || (dir && !f.name.startsWith(dir))) continue; const name = f.name.slice(dir.length); if (files.length >= limits.FILES) { left.push({ name, why: `more than ${limits.FILES} files` }); continue; } if (f.text.length > limits.FILE) { left.push({ name, why: 'too long' }); continue; } files.push({ name, text: f.text }); }
    const web = await site(p); return { ok: true, skill: { name: one.name, when: one.when, how: one.how, files }, where: `${base}${web ? `, downloaded from ${web}` : place ? `, from the folder ${place}` : ''}`, left, cut: one.cut, hidden };
  } catch (e) { return { ok: false, error: e && e.told ? e.message : 'This file could not be read.' }; }
}
module.exports = { readSkillFile, unzip, asText };
