// Every page tells the server when something showed (after it was painted) and what was done to it.
const NOW = () => performance.timeOrigin + performance.now(); const box = []; const tell = (k, o = {}) => { box.push({ t: Math.round(NOW() * 10) / 10, k, ...o }); };
setInterval(() => { if (box.length) fetch('/log?run=' + encodeURIComponent(new URLSearchParams(location.search).get('run') || ''), { method: 'POST', body: JSON.stringify(box.splice(0)) }).catch(() => {}); }, 100);
const shown = (k, o) => requestAnimationFrame(() => setTimeout(() => tell(k, o), 0)); let lm = 0; addEventListener('mousemove', (e) => { const t = performance.now(); if (t - lm > 6) { lm = t; tell('m', { x: e.clientX, y: e.clientY }); } }, true);
addEventListener('mousedown', (e) => tell('down', { x: e.clientX, y: e.clientY }), true); addEventListener('keydown', () => tell('key'), true); addEventListener('visibilitychange', () => tell(document.hidden ? 'hidden' : 'visible'));

// A row of tests: grid, words, surprise, fields, drags, list, moving, text. When one is done the next page comes by itself.
// Whether this page is the window in front: the test begins only then, so that no picture of another window goes to an AI.
{ let was = null; const at = () => { const f = !document.hidden && document.hasFocus(); if (f !== was) { was = f; tell(f ? 'front' : 'behind'); } }; at(); setInterval(at, 200); }
const Q = new URLSearchParams(location.search); const ROW = (Q.get('row') || '').split(',').filter(Boolean); tell('page', { page: location.pathname.slice(1, -5) }); document.title = 'Test row';
const over = () => { if (!ROW.length) return; const [head, ...rest] = ROW; const [p, n] = head.split(':'); setTimeout(() => { const u = new URLSearchParams({ run: Q.get('run') || '', row: rest.join(','), n: n || '' }); location.href = p + '.html?' + u; }, 500); };
let fin = false; const finish = (o) => { if (fin) return; fin = true; tell('done', o); over(); }; /** After so many seconds the page gives up and goes on, so that nobody is stuck for ever. */
const limit = (sec, score = () => ({})) => setTimeout(() => { if (fin) return; fin = true; tell('late', score()); over(); }, sec * 1000); const el = (tag, o = {}, on) => { const e = document.createElement(tag); const { style, ...r } = o; Object.assign(e, r); if (style) e.style.cssText = style; if (on) on.append(e); return e; }; const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
