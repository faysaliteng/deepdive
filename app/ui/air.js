'use strict';
/**
 * The voice button: a round button with a wave as loud as what the microphone hears, small buttons above it while the mouse rests there, and beside it, without a box, one thing at a time: what the
 * user says while they speak, what it does now, what came of it. Three lines at most, and it goes by itself. The mouse goes through the words to what lies beneath; app/main.js sees to that.
 */
const air = (() => {
  const LINES = 3; const POINTS = 7; const HALF = 17; const HIGH = 11; const el = (id) => document.getElementById(id); const root = el('box'); const out = el('air-text'); const still = matchMedia('(prefers-reduced-motion: reduce)');
  let last = null; let goes = 0; let told = false; let cut = false; const here = () => root.classList.contains('voice');
  /** The words are there or not: only then SwoopDive makes room for a click beneath them. */
  const seen = (on) => { out.classList.toggle('on', on); if (on !== told) { told = on; api.call('near', { text: on }); } };
  const fits = () => out.offsetHeight <= LINES * parseFloat(getComputedStyle(out).lineHeight) + 2; const words = (t) => [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(t)].map((x) => x.segment);
  /** What is too long ends with three dots; while somebody speaks the newest words count, so there it loses its beginning. */
  function lay({ text, tail }) {
    put(out, text); if (fits()) return false; const w = words(tail ? text.slice(-500) : text.slice(0, 500)); const first = (n) => { out.textContent = tail ? `…${w.slice(w.length - n).join('').trimStart()}` : `${w.slice(0, n).join('').replace(/[\s,;:.،।–-]+$/u, '')}…`; };
    let low = 0; let high = w.length; while (low < high) { const n = Math.ceil((low + high) / 2); first(n); if (fits()) low = n; else high = n - 1; } first(low); return true;
  }
  const reading = (t) => Math.max(4000, Math.min(14000, 2500 + 60 * t.length));
  function draw() { if (!here()) return; const l = last && (!last.until || last.until > Date.now()) ? last : null; if (!l) { seen(false); return; } cut = lay(l) && !l.tail && !working; el('mini-write').textContent = cut ? 'Read all' : 'Write'; seen(true); }
  /** `ms`: how long it stays, 0: until something else comes. */
  function say(text, { ms = reading(String(text || '')), tail = false } = {}) { clearTimeout(goes); last = text ? { text: String(text), tail, until: ms ? Date.now() + ms : 0 } : null; draw(); if (ms && text) goes = setTimeout(() => { last = null; seen(false); }, ms); }

  // The wave: how loud it was just now stands in the middle and runs outwards. Without a sound it is a line that lies still; nothing moves by itself.
  const want = new Array(POINTS).fill(0); const is = new Array(POINTS).fill(0); let phase = 0; let frame = 0; let heardAt = 0; let calmly = 0;
  const loud = (x) => { const p = (Math.abs(x) / HALF) * (POINTS - 1); const i = Math.floor(p); const k = (1 - Math.cos((p - i) * Math.PI)) / 2; return is[i] + ((is[i + 1] || 0) - is[i]) * k; };
  const line = (turn, part) => { let d = ''; for (let x = -HALF; x <= HALF; x += 0.5) d += `${d ? 'L' : 'M'}${x} ${(Math.sin(x * turn + phase) * loud(x) * HIGH * part * (1 - (x / HALF) ** 2)).toFixed(2)}`; return d; };
  const paint = () => { const [a, b] = el('wave').children; a.setAttribute('d', line(0.46, 1)); b.setAttribute('d', line(-0.62, 0.7)); root.style.setProperty('--loud', is[0].toFixed(2)); };
  function step() { frame = 0; if (Date.now() - heardAt > 200) want.fill(0); let moves = false; for (let i = 0; i < POINTS; i++) { const by = (want[i] - is[i]) * 0.35; is[i] = Math.abs(by) < 0.002 ? want[i] : is[i] + by; if (is[i] || want[i]) moves = true; } phase += is[0] * 0.45; paint(); if (moves) frame = requestAnimationFrame(step); }
  function level(l) {
    const t = Date.now(); if (still.matches) { want[0] = want[0] * 0.8 + l * 0.2; if (t - calmly > 400) { calmly = t; is.fill(want[0] < 0.02 ? 0 : want[0]); paint(); } heardAt = t; return; } // calm: it only gets higher and lower, now and then
    heardAt = t; want.pop(); want.unshift(l); if (!frame && (l || is.some(Boolean))) frame = requestAnimationFrame(step);
  }
  /** Nobody is listened to any more. */
  function rest() { want.fill(0); if (still.matches) { is.fill(0); paint(); } else if (!frame && is.some(Boolean)) frame = requestAnimationFrame(step); }

  /** One click starts and ends listening. While it works the small buttons are there at once, Stop first. Without voice it leads to where that is turned on. */
  function press() {
    if (working || checking) api.call('near', { open: true }); if (voiceOn) { api.call('listen', { from: 'bar' }); return; }
    say('Voice is not set up yet. You can turn it on in the window that opens now.', { ms: 9000 }); api.call('window', { page: 'look-voice' });
  }
  el('orb').addEventListener('click', (e) => { if (!e.detail) press(); }); // from a screen reader; the mouse is looked after where the whole thing is dragged (box.js)
  el('mini-stop').addEventListener('click', () => { if (working) api.call('stop'); else if (talking) api.call('unlisten'); else api.call('facts', { on: false }); });
  el('mini-write').addEventListener('click', () => (cut ? api.call('near', { read: true }) : write(true))); // the whole answer, or the field to write in
  el('mini-set').addEventListener('click', () => api.call('settings')); el('mini-go').addEventListener('click', () => api.call('rest', { on: false })); // it was paused with the shortcut or by a word
  let asked = 0; document.addEventListener('mousemove', () => { const t = Date.now(); if (!here() || t - asked < 30) return; asked = t; api.call('near'); });
  /** Where the button stands in its window: the text and the small buttons are on the sides that have room. */
  function shape(e) { root.classList.toggle('voice', e.shape === 'voice'); if (e.shape !== 'voice') { root.classList.remove('opened'); return; } told = null; root.dataset.text = e.left ? 'left' : 'right'; root.dataset.small = e.up ? 'above' : 'below'; buttons(); draw(); }
  const buttons = () => { el('mini-stop').hidden = !(working || talking || checking); el('mini-go').hidden = !(working && rests); el('mini-set').hidden = working && rests; el('orb').setAttribute('aria-pressed', String(talking)); el('orb').setAttribute('aria-label', talking ? 'Done talking' : 'Talk to SwoopDive'); };
  paint(); return { say, level, rest, press, shape, buttons, over: (on) => { buttons(); root.classList.toggle('opened', on); }, clear: () => say(''), text: () => (last ? last.text : '') };
})();
