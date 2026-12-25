#!/usr/bin/env node
'use strict';
/**
 * The website, swoopdive.com: `site/` put together into `site/dist/`. Every release changes the version, so the page is built again with it: `npm run site`. No library is needed.
 *   {{version}}      the version of package.json
 *   {{top}} {{foot}} the head line and the foot line that all pages share
 *   {{film id}}      a film of site/films.json, {{talk id}} the words of that run, {{scene id}} both; without a recording the words stand alone
 *   {{table id}}     a table of site/tables.json
 *   <!--next-->…<!--/next-->  what belongs to the coming version: only there when site/site.json says "next": true
 * Files that change get a mark of their content into their address, so that nobody sees an old one.
 */
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const root = path.join(__dirname, '..'); const from = path.join(root, 'site'); const { version } = require('../package.json');
const read = (f) => fs.readFileSync(path.join(from, f), 'utf8'); const json = (f) => JSON.parse(read(f)); const has = (f) => fs.existsSync(path.join(from, f));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const stamp = (s) => { const ms = Math.max(0, Math.round(s * 1000)); const p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`; };

/** The films, with what is there of them: `there` when the recording lies in site/films/. */
function films(without = []) { return Object.fromEntries(json('films.json').films.map((f) => [f.id, { ...f, there: !without.includes(f.id) && has(`films/${f.id}.mp4`) && has(`films/${f.id}.webp`) }])); }
/** When a line of the talk is heard in the film: `start` is the second of the run at which the film begins. */
const inFilm = (f, at) => (at - (f.start || 0)) / (f.speed || 1);
const lines = (f) => (f.talk || []).map((l) => ({ at: l.at, who: l.you ? 'you' : 'it', text: l.you || l.it, lang: l.lang || f.lang || 'en', en: l.en, how: l.how }));
/** Captions: the words of the talk, or the captions that stand in the list. */
function captions(f) {
  const all = f.captions ? f.captions.map(([at, text]) => ({ at, text })) : lines(f).map((l) => ({ at: inFilm(f, l.at), text: `${l.who === 'you' ? 'You' : 'SwoopDive'}: ${l.text}${l.en ? `\n${l.en}` : ''}` }));
  const shown = all.filter((c) => c.at < f.seconds); if (!shown.length) return ''; const last = (i) => Math.min(f.seconds, i + 1 < shown.length ? Math.max(shown[i].at + 0.6, shown[i + 1].at) : f.seconds, shown[i].at + 9);
  return `WEBVTT\n\n${shown.map((c, i) => `${stamp(c.at)} --> ${stamp(last(i))}\n${c.text.replace(/-->/g, '→')}\n`).join('\n')}`;
}
const pace = (f) => (f.speed && f.speed !== 1 ? `${String(f.speed)}× faster` : 'Real time');
/** The first film of a page is fetched at once, and its words stand above it. */
function film(f, { eager = false } = {}) {
  if (!f.there) return ''; const webm = has(`films/${f.id}.webm`); const vtt = !!captions(f); const at = `films/${f.id}`;
  const data = `data-film="${f.id}"${webm ? ` data-webm="${at}.webm"` : ''}${vtt ? ` data-vtt="${at}.vtt" data-captions="${esc(f.captionLang || 'en')}"` : ''}${f.sound ? ' data-sound' : ''}${f.from ? ` data-from="${f.from}"` : ''}`;
  const still = `<img src="${at}.webp" width="${f.width}" height="${f.height}" alt="${esc(f.alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
  return `<figure class="film${f.width < 1000 ? ' small' : ''}" ${data} style="--w:${f.width};--h:${f.height}">
${eager && f.captions ? `  <p class="cue"><span class="orb" aria-hidden="true"><img src="logo.svg" alt="" width="24" height="24"></span><span>${esc(f.captions[0][1])}</span></p>\n` : ''}  <div class="screen"><a class="still" href="${at}.mp4">${still}<span class="go">Play the film</span></a></div>
  <figcaption><span class="pace${f.speed && f.speed !== 1 ? ' fast' : ''}">${pace(f)}</span> <span class="long">${clock(f.seconds)}</span> ${f.caption}</figcaption>
</figure>`;
}
function talk(f) {
  if (!(f.talk || []).length) return '';
  const item = (l) => `<li class="${l.who}"${f.there ? ` data-at="${Math.max(0, Math.round(inFilm(f, l.at) * 10) / 10)}"` : ''}><time>${Math.round(l.at)} s</time><div>${l.how ? `<i class="how">${esc(l.how)}</i>` : ''}<span class="who">${l.who === 'you' ? 'You: ' : 'SwoopDive: '}</span><p${l.lang !== 'en' ? ` lang="${l.lang}"` : ''}>${esc(l.text)}</p>${l.en ? `<p class="en">${esc(l.en)}</p>` : ''}</div></li>`;
  const r = f.result; const out = r ? `<div class="result"><h4>${esc(r.title)}</h4>${r.text.map((p) => `<p${r.lang ? ` lang="${r.lang}"` : ''}>${esc(p)}</p>`).join('')}${r.list ? `<ul>${r.list.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</div>` : '';
  return `<div class="talk"><ol tabindex="0" role="list" aria-label="${esc(f.title)}: the words of the run">\n${lines(f).map(item).join('\n')}\n</ol>${out}</div>`;
}
const scene = (f, inner) => (f.there || (f.talk || []).length ? `<article class="scene${f.there ? ' filmed' : ' told'}" id="${f.id}"><div class="say">${inner}</div>${f.there ? film(f) : ''}${talk(f)}</article>` : '');
/** One small square for every page: full when it was solved. */
function squares(t) {
  const row = (r) => `<tr${r.us ? ' class="us"' : ''}><th scope="row">${r.name}${r.note ? ` <small>${esc(r.note)}</small>` : ''}</th><td><b>${r.n} of ${t.of}</b><span class="sq" aria-hidden="true">${'<i class="y"></i>'.repeat(r.n)}${'<i></i>'.repeat(t.of - r.n)}</span></td><td>${r.time}</td><td${r.wrong ? ' class="bad"' : ''}>${r.wrong}</td></tr>`;
  return `<div class="scroll"><table class="squares" aria-label="${esc(t.label)}"><thead><tr>${t.head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>\n${t.rows.map(row).join('\n')}\n</tbody></table></div>`;
}
function table(t) {
  if (t.kind === 'squares') return squares(t);
  const cell = (c, i, r) => { const n = i === 0 && t.rows0 !== false ? 'th scope="row"' : 'td'; return `<${n}${r.us && i === 0 ? ' class="us"' : ''}${i && !t.narrow ? ` data-h="${esc(t.head[i])}"` : ''}>${c}</${n.split(' ')[0]}>`; };
  return `<div class="scroll" tabindex="0" role="region" aria-label="${esc(t.label)}"><table${t.narrow ? '' : ' class="stack"'}><thead><tr>${t.head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>\n${t.rows.map((r) => `<tr${r.us ? ' class="us"' : ''}>${(r.cells || r).map((c, i) => cell(c, i, r)).join('')}</tr>`).join('\n')}\n</tbody></table></div>`;
}

function build(to = path.join(from, 'dist'), { next = json('site.json').next, without } = {}) {
  fs.rmSync(to, { recursive: true, force: true }); for (const d of ['', 'films', 'voices', 'img']) fs.mkdirSync(path.join(to, d), { recursive: true });
  const F = films(without); const T = json('tables.json'); const put = (f, data) => fs.writeFileSync(path.join(to, f), data);
  // First everything that a page names, so that its address can carry the mark of its content.
  for (const d of ['films', 'voices', 'img']) if (has(d)) for (const f of fs.readdirSync(path.join(from, d)).filter((n) => /\.(mp4|webm|webp|jpg|m4a|svg)$/.test(n) && (d !== 'films' || (F[n.replace(/\.\w+$/, '')] || {}).there))) fs.copyFileSync(path.join(from, d, f), path.join(to, d, f));
  for (const f of Object.values(F)) if (f.there) { const v = captions(f); if (v) put(`films/${f.id}.vtt`, v); }
  for (const f of ['logo.svg', 'logo.png']) fs.copyFileSync(path.join(root, 'assets', f), path.join(to, f));
  for (const f of fs.readdirSync(from).filter((n) => /\.(css|js|txt|jpg)$/.test(n) || n === '_headers')) if (/\.jpg$/.test(f)) fs.copyFileSync(path.join(from, f), path.join(to, f)); else put(f, read(f));
  const mark = (u) => { const f = path.join(to, u); return `${u}?v=${crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8)}`; };
  const part = { top: read('part-top.html'), foot: read('part-foot.html') };
  const need = (id) => { if (!F[id]) throw new Error(`site/films.json has no film "${id}"`); return F[id]; };
  for (const f of fs.readdirSync(from).filter((n) => /\.html$/.test(n) && !n.startsWith('part-'))) {
    let p = read(f).replaceAll('{{top}}', part.top).replaceAll('{{foot}}', part.foot);
    p = p.replace(/<!--next-->([\s\S]*?)<!--\/next-->\n?/g, (_, x) => (next ? x : '')).replace(/<!--now-->([\s\S]*?)<!--\/now-->\n?/g, (_, x) => (next ? '' : x));
    p = p.replace(/\{\{scene ([a-z0-9-]+)\}\}([\s\S]*?)\{\{\/scene\}\}/g, (_, id, inner) => scene(need(id), inner)).replace(/\{\{film ([a-z0-9-]+)( first)?\}\}/g, (_, id, first) => film(need(id), { eager: !!first })).replace(/\{\{talk ([a-z0-9-]+)\}\}/g, (_, id) => talk(need(id)));
    p = p.replace(/\{\{table ([a-z0-9-]+)\}\}/g, (_, id) => { if (!T[id]) throw new Error(`site/tables.json has no table "${id}"`); return table(T[id]); }).replaceAll('{{version}}', version);
    // A link to a page's own start needs no name of the page.
    p = p.replace(/(src|href|content|data-webm|data-vtt)="((?:https:\/\/swoopdive\.com\/)?)([\w./-]+\.(?:css|js|mp4|webm|webp|vtt|jpg|m4a|svg|png))"/g, (all, a, h, u) => (fs.existsSync(path.join(to, u)) ? `${a}="${h}${mark(u)}"` : all));
    put(f, p);
  }
  return to;
}
module.exports = { build, films, captions };
if (require.main === module) { const next = process.argv.includes('--next') ? true : undefined; console.log(`${path.relative(process.cwd(), build(undefined, next === undefined ? {} : { next })) || '.'}: SwoopDive ${version}`); }
