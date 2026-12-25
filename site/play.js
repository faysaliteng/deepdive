// A model of SwoopDive's bar to play with: four orders, the switch "Ask first" / "Auto", a yes in any of these languages. Nothing of it leaves the page.
(() => {
  const stage = document.getElementById('stage'); if (!stage) return; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORDERS = [
    { lang: 'en', say: 'Write Lena that we come on Friday', name: 'English', kind: 'mail', app: 'Post', title: 'Weekend by the sea', old: 'Lena: Will you come on Friday or on Saturday?', to: 'To: lena@brandt.example', first: 'Reply', last: 'Send',
      text: 'Hi Lena,\n\nwe come on Friday. See you then!\n\nBest, Sam', ask: 'The mail to Lena is ready. Shall I send it?', yes: 'Yes, send it', change: 'Make it warmer', next: 'Dear Lena,\n\nwe are looking forward to it so much! We come on Friday. What can we bring?\n\nBest, Sam', again: 'It is warmer now, and not sent yet. Shall I send it?', done: 'The mail to Lena is sent.', sent: 'Your mail to lena@brandt.example is sent.' },
    { lang: 'hi', say: 'प्रिया को लिखो कि मैं रविवार को पाँच बजे आऊँगी', name: 'Hindi: write Priya that I come on Sunday at five', kind: 'chat', app: 'Talkie', title: 'Priya', old: 'Priya: When will you come?', to: 'Message', last: 'Send',
      text: 'मैं रविवार को पाँच बजे आऊँगी।', ask: 'प्रिया के लिए संदेश लिख दिया है, अभी भेजा नहीं है। क्या भेज दूँ?', yes: 'हाँ, भेज दो', change: 'थोड़ा और प्यार से लिखो', next: 'प्यारी प्रिया, मैं रविवार को पाँच बजे आऊँगी। तुमसे मिलने का इंतज़ार है!', again: 'बदल दिया है, अभी भेजा नहीं है। क्या भेज दूँ?', done: 'प्रिया को संदेश भेज दिया है।', sent: 'Sent to Priya' },
    { lang: 'bn', say: 'আমার আসাম চা লাগবে, দুই প্যাকেট', name: 'Bengali: I need Assam tea, two packets', kind: 'shop', app: 'Haat Bazaar', title: 'Your order', last: 'Place order', n: 2,
      ask: 'আসাম চা, ২ প্যাকেট, ডেলিভারি সহ মোট ₹৪০০। কিনব?', yes: 'হ্যাঁ, কিনে ফেলো', change: 'তিন প্যাকেট করো', more: 3, again: 'এখন ৩ প্যাকেট, ডেলিভারি সহ মোট ₹৫৮০। কিনব?', done: 'কেনা হয়ে গেছে।', sent: 'Thank you, your order is placed.' },
    { lang: 'de', say: 'Schreib Lena, dass wir am Freitag kommen', name: 'German: write Lena that we come on Friday', kind: 'mail', app: 'Post', title: 'Wochenende am Meer', old: 'Lena: Kommt ihr am Freitag oder am Samstag?', to: 'An: lena@brandt.example', first: 'Antworten', last: 'Senden',
      text: 'Hallo Lena,\n\nwir kommen am Freitag. Bis dann!\n\nViele Grüße, Sam', ask: 'Die Mail an Lena ist fertig. Soll ich sie abschicken?', yes: 'Ja, schick es ab', change: 'Schreib es herzlicher', next: 'Liebe Lena,\n\nwir freuen uns so sehr! Wir kommen am Freitag. Was können wir mitbringen?\n\nViele Grüße, Sam', again: 'Sie ist jetzt herzlicher. Soll ich sie abschicken?', done: 'Die Mail an Lena ist abgeschickt.', sent: 'Deine Mail an lena@brandt.example ist gesendet.' },
  ];
  const YES = /^\W*(yes|yeah|yep|ok|okay|sure|do it|send it|buy it|go ahead|ja|jawohl|schick|kauf|oui|s[ií]|sì|sim|да|так|tak|evet|haa?n|ji|हाँ|हां|जी|ठीक|भेज|खरीद|হ্যাঁ|জি|ঠিক|পাঠি|কিনে|نعم|بله|はい|네|예|是|好)/iu;
  const make = (tag, cls, ...inner) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inner); return e; }; const button = (cls, text) => { const b = make('button', cls, text); b.type = 'button'; return b; };
  let made = 0; const pointer = () => { const t = document.createElement('div'); const n = ++made; t.innerHTML = '<svg viewBox="-3 -3 30 38" width="30" height="38" aria-hidden="true"><defs><linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1accb8"/><stop offset="1" stop-color="#082e6b"/></linearGradient><clipPath id="cut"><path d="M0 0v28.7l6.7-6.3 4.5 10.9 5-2.1-4.4-10.5h9z"/></clipPath></defs><path d="M0 0v28.7l6.7-6.3 4.5 10.9 5-2.1-4.4-10.5h9z" fill="url(#deep)" stroke="#fff" stroke-width="3.6" stroke-linejoin="round" paint-order="stroke"/><path clip-path="url(#cut)" d="M-2 16c2.600-3 5.200-3 7.800 0s5.200 3 7.800 0 5.200-3 7.800 0" fill="none" stroke="#fff" stroke-width="1.900" opacity=".9"/></svg>'; t.innerHTML = t.innerHTML.replace(/(id="|url\(#)(deep|cut)/g, `$1$2${n}`); return t.firstChild; };
  window.swoopPointer = pointer;

  // The desk: an app, the pointer, the bar
  const app = make('div', 'app'); app.setAttribute('aria-hidden', 'true'); const hand = make('div', 'hand', pointer()); hand.setAttribute('aria-hidden', 'true');
  const orb = make('span', 'orb'); const logo = make('img'); logo.src = document.querySelector('.brand img').src; logo.alt = ''; orb.append(logo);
  const state = make('strong', 'state', 'Working'); const rest = button('rest', 'Pause'); const stop = button('stop', 'Stop'); const field = make('input'); field.type = 'text'; field.autocomplete = 'off'; field.placeholder = 'What next?'; field.setAttribute('aria-label', 'Answer in the model of the bar');
  const sends = button('sends', 'Ask first'); sends.setAttribute('aria-pressed', 'false'); sends.title = 'Ask first or Auto';
  const row = make('form', 'row', orb, state, rest, stop, field, sends); const told = make('p', 'told'); const then = make('p', 'then'); const yes = button('yes', ''); const change = button('', ''); const answer = make('p', 'answer', yes, change); const done = make('ol');
  const box = make('div', 'box', row, told, then, answer, done); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'A model of SwoopDive’s bar');
  const desk = make('div', 'desk', app, hand, box); const orders = make('ul', 'orders'); const picks = ORDERS.map((o, i) => { const s = make('span', '', o.say); s.lang = o.lang; const b = button('', ''); b.append(s, make('span', '', o.name)); b.onclick = () => start(i, true); orders.append(make('li', '', b)); return b; });
  const fine = make('p', 'fine', 'A model that knows these four orders; nothing you do here leaves your browser. The apps in it are made up.'); fine.style.marginTop = '16px';
  stage.append(desk, orders, fine); stage.hidden = false;

  let auto = false; let run = 0; let now = null; let paused = false; let mine = false; let asked = 0;
  const show = (e, on) => { e.hidden = !on; };
  const tell = (text, lang, cls = '') => { told.textContent = text; told.lang = lang; told.className = `told ${cls}`; show(told, !!text); };
  // The box changes its place: it glides there from where it was.
  const look = (name) => { const a = box.getBoundingClientRect(); box.className = `box ${name}`; if (calm || innerWidth < 900) return; const b = box.getBoundingClientRect(); const x = a.left + a.width / 2 - b.left - b.width / 2; const y = a.top - b.top; if (Math.abs(x) + Math.abs(y) > 4) box.animate([{ transform: `translate(${x}px,${y}px)`, opacity: 0.75 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.3,.7,.2,1)' }); };
  const wait = async (ms, id) => { for (let left = calm ? 0 : ms; left > 0 || paused; left -= 40) { await new Promise((r) => setTimeout(r, 40)); if (paused) left += 40; if (id !== run) throw new Error('over'); } if (id !== run) throw new Error('over'); };
  const go = async (sel, id) => { const t = app.querySelector(sel); if (!t) return; const d = desk.getBoundingClientRect(); const r = t.getBoundingClientRect(); hand.style.transform = `translate(${r.left - d.left + (sel === '.write' ? r.width * 0.72 : Math.min(r.width / 2, 60))}px,${r.top - d.top + (sel === '.write' ? r.height * 0.62 : Math.min(r.height / 2, 24))}px)`; await wait(680, id); hand.classList.remove('click'); void hand.offsetWidth; hand.classList.add('click'); t.classList.add('hit'); await wait(260, id); t.classList.remove('hit'); };
  const line = (text) => { done.append(make('li', '', text)); while (done.children.length > 5) done.firstChild.remove(); show(done, true); };
  const step = (nowDoing, nextUp) => { tell(nowDoing, 'en'); then.textContent = nextUp ? `Next: ${nextUp}` : ''; show(then, !!nextUp); };

  const el = (cls, text) => make('div', cls, text || ''); const part = (tag, cls, text, lang) => { const e = make(tag, cls, text); if (lang) e.lang = lang; return e; };
  const paint = (o) => {
    const dots = [make('i'), make('i'), make('i')]; const inside = make('div', 'in', part('h5', '', o.title, o.kind === 'mail' ? o.lang : 'en'));
    if (o.kind === 'shop') { const r = make('dl', 'rows'); inside.append(r); count(o, 0, r); inside.append(part('span', 'b last', o.last)); } else { inside.append(part('p', 'old', o.old, o.kind === 'mail' ? o.lang : 'en')); if (o.first) inside.append(part('span', 'b first', o.first, o.lang)); else page(o, inside); }
    app.replaceChildren(make('div', 'bar', ...dots, o.app), inside);
  };
  const page = (o, inside) => inside.append(part('p', 'to', o.to, o.lang), part('div', 'write', '', o.lang), part('span', 'b last', o.last, o.kind === 'mail' ? o.lang : 'en'));
  const count = (o, n, r = app.querySelector('.rows')) => { const L = n ? [[`Assam tea, 250 g, ${n} packets`, `₹${180 * n}`], ['Delivery', '₹40'], ['Total', `₹${180 * n + 40}`]] : [['The cart is empty', '₹0']]; r.replaceChildren(...L.map(([a, b], i) => make('div', i === 2 ? 'sum' : '', make('dt', '', a), make('dd', '', b)))); };
  const type = async (text, id) => { const w = app.querySelector('.write'); w.textContent = ''; if (calm) { w.textContent = text; return; } const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((x) => x.segment); for (let i = 0; i < parts.length; i += 3) { w.textContent += parts.slice(i, i + 3).join(''); await wait(40, id); } };

  const question = (o, id, text) => { look('asks'); tell(text, o.lang); show(then, false); yes.textContent = o.yes; yes.lang = o.lang; change.textContent = o.change; change.lang = o.lang; show(change, !o.changed); show(answer, true); show(done, false); field.placeholder = 'Say yes, or what to change'; if (mine && innerWidth >= 900) yes.focus({ preventScroll: true }); };
  const finish = async (o, id) => {
    show(answer, false); field.value = ''; field.placeholder = 'Tell it something'; look('works'); state.textContent = 'Working'; show(done, done.children.length > 0);
    if (auto && o.kind === 'shop') for (let s = 3; s > 0; s--) { step(`It pays in ${s} s. Stop or Escape twice ends it.`, ''); await wait(1000, id); }
    step(`Clicks “${o.last}”`, 'Looks whether it worked'); await wait(420, id); await go('.last', id); app.querySelector('.in').prepend(part('p', 'sent', o.sent, o.kind === 'mail' ? o.lang : 'en')); line(`Clicked “${o.last}”`); await wait(700, id); over(o.done, o.lang, 'done');
  };
  const over = (text, lang, cls = '') => { now = null; paused = false; look(cls); tell(text, lang); show(then, false); show(answer, false); show(done, false); field.placeholder = 'What next?'; field.value = ''; for (const b of picks) b.setAttribute('aria-pressed', 'false'); };
  const start = async (i, byHand) => {
    const o = { ...ORDERS[i] }; const id = ++run; now = o; paused = false; rest.textContent = 'Pause'; mine = byHand; told.setAttribute('role', byHand ? 'status' : 'none'); picks.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    try {
      done.replaceChildren(); show(done, false); show(answer, false); show(then, false); tell('', 'en'); paint(o); look(''); field.lang = o.lang; field.value = '';
      if (!calm) { const s = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(o.say)].map((x) => x.segment); for (let k = 0; k < s.length; k += 2) { field.value += s.slice(k, k + 2).join(''); await wait(40, id); } await wait(420, id); }
      field.value = ''; field.placeholder = 'Tell it something'; state.textContent = 'Working'; look('works');
      if (o.kind === 'shop') { step('Puts two packets into the cart', 'Fills in the address and the card'); await wait(900, id); count(o, o.n); line('Found Assam tea, 250 g'); line('Put 2 packets into the cart'); step('Reads the order once more', auto ? 'Pays' : 'Asks you'); await wait(1000, id); line('Read the order again'); } else {
        if (o.first) { step(`Clicks “${o.first}”`, 'Writes the answer'); await wait(500, id); await go('.first', id); app.querySelector('.first').remove(); page(o, app.querySelector('.in')); line(`Clicked “${o.first}”`); } else { step('Clicks into the message', 'Writes it'); await wait(500, id); await go('.write', id); line('Clicked into the message'); }
        step(o.kind === 'mail' ? 'Writes the answer' : 'Writes the message', auto ? `Clicks “${o.last}”` : 'Asks you'); await type(o.text, id); line('Wrote it'); await wait(500, id);
      }
      if (auto) await finish(o, id); else question(o, id, o.ask);
    } catch { /* another order came, or a stop */ }
  };
  const alter = async () => {
    const o = now; if (!o) return; const id = ++run; o.changed = true; mine = true; told.setAttribute('role', 'status');
    try { show(answer, false); look('works'); state.textContent = 'Working'; show(done, true); step('Changes what is open', auto ? '' : 'Asks you'); await wait(500, id); if (o.kind === 'shop') { await go('.rows', id); count(o, o.more); line('Changed it to 3 packets'); await wait(600, id); } else { await go('.write', id); await type(o.next, id); line('Wrote it anew'); await wait(400, id); } if (auto) await finish(o, id); else question(o, id, o.again); } catch { /* over */ }
  };
  const agree = () => { const o = now; if (!o) return; mine = true; told.setAttribute('role', 'status'); const id = ++run; finish(o, id).catch(() => {}); };
  const end = () => { if (!now) return; run++; over('Stopped. Nothing was sent.', 'en'); };

  yes.onclick = agree; change.onclick = alter; stop.onclick = end; rest.onclick = () => { paused = !paused; rest.textContent = paused ? 'Go on' : 'Pause'; state.textContent = paused ? 'It rests' : 'Working'; box.classList.toggle('paused', paused); };
  sends.onclick = () => { auto = !auto; sends.textContent = auto ? 'Auto' : 'Ask first'; sends.setAttribute('aria-pressed', String(auto)); if (!now) tell(auto ? 'Auto: one order does it all, sending included.' : 'Ask first: it waits for your yes before it sends or buys.', 'en'); else if (auto && !answer.hidden) agree(); };
  row.onsubmit = (e) => {
    e.preventDefault(); const t = field.value.trim(); if (!t) return; field.value = ''; told.setAttribute('role', 'status');
    if (now && !answer.hidden) { if (YES.test(t)) return agree(); if (!now.changed) return alter(); return tell('This model knows one change and a yes. The real one understands your own words.', 'en'); }
    if (now) return undefined; const i = ORDERS.findIndex((o) => o.say === t); if (i >= 0) return start(i, true); return tell('This model knows only the four orders below. The real one understands your own words.', 'en');
  };
  stage.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (Date.now() - asked < 900) end(); asked = Date.now(); });

  paint(ORDERS[0]); show(then, false); show(answer, false); show(done, false); tell('Choose an order below, or change the switch first.', 'en');
  // It starts by itself once, when it is seen, so that nobody looks at a picture that stands still.
  if (!calm && 'IntersectionObserver' in window) { const w = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; w.disconnect(); if (!run) start(0, false); }, { threshold: 0.6 }); w.observe(desk); }
})();
