'use strict';
/** A made-up day for the plans: a clock that only moves when the test says so, a disk that can break, an AI that does what it is told to. */
const core = require('../..'); const { createSchedule } = require('../../app/lib/schedule'); const { publicOf, namesPublic } = require('../../app/lib/public-lines'); const { SAYS_AI } = require('../../app/lib/standby');
const wall = (at, zone) => { const s = new Date(at).toLocaleString('sv-SE', { timeZone: zone }); return `${s.slice(0, 10)}T${s.slice(11, 16)}`; };
const atWall = (w, zone) => { const g = Date.parse(`${w}:00Z`); for (let t = g - 54000000; t <= g + 54000000; t += 900000) if (wall(t, zone) === w) return t; throw new Error(`no such time: ${w}`); };
/** @param {object} o { start: '2026-12-25T07:50', zone, asks: "ask first"?, disk: what a run before this one left, job(x) → { status, message } | null (null: it never ends) */
function day({ start = '2026-12-25T07:50', zone = 'Europe/Warsaw', asks = true, disk = { v: null }, job = null, t = null, hands = null, ...more } = {}) {
  const d = { t: t === null ? atWall(start, zone) : t, zone, asks, disk, events: [], jobs: [], busy: false, inCall: false, breaks: false, timers: [], spoken: [], awake: [], writes: 0 };
  const calm = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); for (let i = 0; i < 60; i++) await Promise.resolve(); };
  const timer = { set: (f, ms) => { const x = { f, at: d.t + ms }; d.timers.push(x); return x; }, clear: (x) => { d.timers = d.timers.filter((y) => y !== x); } };
  d.make = () => { d.s = createSchedule({ core, log: (x) => (d.logged = d.logged || []).push(x), keep: { read: () => (d.disk.v ? JSON.parse(d.disk.v) : null), write: (v) => { if (d.breaks) throw new Error('no space left'); d.writes++; d.disk.v = v ? JSON.stringify(v) : null; if (d.onWrite) d.onWrite(v); } }, emit: (e) => { d.events.push(e); if (d.onEvent) d.onEvent(e); }, busy: () => d.busy, calls: () => d.inCall, asksFirst: () => d.asks, zone: () => d.zone, locale: () => 'en-GB', days: () => 2, awake: (on) => d.awake.push(on), publicOf, namesPublic, saysAI: SAYS_AI, asksBack: core.sending.asks, now: () => d.t, sleep: (ms) => new Promise((r) => timer.set(r, ms)), timer, hands: hands ? () => hands : null, speak: async (x) => { d.spoken.push(x); return true; },
    run: async (x) => { if (d.refuses) return { ok: false, error: d.refuses }; d.jobs.push({ ...x, at: wall(d.t, d.zone), ms: d.t }); d.busy = true; let end; const done = new Promise((r) => { end = (v) => { d.busy = false; r(v); }; }); d.end = end; const v = await (job ? job(x, d) : { status: 'done', message: 'Done.' }); if (v) end(v); return { ok: true, done }; }, ...more }); d.book = d.s.book; return d.s; };
  /** The clock goes on, and what is due on the way happens. */
  d.go = async (ms) => { const end = d.t + ms; await calm(); for (;;) { const n = d.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!n) break; d.timers = d.timers.filter((x) => x !== n); d.t = Math.max(d.t, n.at); n.f(); await calm(); } d.t = end; await calm(); }; d.until = (w) => d.go(atWall(w, d.zone) - d.t);
  /** Asleep: no timer runs, the clock does. Awake again, the ones that are due come at once. */
  d.sleep = async (w) => { const s = atWall(w, d.zone); const by = s - d.t; d.t = s; for (const x of d.timers) if (x.at < s) x.at = s; await d.go(Math.min(1, by)); };
  /** It fell over: nothing is ended or written any more. What is on the disk is all that is left. */
  d.crash = () => { d.timers = []; d.s.close(); d.busy = false; d.make(); d.s.wake(); return d.s; };
  d.say = (op, x, said = (x && x.said) || 'do it', heard = []) => d.book.take({ op, n: (x && x.n) || 0, x: { said, lang: 'en', ...(x || {}) } }, [said, ...heard]); d.add = (x, said) => { const r = d.say('add', x, said); if (!r.ok) throw new Error(JSON.stringify(r)); return d.book.get(r.n); }; d.yes = (t2) => d.book.yes(t2);
  d.show = () => d.s.show(); d.last = (kind = 'schedule') => d.events.filter((e) => e.kind === kind).at(-1); d.wall = () => wall(d.t, d.zone); d.calm = calm; d.make(); d.s.wake(); return d;
}
/** What the hands do in a job, against the guard of the plan: chat with its headline, field and button. */
function chat(planned, { who = 'Anna Berg', value = '', list = [], button = 'Send', cmd = null, extra = [], app = { name: 'Signal' } } = {}) {
  const el = (label, kind, x, y, w = 200, more = {}) => ({ label, kind, role: kind === 'field' ? 'AXTextArea' : kind === 'button' ? 'AXButton' : 'AXStaticText', value: '', enabled: true, frame: { x, y, w, h: 24 }, ...more }); const field = el('Message', 'field', 400, 700, 500, { value });
  const elements = [...list.map((n, i) => el(n, 'text', 40, 200 + i * 50)), el(who, 'heading', 420, 110), ...extra, field, el(button, 'button', 960, 700, 60)]; const press = elements.find((e) => e.label === button);
  return planned.check({ command: cmd || { cmd: 'click' }, element: cmd ? null : press, focused: field, app, verdict: cmd && cmd.cmd === 'key' ? { rule: 'chat-return' } : {}, elements });
}
module.exports = { day, chat, wall, atWall, core };
