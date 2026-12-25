'use strict';
/**
 * The book of the user's plans: what is to be done, when, whether they said yes to it, and what became of it. The AI writes lines (plans.js), the user changes them on the
 * page; both come through here, and here the time is worked out and every plan is looked at before it is kept. It says itself what was planned, in the language of the user.
 */
const MOST = 200; const TWELVE = new Set(['en', 'es', 'hi', 'bn', 'ur', 'ar', 'ko']); const SHOWN = 30;
const digits = (t) => String(t || '').normalize('NFKC').replace(/\p{Nd}/gu, (c) => { const n = c.codePointAt(0); let v = 0; while (v < 9 && /\p{Nd}/u.test(String.fromCodePoint(n - v - 1))) v++; return String(v); });
/**
 * @param {object} o { core, keep: { read, write }, now, zone() → 'Europe/Warsaw', locale() → 'pl-PL', asksFirst() → is a message held for a yes?, publicOf, saysAI, days() → how long what is over is kept }
 */
function createBook(o) {
  const { core, keep, now, zone, locale, asksFirst, publicOf, saysAI } = o; const S = core.schedule; const P = core.plans; let st = { v: 1, n: 0, seen: 0, zone: '', list: [], ...(keep.read() || {}) }; let bin = []; let doubted = '';
  // A record that cannot be read (a file of another version, a time zone that this computer does not know) would stop all the others.
  const whole = (t) => { try { const x = S.next(t.rule, t.last, zone()); return Number.isFinite(t.n) && Array.isArray(t.runs) && !!P.seal(t) && !!P.inShort(t) && !!P.facts(t, { zone: zone(), locale: locale(), at: x ? x.at : 0, after: t.last }) && !!S.keyOf(t.rule, now(), zone()) && (x ? Number.isFinite(x.at) : !!(t.state !== 'on' || t.later || t.now || t.open)); } catch (_) { return false; } };
  const all0 = Array.isArray(st.list) ? st.list : []; st.list = all0.filter(whole); const lost = all0.length - st.list.length;
  const save = () => { try { keep.write(st.list.length || st.n ? st : null); } catch (e) { throw Object.assign(new Error(String((e && e.message) || e)), { disk: true }); } };
  /** What cannot be written down on the disk is not changed here either, or it would be back after the next start: a message that was deleted would go out. */
  const kept = (f) => (...a) => {
    const n = st.n; const b = bin; const was = st.list.map((t) => [t, { ...t }]); try { return f(...a); } catch (e) { if (!e || !e.disk) throw e; for (const [t, c] of was) { for (const k of Object.keys(t)) delete t[k]; Object.assign(t, c); } st.list = was.map(([t]) => t); st.n = n; bin = b; return no(`it could not be written down on this computer (${e.message.slice(0, 120)}), so nothing was changed`); }
  }; const get = (n) => st.list.find((t) => t.n === Number(n)) || null; const base = (l) => String(l || 'en').toLowerCase().split('-')[0];
  const wallKey = (t, at = now()) => S.keyOf(t.rule, at, zone()); const next = (t) => (t.state === 'over' ? null : S.next(t.rule, t.last, zone())); const single = (t) => ['once', 'moment'].includes(t.rule.kind);
  /** Did the user agree to exactly this: this person, these words, this time? What only reminds them needs no yes; what an AI does then asks at that time. */
  const agreed = (t) => !P.SENDS.has(t.kind) || !asksFirst() || !!(t.yes && t.yes.by === 'user' && t.yes.seal === P.seal(t)); const waits = (t) => t.state !== 'over' && !agreed(t);
  const facts = (t) => { const x = next(t); return P.facts(t, { zone: zone(), locale: locale(), at: x ? x.at : 0, after: t.last }); }; const inShort = (t) => `${t.n}. ${P.inShort(t)}`;
  const no = (why, ask = '') => ({ ok: false, why, ...(ask ? { ask } : {}) });

  /** What does not look right in the light of the words themselves: a clock, a weekday or a day in them that the time has nothing of. Said once; whoever writes the same again means it. */
  function odd(x, rule) {
    const said = digits(x.said); const at = zone() && rule.kind === 'moment' ? null : rule; if (!at || !said) return ''; const clocks = [...said.matchAll(/(?<![\d.:/-])([01]?\d|2[0-4])([:.])([0-5]\d)(?![\d:/]|\.\d|\.(?=\s|$))/g)].filter((m) => m[2] === ':' || +m[3] > 12 || +m[3] === 0).map((m) => (+m[1] % 12) * 60 + +m[3]);
    if (x.at && clocks.length && (rule.times || (rule.time != null ? [rule.time] : [])).some((t) => !clocks.includes(t % 720))) return `the time ${[].concat(x.at).join(', ')} does not stand in their words “${x.said}”`;
    const names = []; try { for (let i = 0; i < 7; i++) { const w = new Intl.DateTimeFormat(x.lang || 'en', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 23 + i))).toLowerCase(); const stem = /[\p{Script=Han}\p{Script=Hangul}]/u.test(w) ? w.slice(0, w.startsWith('星期') ? 3 : 2) : w.length > 5 ? w.slice(0, -2) : w; if (new RegExp(`(?<![\\p{L}\\p{M}])${stem.replace(/[^\p{L}\p{M}]/gu, '.')}`, 'iu').test(said)) names.push(i + 1); } } catch (_) {}
    const mine = rule.kind === 'once' ? [S.weekday(S.day(rule.date))] : rule.kind === 'week' ? rule.days : null; if (names.length && mine && !names.some((d) => mine.includes(d))) return `their words name ${names.map((d) => S.FULL[d - 1]).join(' and ')}, and what you wrote is ${mine.map((d) => S.FULL[d - 1]).join(' and ')}${rule.kind === 'once' ? `, ${rule.date}` : ''}`;
    const days = [...said.matchAll(/(?<![\d.:])(\d{1,2})(?:st|nd|rd|th|日|일|号|號|\.(?=\s*\p{L}))/gu)].map((m) => +m[1]).filter((d) => d >= 1 && d <= 31); if (rule.kind === 'once' && days.length && !days.includes(+rule.date.slice(8))) return `their words name day ${days.join(' and ')}, and what you wrote is ${rule.date}`; return '';
  }
  /** The fields for the time that are left after a plan was made: from them the next change goes on. A day that was said as "tomorrow" is a date by now. */
  const left = (rule, x) => (rule.kind === 'once' ? { day: rule.date, at: S.clock(rule.time), ...(rule.zone ? { zone: rule.zone } : {}), ...(rule.second ? { second: 'second' } : {}) } : rule.kind === 'moment' ? (({ n, min }) => ({ day: S.iso(n), at: S.clock(min) }))(S.wall(rule.at, zone())) : { ...Object.fromEntries(P.TIME.filter((k) => x[k] !== undefined && x[k] !== '' && !['clear', 'second', 'weekday', 'day', 'in'].includes(k)).map((k) => [k, x[k]])), from: rule.from, ...(rule.until ? { until: rule.until } : {}) });
  /** How often a plan that ends after so many times still comes. */
  const more = (t) => { let k = t.last; let n = 0; while (n < 10000) { const x = S.next(t.rule, k, zone()); if (!x) break; n++; k = x.key; } return n; };
  /** The fields for the time after a change: what is new, on top of what was. */
  function merged(t, x) {
    const y = Object.fromEntries(P.TIME.filter((k) => x[k] !== undefined).map((k) => [k, x[k]])); const old = t.when; const { every, ...rest } = y; const comes = old.every && every === undefined;
    if (comes && (y.day || y.in)) return no(y.in ? 'that plan comes again and again, and “in” is for something that happens once: a new plan does it one more time, “from” changes its beginning, and "every":"" makes it happen once' : 'that plan comes again and again, and “day” is for something that happens once: “on” changes its days, “from” its beginning, and "every":"" makes it happen once'); if (y.in && !y.every) return { x: { in: y.in } };
    if (every && every !== old.every) return { x: { at: old.at, zone: old.zone, until: old.until, ...y } }; if (every === '') return { x: { at: old.at, zone: old.zone, ...rest } }; const z = { ...old, ...y }; if (comes && t.rule.end && y.times === undefined) z.times = more(t); if (y.until) delete z.times; if (y.times) delete z.until; if (!comes && !old.every) { delete z.from; delete z.until; } return { x: z };
  }
  const halfDay = (t) => (t == null ? null : S.minutes(String([].concat(t)[0])) >= 720);

  /** One plan out of what the AI or the page wrote. `page`: the user filled it in themselves, so nothing has to be proven from their words, and it is their yes. */
  function put(x, heard, { was = null, page = false } = {}) {
    if (!page && !P.theirs(x.said, heard)) return no(x.said ? `“said” holds words that the user never said (${P.short(x.said, 80)}): copy theirs for it, as they stand` : '“said” is missing: the user\'s own words for it, copied as they stand'); if (x.clear && !page && (!P.theirs(x.clear, heard) || !/\p{L}/u.test(x.clear))) return no('“clear” holds the user\'s own words that tell morning from evening, or it is left out');
    const d = P.deedOf(x, { was, publicOf, saysAI, heard: page ? [x.address || ''] : heard }); if (!d.ok) return d; const timed = !was || P.TIME.some((k) => x[k] !== undefined && k !== 'clear'); let rule = was && was.rule; let when = was && was.when; let last = was ? was.last : '';
    if (timed) {
      const m = was ? merged(was, x) : { x }; if (!m.x) return m; const near = was && x.at !== undefined && halfDay(x.at) === halfDay(was.when.at); const r = S.make({ ...m.x, said: x.said, clear: page || x.at === undefined || near ? 'yes' : x.clear }, { now: now(), zone: zone(), twelve: TWELVE.has(base(d.deed.lang)) }); if (!r.ok) return r;
      if (!page && x.day && /\d-\d/.test(x.day) && !x.weekday && !x.zone) { const o1 = odd({ said: x.said, lang: d.deed.lang }, { kind: 'once', date: r.rule.date || '2026-01-01' }); if (r.rule.date && /^their words name \p{Lu}/u.test(o1)) return no(o1, `${o1.replace(/, and what you wrote is /, ', but that date is a ')}. Which of the two is right?`); }
      const doubt = page ? '' : odd({ ...x, lang: d.deed.lang }, r.rule); const same = JSON.stringify(x); if (doubt && doubted !== same) { doubted = same; return no(`${doubt}: look at it once more. If it is right all the same, write the same line again`); } doubted = ''; rule = r.rule; when = left(rule, m.x); last = S.keyOf(rule, now(), zone());
      const off = was && rule.kind !== 'once' && rule.kind !== 'moment' ? (was.rule.off || []).filter((y) => y >= last.slice(0, 10)) : []; if (off.length) rule = { ...rule, off };
    } return { ok: true, deed: d.deed, rule, when, last };
  }
  const told1 = (t, sign = '') => ({ ok: true, key: `p${t.n}`, n: t.n, say: `${sign}${facts(t)}`, waits: waits(t) });
  function add(x, heard, opt) {
    const r = put(x, heard, opt); if (!r.ok) return r; if (st.list.length >= MOST) return no(`there are ${MOST} plans already; one has to be deleted first`); const t = { ...r.deed, rule: r.rule, when: r.when, last: r.last, state: 'on', made: now(), runs: [] };
    const twin = st.list.find((y) => y.state === 'on' && now() - y.made < 120000 && P.seal(y).replace(/"at":\d+/, '') === P.seal(t).replace(/"at":\d+/, '')); if (twin) return told1(twin); // the same line written twice is one plan
    t.n = ++st.n; if (opt && opt.page) t.yes = { by: 'user', seal: P.seal(t), at: now() }; st.list.push(t); save(); return told1(t);
  }
  function change(t, x, heard, opt) {
    const r = put(x, heard, { ...opt, was: t }); if (!r.ok) return r; const { yes: _y, ...rest } = t; const n = { ...rest, ...r.deed, rule: r.rule, when: r.when, last: r.last, state: t.state === 'over' ? 'on' : t.state }; if (t.state === 'over' && !S.next(n.rule, n.last, zone())) return no('that plan is over; it needs a new time', 'For when?'); if (r.rule !== t.rule) { delete n.later; if (n.card && n.card.kind !== 'remind') delete n.card; }
    const seal = P.seal(n); if (opt && opt.page) n.yes = { by: 'user', seal, at: now() }; else if (t.yes && t.yes.seal === seal) n.yes = t.yes; if (waits(n)) delete n.now; st.list[st.list.indexOf(t)] = n; save(); return told1(n);
  }
  /** Taken out. It can be brought back as long as the app runs; the file does not know it any more. */
  const drop = (list) => { bin = [...list.map((t) => ({ ...t })), ...bin].slice(0, MOST); st.list = st.list.filter((t) => !list.includes(t)); save(); };
  const pause = (t) => { t.state = 'paused'; delete t.later; delete t.now; save(); }; const go = (t) => { t.last = [t.last, wallKey(t)].sort().pop(); if (!S.next(t.rule, t.last, zone())) return false; t.state = 'on'; save(); return true; };
  /** The next time is left out, or the one that was missed is let be: a no to what the card asks. A card that only tells something does not stand before the next time. */
  const skip = (t) => { const x = next(t); if (t.card && (!x || ['missed', 'asks'].includes(t.card.kind))) { delete t.card; save(); return true; } if (!x) return false; delete t.card; t.last = x.key; delete t.later; if (!S.next(t.rule, t.last, zone())) t.state = 'over'; save(); return true; };
  /** One day is left out. It becomes less by that, so a yes to it still holds. */
  function leave(t, text) { const r = S.without(t.rule, text, { now: now(), zone: zone() }); if (!r.ok) return r; const had = !!t.yes && t.yes.seal === P.seal(t); t.rule = r.rule; if (had) t.yes = { ...t.yes, seal: P.seal(t) }; if (t.later) delete t.later; if (!next(t)) t.state = 'over'; save(); return t.state === 'over' ? { ok: true, key: `p${t.n}`, n: t.n, say: `✕ ${P.deedIn(t, 160)}` } : told1(t); }
  const yes = (t) => { if (t.card && t.card.kind === 'asks') delete t.card; t.yes = { by: 'user', seal: P.seal(t), at: now() }; save(); };

  /** One line of the AI. `heard`: what the user said in this job and before it. */
  function take(p, heard) {
    if (p.op === 'odd') return no(p.why); const live = st.list.filter((t) => t.state !== 'over'); if (p.op === 'list') return { ok: true, key: 'list', say: live.length ? live.slice(0, 60).map((t) => `${t.n}. ${facts({ ...t, lang: p.x.lang || t.lang })}${t.state === 'paused' ? ' ⏸' : ''}`).join('\n') : '0' };
    if (p.op === 'add') return add(p.x, heard); if (p.op === 'back' && bin.length) { const t = p.n ? bin.find((b) => b.n === p.n) : bin[0]; if (!t) return no(`plan ${p.n} is not among the deleted ones`); if (!P.theirs(p.x.said, heard)) return no('“said” is missing: the user\'s own words for it'); bin = bin.filter((b) => b !== t); st.list.push(t); if (t.state === 'on' && !go(t)) t.state = 'over'; save(); return told1(t); }
    const pool = p.op === 'change' ? st.list : live.concat(st.list.filter((t) => t.state === 'over' && t.card)); const some = p.n === 'all' ? pool : [p.n ? get(p.n) : pool.length === 1 ? pool[0] : null]; if (!some.length || !some[0]) return no(p.n && p.n !== 'all' ? `there is no plan ${p.n}` : 'it is not said which plan', live.length ? `Which one do they mean: ${live.slice(0, 8).map(inShort).join('; ')}?` : ''); const t = some[0];
    if (p.op === 'change') return p.n === 'all' ? no('one plan line changes one plan') : change(t, p.x, heard); if (!P.theirs(p.x.said, heard)) return no(p.x.said ? `“said” holds words that the user never said (${P.short(p.x.said, 80)}): copy theirs, as they stand` : '“said” is missing: the user\'s own words for it, copied as they stand');
    if (p.op === 'delete') { drop(some); return { ok: true, key: p.n === 'all' ? 'all' : `p${t.n}`, n: t.n, say: some.slice(0, 20).map((y) => `✕ ${P.deedIn(y, 160)}`).join('\n') }; }
    if (p.op === 'pause') { some.forEach(pause); return { ok: true, key: `p${t.n}`, n: t.n, say: some.slice(0, 20).map((y) => `⏸ ${P.deedIn(y, 160)}`).join('\n') }; } if (p.op === 'go') { const bad = some.filter((y) => y.state === 'paused' && !go(y)); if (bad.length) return no(`the time of plan ${bad.map((y) => y.n).join(', ')} has passed`, 'For when should it be now?'); return { ok: true, key: `p${t.n}`, n: t.n, say: some.map(facts).join('\n'), waits: some.some(waits) }; }
    if (p.n === 'all') return no('that goes for one plan at a time'); if (p.op === 'skip' && p.x.day) return leave(t, p.x.day); if (p.op === 'skip') return skip(t) ? (t.state === 'over' ? { ok: true, key: `p${t.n}`, n: t.n, say: `✕ ${P.deedIn(t, 160)}` } : told1(t)) : no('there is no next time to leave out');
    if (p.op === 'yes') { if (!waits(t)) return told1(t); if (core.sending && !core.sending.agrees(p.x.said, heard)) return no('these words are no yes', 'Is it right like this?'); yes(t); return told1(t, '✓ '); }
    if (p.op === 'now') { if (!agreed(t)) { if (core.sending && !core.sending.agrees(p.x.said, heard)) return no('the user has not agreed to this one yet', 'Should it go out like this?'); yes(t); } t.now = now(); delete t.card; save(); if (o.soon) o.soon(); return { ok: true, key: `p${t.n}`, n: t.n, say: `▶ ${P.deedIn(t, 400)}` }; } return no('that plan line cannot be read');
  }
  const ago = (at) => S.say(at, { locale: S.localeOf('en', locale()), zone: zone(), short: true });
  /** For the AI, with every job: what day and what time it is, and what is planned. */
  function told() {
    const all = st.list.map((t) => ({ t, x: next(t) })).filter(({ t }) => t.state !== 'over' || t.card).sort((a, b) => (a.x ? a.x.at : Infinity) - (b.x ? b.x.at : Infinity)); const wait = all.filter(({ t }) => waits(t));
    return [S.present(now(), zone(), locale()), asksFirst() ? 'A message, a mail or a call that you plan waits for the user\'s yes to exactly this person, these words and this time; a remind and a do are planned as soon as you write them.' : 'The user has allowed messages, mails and calls to be planned without a further yes: end with a sentence, no question.',
      all.length ? `Planned already: ${all.slice(0, SHOWN).map(({ t, x }) => `${t.n}: ${S.plain(t.rule, zone())}${x && !single(t) ? `, next ${ago(x.at)}` : ''}: ${P.inShort(t, 160)}${t.words && t.kind !== 'remind' ? ` “${P.short(t.words, 160)}”` : ''}${t.state === 'paused' ? ' (paused)' : ''}${t.card ? ` (${{ remind: `they were reminded ${ago(t.card.at)}`, asks: `it was time ${ago(t.card.at)}, and they had not said yes to it; they were asked whether to do it now: a yes is plan now ${t.n}, a no plan skip ${t.n}`, missed: `not done ${ago(t.card.at)}: ${t.card.why}; they were asked whether to do it now: a yes is plan now ${t.n}, a no plan skip ${t.n}`, unclear: `begun ${ago(t.card.at)} and broken off, so it may have been done; only when they say so it is done again, with plan now ${t.n}`, failed: `did not work ${ago(t.card.at)}: ${t.card.why}` }[t.card.kind]})` : ''}`).join('; ')}${all.length > SHOWN ? `; and ${all.length - SHOWN} more, plan list shows them` : ''}.` : 'Nothing is planned yet.',
      wait.length ? `Plan ${wait.map(({ t }) => t.n).join(', ')} ${wait.length > 1 ? 'wait' : 'waits'} for their yes. When their words now are that yes, in whatever language: plan yes ${wait[wait.length - 1].t.n} {"said":"…"}. What they want different is plan change.` : ''].filter(Boolean).join(' ');
  }
  const loc = () => S.localeOf('en', locale());
  /** For the page. */
  const view = () => st.list.map((t) => { const x = t.state === 'paused' ? null : next(t); return { n: t.n, kind: t.kind, title: P.inShort(t), to: t.to, by: t.by, address: t.address, subject: t.subject, words: t.words, do: t.do, rule: S.plain(t.rule, zone()), when: t.when, comes: !single(t), next: x ? { at: t.later || x.at, text: S.say(t.later || x.at, { locale: loc(), zone: zone(), own: t.rule.zone || '' }) } : null, state: t.state, waits: waits(t), last: t.runs[0] ? { ...t.runs[0], text: ago(t.runs[0].at) } : null, card: t.card ? { ...t.card, text: ago(t.card.at) } : null }; }).sort((a, b) => (a.state === 'over') - (b.state === 'over') || (a.next ? a.next.at : Infinity) - (b.next ? b.next.at : Infinity) || b.n - a.n);
  /** What is over goes as the history does; what still asks something stays. */
  const tidy = () => { const ms = o.days ? o.days() * 86400000 : 172800000; const keepIt = (t) => t.state !== 'over' || t.card || t.open || now() - (t.runs[0] ? t.runs[0].at : t.made) < ms; if (st.list.every(keepIt)) return false; st.list = st.list.filter(keepIt); save(); return true; };
  return { take: kept(take), told, view, get, next, waits, agreed, facts, change: kept(change), add: kept(add), drop: kept(drop), pause: kept(pause), go: kept(go), skip: kept(skip), yes: kept(yes), tidy, single, save, lost, how: P.HOW, meant: P.meant, st: () => st, list: () => st.list, wallKey, clear() { try { keep.write(null); } catch (e) { return no(`they could not be deleted on this computer (${String((e && e.message) || e).slice(0, 120)}), so nothing was changed`); } st = { v: 1, n: 0, seen: 0, zone: '', list: [] }; bin = []; return null; }, waiting: () => st.list.filter(waits) };
}
module.exports = { createBook };
