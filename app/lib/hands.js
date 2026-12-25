'use strict';
/**
 * Hands that need no AI: they look at one chosen window, find a chat by the name of the person, write a text that is ready, start a call, take one and end it.
 * They work by the names of the controls, the same in every app that tells them. Standby uses them to look, for nothing; the emergency mode to call when no AI
 * answers. A public emergency service is never called. Nothing goes out unless the headline of the open chat says that it is this person's.
 */
const { publicOf } = require('./public-lines');
const wait = (ms) => new Promise((r) => { const t = setTimeout(r, ms); if (t.unref) t.unref(); });

/** @param {object} o { core, make: () → an agent, sleep?, now?, open?(url), makeWay?(points): the own floating window lets the click through, host?: its process } */
function createHands({ core, make, sleep = wait, now = Date.now, open = null, makeWay = null, host = 0 }) {
  const { rowOf, openChat, callState, calls, text, isField, finds, under, named, plain } = core.people; const { hostOf } = core.fence;
  let agent = null; let beside = ''; let line = Promise.resolve(); const the = () => agent || (agent = make());
  /** With a pointer of their own where the system has that: the keys go to the app they are meant for, whichever window has the keyboard, our own question too. */
  const aside = (f) => async () => { const n = the().native; const on = typeof n.beside === 'function' && typeof n.person === 'function'; if (on) await n.beside(true, { host }); try { return await f(); } finally { beside = ''; if (on) { try { await n.beside(false); } catch (_) {} } } };
  /** One thing at a time: what is pressed belongs to the last look. */
  const one = (f) => { const r = line.then(f, f); line = r.catch(() => {}); return r; };
  const no = (why) => ({ ok: false, why });
  const at = (place, url) => { if (!place.page) return true; return !!url && hostOf(url) === hostOf(place.page); };
  async function see(place) {
    try {
      const { snapshot: s } = await the().see({ app: place.app, maxElements: 400, budgetMs: 1500, full: true }); const url = s.page || (s.app && s.app.url) || '';
      if (place.page && !at(place, url)) return { ...no(`${place.page} is not the page that is open in ${place.app}`), elements: [], url }; return { ok: true, elements: s.elements || [], url, app: s.app || {} };
    } catch (e) { return { ...no(/not running|no_app|not found/i.test(String(e && (e.code || e.message))) ? `${place.app} is not open` : `${place.app} cannot be read (${String((e && e.message) || e).slice(0, 80)})`), elements: [] }; }
  }
  /** Our own window lies over everything, at the lower edge, where a chat has its field: it lets the click through, and what was clicked is known, so that our own "I am OK" is never pressed by us. */
  let last = null; const over = async (x, y) => { last = { x, y, at: now() }; if (makeWay) { try { await makeWay([{ x, y }]); } catch (_) {} } last.at = now(); };
  const mine = (x, y) => !!last && now() - last.at < 1200 && Math.abs(x - last.x) <= 4 && Math.abs(y - last.y) <= 4;
  const press = async (el, how = 'press') => { if (el.frame) await over(Math.round(el.frame.x + el.frame.w / 2), Math.round(el.frame.y + el.frame.h / 2)); await the().act(el.id, { action: how }); };
  /** The app in front, and the right page in it. */
  async function front(place) {
    const n = the().native; if (n.activate) { try { const a = await n.activate(place.app, { waitMs: 3000 }); beside = a && a.beside ? place.app : ''; } catch (_) { return no(`${place.app} cannot be brought to the front`); } } await sleep(250);
    let v = await see(place); if (v.ok || !place.page) return v; if (!core.gate.isBrowser({ name: place.app })) return v;
    const key = process.platform === 'darwin' ? 'cmd' : 'ctrl'; await n.key({ combo: `${key}+t` }); await sleep(400); await n.key({ combo: `${key}+l` }); await sleep(200); await n.type({ text: place.page }); await n.key({ combo: 'return' });
    for (const t0 = now(); now() - t0 < 15000;) { await sleep(500); v = await see(place); if (v.ok && v.elements.length > 8) return v; } return v;
  }
  const rows = (v, person) => { const top = under(v.elements); const c = openChat(v.elements, [person]); const x = c.field ? c.field.frame.x - 40 : Infinity; return v.elements.filter((e) => e.frame && e.frame.y > top && !isField(e) && e.frame.x < x && rowOf(text(e), person) !== null); };
  /** The chat with this person, open. A row whose name goes on ("Rahul Mehra Office") is tried and left again: only the headline counts. */
  async function chat(place, person) {
    let v = await front(place); if (!v.ok) return v; const is = () => { const c = openChat(v.elements, [person]); return c.who ? { ok: true, chat: c, view: v } : null; }; let r = is(); if (r) return r;
    const settle = async (ms = 3000) => { for (const t0 = now(); now() - t0 < ms;) { await sleep(250); v = await see(place); r = v.ok && is(); if (r) return r; } return null; };
    const tried = new Set(); const others = []; const all = async () => { for (let i = 0; i < 4; i++) { const next = rows(v, person).filter((e) => !tried.has(text(e))).sort((a, b) => Number(named(text(b), person)) - Number(named(text(a), person)))[0]; if (!next) return null; tried.add(text(next)); try { await press(next); } catch (_) { continue; } const ok = await settle(); if (ok) return { ...ok, others }; const h = ((openChat(v.elements || [], [person]).head) || []).find((t) => rowOf(t, person)); if (h) others.push(h); } return null; };
    r = await all(); if (r) return r;
    const find = v.elements.find((e) => isField(e) && finds(e) && e.frame.y > under(v.elements) && !/address|url/i.test(text(e))); if (!find) return { ...no(`no chat with ${person.name} was found in ${place.page || place.app}`), others };
    try { await press(find, 'click'); await sleep(200); await the().native.type({ text: person.name }); } catch (_) { return no('the field to search in did not take the name'); } await sleep(1200); v = await see(place); r = await all(); return r || { ...no(`no chat with ${person.name} was found in ${place.page || place.app}`), others };
  }
  /** Beside the person the keys go to that app itself, whichever one is in front. */
  const inFront = async (place) => { const n = the().native; if (!n.front || beside === place.app) return true; try { const f = await n.front(); const name = ((f && f.front) || f || {}).name || ''; return !name || core.fence.same(name, place.app); } catch (_) { return false; } };
  /** Nearly all the words of the text: a spelling that the system "corrects" does not stop a call for help. A look cuts a long value and ends it with "…": then its beginning counts. */
  const holds = (value, words) => { const cut = /(?:…|\.\.\.)\s*$/.test(String(value || '')); const a = plain(value).split(' ').filter(Boolean); let b = plain(words).split(' ').filter(Boolean); if (cut && a.length > 6 && a.length < b.length) { a.pop(); b = b.slice(0, a.length); } return b.length > 0 && b.filter((x) => a.includes(x)).length >= Math.ceil(b.length * 0.8); };
  /** The keyboard into this field: with a pointer of its own a real click, which works whichever window is in front. */
  const into = async (field, second) => { const n = the().native; if (beside && n.clickAt && !second) { const x = Math.round(field.frame.x + Math.min(field.frame.w / 2, 120)); const y = Math.round(field.frame.y + field.frame.h / 2); await over(x, y); await n.clickAt({ button: 'left', clicks: 1, x, y }); } else await press(field, 'click'); };
  /** Writes this text to this person and sends it. It says "sent" only when the text stood in the field, and then stands in the chat. */
  async function write(place, person, words) {
    const r = await chat(place, person); if (!r.ok) return r; const one1 = String(words).replace(/\s*\n+\s*/g, ' ').trim(); const key = process.platform === 'darwin' ? 'cmd' : 'ctrl'; const inChat = (v) => { const c = openChat(v.elements || [], [person]); return { c, times: c.lines.filter((l) => holds(l, one1)).length }; };
    const before = inChat(r.view).times; let field = r.chat.field; let v = null; let c = null;
    for (let i = 0; i < 2; i++) {
      try { await into(field, i > 0); } catch (_) { return no('the field for the message cannot be used'); } await sleep(200); if (!(await inFront(place))) return no(`${place.app} is not in front`); if (String(field.value || '').trim()) { await the().native.key({ combo: `${key}+a` }); await sleep(80); }
      await the().native.type({ text: one1, prose: true }); await sleep(250); v = await see(place); c = openChat(v.elements || [], [person]); if (!v.ok || !c.who) return no('the chat was no longer open, so nothing was sent'); if (holds(c.field.value, one1)) break; field = c.field; if (i) return no('the field did not take the text, so nothing was sent');
    }
    const x = c.field.frame; const send = v.elements.find((e) => /button/i.test(`${e.kind} ${e.role}`) && core.gate.decide({ command: { cmd: 'click' }, element: e, app: v.app }).category === 'send' && Math.abs(e.frame.y - x.y) < 90 && e.frame.x > x.x);
    try { if (send) await press(send); else await the().native.key({ combo: 'return' }); } catch (_) { return no('the message could not be sent'); }
    for (let i = 0; i < 6; i++) { await sleep(500); const w = await see(place); const now1 = inChat(w); if (w.ok && now1.c.field && !holds(now1.c.field.value, one1) && now1.times > before) return { ok: true }; if (i === 5) return now1.c.field && holds(now1.c.field.value, one1) ? no('the message still stands in its field') : { ...no('it cannot be seen in the chat whether the message went out'), unsure: true }; }
    return no('the message could not be sent');
  }
  const phone = (el) => (/video/i.test(text(el)) ? 1 : 0);
  /** Finds the button that calls this person; `practice`: finds it and leaves it alone. */
  async function call(place, person, { practice = false } = {}) {
    if (publicOf({ ...person, page: place.page })) return no('a public emergency service is never called by SwoopDive on its own');
    if (place.app === 'phone') { const n = String(person.number || '').replace(/[^\d+*#]/g, ''); if (!n) return no('there is no number'); if (practice) return { ok: true, button: `tel:${n}` }; if (!open) return no('this computer cannot open a phone number'); await open(`tel:${n}`); return { ok: true }; }
    const r = await chat(place, person); if (!r.ok) return r; const y = Math.min(...(r.chat.head || []).length ? r.view.elements.filter((e) => named(text(e), person) && e.frame.x > r.chat.field.frame.x - 80).map((e) => e.frame.y) : [0]);
    const buttons = r.view.elements.filter((e) => /button|link|menu/i.test(`${e.kind} ${e.role}`) && calls(text(e)) && (!Number.isFinite(y) || Math.abs(e.frame.y - y) < 120)).sort((a, b) => phone(a) - phone(b)); if (!buttons.length) return no(`there is no button for a call in the chat with ${person.name}`);
    if (practice) return { ok: true, button: text(buttons[0]) }; try { await press(buttons[0]); } catch (_) { return no('the button for the call did not work'); } return { ok: true, button: text(buttons[0]) };
  }
  let clocks = []; let ticks = false;
  const state = async (place, folk) => {
    const v = await see(place); if (!v.ok) return v; const s = callState(v.elements, folk); if (!s.clocks) { clocks = []; ticks = false; return { ok: true, ...s }; }
    // The time of a call goes on between two looks. Once it did, the call is on until its window is gone.
    if (s.clocks.some((c) => clocks.some((k) => k.at === c.at && c.s > k.s && c.s - k.s < 15))) ticks = true; clocks = s.clocks; return { ok: true, ...s, state: ticks ? 'on' : s.state };
  };
  async function answer(place, folk) { const s = await state(place, folk); if (!s.ok || s.state !== 'rings' || !s.who) return no('nobody whom the user named is calling'); try { await press(s.take); } catch (_) { return no('the call could not be taken'); } return { ok: true, who: s.who }; }
  async function hangUp(place, folk) { const s = await state(place, folk); if (!s.ok || !s.end) return no('there is no call to end'); try { await press(s.end); } catch (_) { return no('the call could not be ended'); } return { ok: true }; }
  return {
    look: (place) => one(() => see(place)), chat: (p, who) => one(aside(() => chat(p, who))), write: (p, who, t) => one(aside(() => write(p, who, t))), call: (p, who, o) => one(aside(() => call(p, who, o))), state: (p, folk) => one(() => state(p, folk)), answer: (p, folk) => one(aside(() => answer(p, folk))), hangUp: (p, folk) => one(aside(() => hangUp(p, folk))),
    /** The user's own keys, clicks and mouse, as they happen; what SwoopDive does itself is not among them. */
    input(fn) { const m = the().monitor; if (!m) return () => {}; m.start(); return m.on((e) => { if (e.type === 'input' || e.type === 'stop') fn(e.type === 'stop' ? 'key' : e.kind); }) || (() => {}); },
    /** Was it our own hands that clicked there just now? */
    mine,
    warm: () => Promise.resolve().then(() => the().native.ping()).catch(() => {}), async close() { const a = agent; agent = null; if (a) await a.close(); },
  };
}
module.exports = { createHands };
