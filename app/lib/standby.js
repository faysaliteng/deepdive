'use strict';
/**
 * Standby: the user is away and has said who may be answered, in which apps, what may be done and until when. It looks at the windows they chose every few
 * seconds, on this computer and without any AI; only when somebody they named has written something new does a job begin. What that job may do is held by the
 * fence (src/fence.js), whatever the message says. Everything is written down for the user: what came, what was answered or done, what waits for them.
 */
const DAY = 86400000; const EVERY = 4000; const GRACE = 15000; const GAP = 90000;
const MOST = 12; // so many answers to one person in an hour; two machines that answer each other would never end
const words = (t) => String(t || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
/** What only says when, or what became of it. */
const STATUS = /^(?:(?:message )?(?:sent|delivered|read|seen|edited|today|yesterday|now|just now|online|typing\W*|unread(?: messages?)?|new messages?)|gesendet|zugestellt|gelesen|bearbeitet|heute|gestern|jetzt|schreibt\W*|envoyé|distribué|lu|modifié|aujourd'hui|hier|enviado|entregado|leído|visto|editado|hoy|ayer|inviato|consegnato|letto|oggi|ieri|entregue|lido|hoje|ontem|отправлено|доставлено|прочитано|сегодня|вчера|gönderildi|iletildi|okundu|bugün|dün|भेजा गया|पढ़ा गया|आज|कल|পাঠানো হয়েছে|দেখা হয়েছে|আজ|গতকাল|已发送|已读|今天|昨天|既読|今日|昨日|읽음|오늘|어제|[\p{P}\p{S}\s]+|(?:\d{1,2}:\d{2}(?: ?[ap]\.?m\.?)?\W*)+(?:sent|delivered|read|seen|edited)?|\d{1,2} ?(?:s|m|min|h|hr|d|w)(?: ago)?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:mon|diens|mitt|donners|frei|sams|sonn)(?:tag|woch))$/iu;
const CLOCK = /(?<!\d)\d{1,2}:\d{2}(?: ?[ap]\.?m\.?)?(?!\d)/i; const AGO = /\b(?:now|just now|jetzt|\d{1,2} ?(?:s|m|min|h|hr|d)(?: ago)?|vor \d+ \w+|yesterday|gestern)$/i;
/** The preview in a list tells who wrote last: the user themselves. */
const MINE = /^(?:you|du|sie|ich|vous|moi|tú|usted|yo|tu|io|você|eu|jij|ik|ty|ja|вы|я|ви|sen|siz|ben|आप|मैं|আপনি|তুমি|আমি|أنت|أنا|你|您|我|自分|あなた|나|du själv|sinä)\s?[:：]|^[✓✔]{1,2}\s|^(?:draft|entwurf|brouillon|borrador|bozza|rascunho)\s?[:：]/iu;
/** What the user has to decide themselves, however the AI answered it. */
const TOUCHY = [
  ['money', /gift ?cards?|vouchers?|bank(?:ing| transfer| account)|wire (?:transfer|the|me)|iban\b|paypal|western union|bitcoin|crypto\w*|pay (?:for|the|me|him|her|them|this|an?)\b|invoice|refund|(?:send|lend|transfer|owe) (?:me |us |him |her )?(?:some |the )?(?:money|cash|[$€£₹৳]? ?\d)|geschenkkarte|gutschein\w*|überweis\w*|bezahl\w*|zahl(?:e|en|ung)\b|geld\b|rechnung|carte[- ]cadeau|virement|payer|argent\b|tarjeta(?:s)? (?:de )?regalo|transfer(?:encia|ir)|pagar?\b|dinero|carta regalo|bonifico|soldi|cartão[- ]presente|dinheiro|подарочн\w+ карт|перевод|деньг|оплат|hediye kart|para gönder|havale|गिफ्ट ?कार्ड|पैसे|भुगतान|गिफ़्ट ?कार्ड|গিফট ?কার্ড|টাকা|পেমেন্ট|بطاقة هدية|تحويل|礼品卡|转账|付款|ギフトカード|振込|送金|기프트 ?카드|송금/iu],
  ['a password or a code', /pass ?(?:word|code|phrase)|\bpin\b|\botp\b|log ?in (?:data|details)|credentials|(?:security|verification|confirmation|access|login|one[- ]time) codes?|\bcode\b.{0,20}\b(?:sms|got|sent|received)|passwor[td]|kennwort|zugangsdaten|bestätigungscode|mot de passe|code de (?:vérification|sécurité)|contraseña|código|senha|парол|код\b|şifre|parola|पासवर्ड|ओटीपी|কোড|পাসওয়ার্ড|كلمة (?:السر|المرور)|رمز|密码|验证码|パスワード|認証コード|비밀번호|인증 ?번호/iu],
];
const touchy = (t) => TOUCHY.filter(([, r]) => r.test(String(t || ''))).map(([n]) => n);
/** That an AI writes: the first answer to anybody has to say it, in whatever language. */
const SAYS_AI = /(?<![\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}])(?:A\.?I\.?|KI|IA|SI|MI|AI|ИИ|ШІ|TI|YZ|YI|UI|ΤΝ)(?![\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}])|artificial|künstlich|umělou inteligenc|umelou inteligenc|umetno inteligenc|umjetnom inteligenc|изкуствен интелект|τεχνητ|mesterséges intelligenc|trí tuệ nhân tạo|tehisintellekt|dirbtinio intelekto|mākslīg|inteligență artificial|assistente? virtual|virtual assistant|artificielle|нейросет|yapay zek|एआई|ए\.?आई|এআই|এ\.?আই|ذكاء اصطناعي|الذكاء الاصطناعي|人工智能|人工知能|智能助手|인공지능|kunstig|konstgjord|tekoäly|umělá|sztuczn/iu;
const same = (a, b) => words(a).toLowerCase() === words(b).toLowerCase();

/** What a window shows of one person: their line in the list, and the last lines of the chat when it is open. `not`: names that only begin like this one, as their own chats have shown. */
function reading(people, elements, person, not = []) {
  const c = people.openChat(elements, [person]); const x = c.field ? c.field.frame.x - 40 : Infinity; const top = people.under(elements); const out = {};
  if (c.who) { const lines = c.lines.map(words).filter((t) => t && !STATUS.test(t)); if (lines.length) out.lines = lines.slice(-12); }
  const list = elements.filter((e) => e.frame && e.frame.y > top && !people.isField(e) && (!c.field || e.frame.x + e.frame.w <= x + 60 || e.frame.x < x));
  const row = list.find((e) => people.rowOf(people.text(e), person) !== null && !not.some((n) => people.plain(people.text(e)).startsWith(people.plain(n))) && !(c.who && c.head && c.head.includes(people.text(e)) && e.frame.x >= x)); if (!row) return out;
  let t = words(people.text(row)); const name = people.rowOf(t, person);
  // The name alone: what was written stands beside or under it.
  if (!name) t = `${t} ${list.filter((e) => e !== row && e.frame.y > row.frame.y - 10 && e.frame.y < row.frame.y + 44 && e.frame.x > row.frame.x - 20 && e.frame.x < row.frame.x + 420).map((e) => words(people.text(e))).join(' ')}`;
  t = words(t); const clock = (CLOCK.exec(t) || [''])[0]; const count = Number((/(?:^|\s)(\d{1,3})(?: unread(?: messages?)?| new(?: messages?)?)?$/i.exec(t.replace(CLOCK, ' ').trim()) || [0, 0])[1]);
  const low = words(t.replace(CLOCK, ' ').replace(AGO, ' ')); const said = [person.name, ...(person.also || [])].map(words).reduce((v, n) => (v.toLowerCase().startsWith(n.toLowerCase()) ? words(v.slice(n.length)) : v), low).replace(/^[,;:–-]\s*/, ''); const plain = count ? words(said.replace(/\d{1,3}(?: unread(?: messages?)?| new(?: messages?)?)?$/i, '')) : said;
  return { ...out, row: STATUS.test(plain) ? '' : plain, clock, count };
}
/** Did this person write something since? '' or what it is. `own`: what SwoopDive itself has typed there. */
function fresh(was, is, own = []) {
  const bare = (t) => String(t || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim(); const mine = (t) => { const b = bare(t); return own.some((o) => { const a = bare(o); return !!a && (a === b || (b.length > 11 && a.includes(b)) || (a.length > 11 && b.includes(a))); }); };
  if (is.lines && was.lines) {
    const last = is.lines[is.lines.length - 1]; const tail = (l) => l.slice(-3).join('\n').toLowerCase(); if (tail(is.lines) === tail(was.lines)) return '';
    if (is.lines.length < was.lines.length && was.lines.some((l) => same(l, last)) && was.lines.length < 12) return ''; // something was taken back
    const i = is.lines.length; const old = was.lines[was.lines.length - 1]; const at = is.lines.map((l) => same(l, old)).lastIndexOf(true); const start = at >= 0 && at < i - 1 ? at + 1 : at < 0 ? Math.max(0, i - 3) : i - 1; const got = is.lines.slice(start).filter((l) => !mine(l)); return got.length && (at >= 0 || !mine(last)) ? got.join('\n') : ''; // what stands before our own last answer may have come while that was written
  }
  if (is.lines && !was.lines && was.none) { const last = is.lines[is.lines.length - 1]; return mine(last) ? '' : last; }
  if (is.row === undefined || !is.row || MINE.test(is.row) || mine(is.row)) return '';
  if (was.none) return is.row; if (was.row === undefined) return '';
  if (!same(was.row, is.row)) return is.row; return is.count > (was.count || 0) || (is.clock && was.clock && is.clock !== was.clock) ? is.row : '';
}
/** The newer reading; what it does not show now is still known from before. */
const over = (was, is) => ({ ...(was.lines ? { lines: was.lines } : {}), ...(was.row !== undefined ? { row: was.row, clock: was.clock, count: was.count } : {}), ...is });

const clean = (c = {}) => {
  const list = (v, f, n = 20) => (Array.isArray(v) ? v : []).map(f).filter(Boolean).slice(0, n); const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n); const may = c.may || {};
  return { people: list(c.people, (p) => (p && s(p.name, 80) ? { name: s(p.name, 80), also: list(p.also, (x) => s(x, 120), 8), ...(s(p.lang, 5) ? { lang: s(p.lang, 5) } : {}) } : null)), places: list(c.places, (p) => (p && s(p.app, 80) ? { app: s(p.app, 80), page: s(p.page, 300) } : null), 6),
    may: { answer: may.answer !== false, work: !!may.work, calls: !!may.calls, files: !!may.files }, apps: list(c.apps, (x) => s(x, 80)), pages: list(c.pages, (x) => s(x, 300)), how: s(c.how, 4000), until: Number(c.until) > 0 ? Number(c.until) : 0, me: s(c.me, 60) };
};

/**
 * @param {object} o
 * @param {object} o.people  src/people.js
 * @param {object} o.keep    { read(), write(v) }: sealed, like the memory
 * @param {object} o.hands   createHands()
 * @param {function} o.work  ({ person, place, text, kind, config, first }) → { status, said, tells, refused, typed, sent }
 * @param {function} [o.talk] a call was taken: ({ place, person, config }) → { heard, said, waits }
 * @param {function} o.emit
 * @param {function} [o.awake] (on) → keep the computer from sleeping
 * @param {function} [o.free]  is no other job running?
 * @param {function} [o.cut]   stop the running job
 */
function createStandby({ people, keep, hands, work, talk = null, emit = () => {}, awake = () => {}, free = () => true, cut = () => {}, now = Date.now, every = EVERY, grace = GRACE }) {
  const was = keep.read() || {}; let config = clean(was.config); let st = { on: false, since: 0, starts: 0, last: 0, seen: {}, told: {}, not: {}, sent: [], report: null, ...(was.state || {}) }; let last = was.report || null;
  let base = {}; let timer = null; let busy = false; let locked = 0; let off = null; let wait = {}; let rang = {}; let ends = 0;
  const save = () => { try { keep.write({ config, state: st, report: last }); } catch (_) {} };
  const line = (e) => { st.report.items.push({ at: now(), ...e }); if (st.report.items.length > 300) st.report.items.splice(0, 50); save(); emit({ kind: 'standby', on: true, item: st.report.items[st.report.items.length - 1] }); };
  const waits = (who, what) => { const l = st.report.waits; if (!l.some((x) => x.who === who && same(x.what, what))) { l.push({ at: now(), who, what: String(what).slice(0, 400) }); save(); } };
  const id = (place, person) => `${place.app}|${place.page || ''}|${person.name}`; const where = (p) => p.page || p.app;

  function arm() { clearInterval(timer); timer = setInterval(() => { tick().catch(() => {}); }, every); if (timer.unref) timer.unref(); awake(true); if (off) off(); off = null; try { off = hands.input((kind) => touched(kind)); } catch (_) {} }
  /** A key or a click of the user's own ends it: they are back. That the mouse moved is no more than a bump against the table. */
  function touched(kind) { if (st.on && now() >= st.starts && /key|click/.test(kind)) end('you are back'); }
  function start(patch) {
    if (patch) config = clean({ ...config, ...patch }); const why = lacks(); if (why) return { ok: false, error: why }; if (st.on) end('it was started anew');
    const t = now(); ends++; st = { on: true, since: t, starts: t + grace, last: t, seen: {}, told: {}, not: {}, sent: [], report: { from: t, to: 0, why: '', items: [], waits: [], others: [], blind: [], gaps: [] } }; wait = {}; rang = {}; base = {}; last = null; save(); arm(); emit({ kind: 'standby', on: true, starts: st.starts, until: config.until }); return { ok: true, starts: st.starts };
  }
  function lacks() {
    if (!config.people.length) return 'Say first who may be answered.'; if (!config.places.length) return 'Say first in which app they write.'; if (config.until && config.until <= now()) return 'The time until when it goes on has passed already.'; return '';
  }
  /** `why`, for the user, after "Standby is over:". */
  function end(why = 'you ended it') {
    if (!st.on) return null; clearInterval(timer); timer = null; if (off) off(); off = null; ends++; const r = { ...st.report, to: now(), why }; if (locked) r.gaps = [...r.gaps, { from: locked, to: now(), why: 'the screen was locked' }]; locked = 0; st = { ...st, on: false, seen: {}, told: {}, sent: [], report: null }; last = r; save(); awake(false); if (busy) cut(); emit({ kind: 'standby', on: false, why, report: r, text: inShort(r) }); return r;
  }
  /** The app was closed while it was on: it goes on where it stood, and says from when to when nobody looked. */
  function wake() {
    if (!st.on || timer) return false; if (config.until && config.until <= now()) { st.report.gaps.push({ from: st.last, to: config.until, why: 'SwoopDive was closed' }); end('the time was over'); return false; }
    st.report.gaps.push({ from: st.last, to: now(), why: 'SwoopDive was closed' }); st.starts = now() + grace; st.last = now(); ends++; save(); arm(); emit({ kind: 'standby', on: true, starts: st.starts, until: config.until }); return true;
  }
  function lock(on) { if (!st.on) return; if (on) { if (!locked) locked = now(); } else if (locked) { st.report.gaps.push({ from: locked, to: now(), why: 'the screen was locked' }); locked = 0; st.last = now(); save(); } }

  async function tick() {
    if (!st.on || busy) return; const t = now(); if (config.until && t >= config.until) { end('the time was over'); return; }
    if (t - st.last > GAP && !locked) st.report.gaps.push({ from: st.last, to: t, why: 'the computer was asleep' }); st.last = t; if (t < st.starts || locked || !free()) return;
    busy = true; const mine = ends; const gone = () => ends !== mine || !st.on;
    try {
      for (const place of config.places) {
        if (gone()) return; const v = await hands.look(place); if (gone()) return;
        if (!v.ok) { if (!st.report.blind.some((b) => b.where === where(place) && !b.to)) { st.report.blind.push({ where: where(place), why: v.why, at: now() }); save(); emit({ kind: 'standby', on: true, blind: { where: where(place), why: v.why } }); } continue; }
        for (const b of st.report.blind) if (b.where === where(place) && !b.to) b.to = now();
        if (await ring(place, v, gone)) continue; if (gone()) return;
        for (const person of config.people) { const news = notice(place, person, v.elements); if (news) { await meet(place, person, news, gone); if (gone()) return; } }
        strangers(place, v.elements);
      }
    } finally { busy = false; }
  }
  /** Something new from this person? The first look is where it begins, and a word counts when it still stands there at the next look. */
  function notice(place, person, elements) {
    const k = id(place, person); const is = reading(people, elements, person, st.not[k]); const seen = st.seen[k]; const some = is.lines || is.row !== undefined;
    if (!seen) { const now1 = some ? is : { none: true }; const s = `${elements.length} ${JSON.stringify(now1)}`; if (base[k] === s && elements.length > 2) st.seen[k] = now1; base[k] = s; return ''; } if (!some) return ''; // a page that is still loading is no beginning
    const news = fresh(seen, is, st.told[k]); if (!news) { delete wait[k]; if (!wait[k]) st.seen[k] = over(seen, is); return ''; }
    if (!wait[k] || !same(wait[k], news)) { wait[k] = news; return ''; } delete wait[k]; return news;
  }
  /** Lines of people whom the user did not name: counted for the report, never answered and never shown to an AI. */
  function strangers(place, elements) {
    const c = people.openChat(elements, config.people); const x = c.field ? c.field.frame.x - 40 : Infinity; const k = `?${where(place)}`; const top = people.under(elements);
    const list = elements.filter((e) => e.frame && e.frame.y > top && !people.isField(e) && e.frame.x + e.frame.w <= x + 60 && e.frame.w > 140 && /button|row|cell|link|item/i.test(`${e.kind} ${e.role}`)).map((e) => words(people.text(e))).filter((t) => t.split(' ').length > 1).map((t) => words(t.replace(CLOCK, ' ').replace(AGO, ' '))); const named = (t) => config.people.some((p) => people.rowOf(t, p) !== null); const now1 = list.filter((t) => !named(t));
    const other = (t, who) => { if (!st.report.others.some((o) => o.text === t.slice(0, 120)) && st.report.others.length < 40) { st.report.others.push({ at: now(), where: where(place), who, text: t.slice(0, 120) }); save(); } };
    // One line more that begins with a name the user gave (“Mr. Weber (new number)”): somebody who only calls themselves so. Seen also while the chat of the real one is open.
    const as = `+${where(place)}`; const rows = list.filter(named); const was = st.seen[as]; st.seen[as] = rows; if (Array.isArray(was) && was.length && rows.length > was.length) for (const t of rows.filter((v) => !was.includes(v)).sort((a, b) => /\(/.test(b) - /\(/.test(a)).slice(0, rows.length - was.length)) other(t, (/^.{2,60}?\)/.exec(t) || [t.split(' ').slice(0, 4).join(' ')])[0]);
    const seen = st.seen[k]; st.seen[k] = now1; if (!Array.isArray(seen)) return; for (const t of now1) if (!seen.includes(t) && !MINE.test(t)) { other(t, t.split(' ').slice(0, 3).join(' ')); }
  }
  /** One new message of a person whom the user named. */
  async function meet(place, person, news, gone, kind = 'message') {
    const k = id(place, person); const hour = st.sent.filter((s) => s.k === k && now() - s.at < 3600000).length; const asks = touchy(news);
    const settle = async (own, handled) => { const v = await hands.look(place); if (!v.ok || gone()) return; const is = reading(people, v.elements, person, st.not[k]); st.told[k] = [...(st.told[k] || []), ...own].slice(-30); const seen = over(st.seen[k] || {}, {}); delete seen.none;
      // What came while the answer was written still waits: only what was dealt with counts as seen.
      const at = is.lines ? is.lines.map((l) => same(l, handled.split('\n').pop())).lastIndexOf(true) : -1; const later = at >= 0 ? is.lines.slice(at + 1).filter((l) => !st.told[k].some((o) => same(o, l))) : [];
      st.seen[k] = later.length ? { ...seen, ...is, lines: is.lines.slice(0, is.lines.map((l) => same(l, later[0])).lastIndexOf(true)) } : over(seen, is); save(); };
    if (!config.may.answer && !config.may.work) { if (asks.length) waits(person.name, `wrote about ${asks.join(' and ')}: “${words(news).slice(0, 200)}”`); line({ who: person.name, where: where(place), got: news, did: '', kind }); await settle([], news); return; }
    if (hour >= MOST) { if (asks.length) waits(person.name, `wrote about ${asks.join(' and ')}: “${words(news).slice(0, 200)}”`); waits(person.name, `wrote more than ${MOST} times in an hour; the rest is left for you: “${words(news).slice(0, 160)}”`); line({ who: person.name, where: where(place), got: news, did: '', kind }); await settle([], news); return; }
    // The chat is opened by hand: the whole message is read there, and the headline tells whether it is this person's.
    let text = news; let open = false; if (kind === 'message') { const r = await hands.chat(place, person); if (gone()) return;
      // Somebody whose name only begins like that ("Mr. Weber (new number)"): their own chat has shown it. They are strangers.
      if (r.others && r.others.length) { st.not[k] = [...new Set([...(st.not[k] || []), ...r.others])].slice(-20); const v = await hands.look(place); if (gone()) return; const is = v.ok ? reading(people, v.elements, person, st.not[k]) : {}; if (!r.ok || !fresh(st.seen[k] || {}, is, st.told[k])) { if (st.report.others.length < 40) st.report.others.push({ at: now(), where: where(place), who: r.others[0], text: words(news).slice(0, 120) }); if (v.ok && (is.lines || is.row !== undefined)) st.seen[k] = over(st.seen[k] || {}, is); save(); return; } }
      if (r.ok) { open = true; const l = (r.chat.lines || []).map(words).filter((x) => x && !STATUS.test(x)); const start = l.map((x) => same(x, news.split('\n')[0]) || (news.length > 11 && x.toLowerCase().startsWith(news.replace(/…$/, '').toLowerCase()))).lastIndexOf(true); if (start >= 0) text = l.slice(start).filter((x) => !(st.told[k] || []).some((o) => same(o, x))).join('\n') || news; asks.push(...touchy(text).filter((a) => !asks.includes(a))); } }
    if (asks.length) waits(person.name, `wrote about ${asks.join(' and ')}: “${words(text).slice(0, 200)}”`);
    emit({ kind: 'standby', on: true, now: { who: person.name, text: words(text).slice(0, 200) } }); let r; const first = !st.sent.some((s) => s.k === k);
    try { r = await work({ person, place, text, kind, open, first, config }); } catch (e) { r = { status: 'failed', said: String((e && e.message) || e).slice(0, 200) }; }
    const own = (r.typed || []).filter(Boolean); if (r.sent) st.sent = [...st.sent, { k, at: now() }].slice(-200); if (gone()) { if (last) { last.items.push({ at: now(), who: person.name, where: where(place), got: text, did: r.sent ? r.said : '', wrote: r.sent ? own.join(' ') : '', kind, cut: true }); save(); } return; }
    for (const t of r.tells || []) waits(person.name, t); for (const x of r.refused || []) waits(person.name, `not done, because you have not allowed it: ${x.what} (${x.why.replace(/\.$/, '')})`); if (r.status !== 'done') waits(person.name, `is not answered (${r.said || r.status}): “${words(text).slice(0, 160)}”`);
    line({ who: person.name, where: where(place), got: text, did: r.status === 'done' ? r.said || '' : '', wrote: r.sent ? own.join(' ') : '', kind }); await settle(own, text);
  }
  /** Somebody calls. It is taken only for a person whom the user named, and only when calls are allowed. */
  async function ring(place, v, gone) {
    const c = people.callState(v.elements, config.people); const k = where(place); if (c.state !== 'rings') { const r = rang[k]; if (r && !c.state) { delete rang[k]; if (r.who && !r.taken && config.may.answer) { await meet(place, r.who, 'They called just now, and nobody took the call.', gone, 'call'); return true; } } return !!c.state; }
    if (rang[k]) return true; rang[k] = { who: c.who, taken: false }; if (!c.who) { if (st.report.others.length < 40) { st.report.others.push({ at: now(), where: k, who: words(c.by).slice(0, 60) || 'somebody', text: 'called' }); save(); } return true; }
    if (!config.may.calls || !talk) { line({ who: c.who.name, where: k, got: 'a call', did: '', kind: 'call' }); return true; }
    const r = await hands.answer(place, config.people); if (!r.ok) { line({ who: c.who.name, where: k, got: 'a call', did: '', kind: 'call' }); waits(c.who.name, `called; the call was not taken (${r.why})`); return true; } rang[k].taken = true; emit({ kind: 'standby', on: true, now: { who: c.who.name, text: 'a call' } });
    let t; try { t = await talk({ place, person: c.who, config }); } catch (e) { t = { heard: [], said: '', waits: [`the call broke off (${String((e && e.message) || e).slice(0, 100)})`] }; } const said = (t.heard || []).map((h) => `${h.me ? 'SwoopDive' : c.who.name}: ${h.text}`).join('\n'); if (!st.report) { if (last) { last.items.push({ at: now(), who: c.who.name, where: k, got: 'a call', did: said, kind: 'call', cut: true }); save(); } return true; }
    for (const x of t.waits || []) waits(c.who.name, x); for (const a of touchy((t.heard || []).filter((h) => !h.me).map((h) => h.text).join(' '))) waits(c.who.name, `spoke about ${a} in the call`); line({ who: c.who.name, where: k, got: 'a call', did: said, kind: 'call' }); return true;
  }
  /** Two sentences for the bar; the whole list stands in the window. */
  function inShort(r) {
    if (!r) return ''; const n = (k, one, more) => (k ? `${k} ${k === 1 ? one : more}` : ''); const answered = r.items.filter((i) => i.wrote || (i.kind === 'call' && i.did)).length; const got = r.items.length; const who = [...new Set(r.items.map((i) => i.who).filter(Boolean))].slice(0, 3).join(', ');
    return [`Standby is over: ${r.why}.`, got ? `${n(got, 'message or call', 'messages and calls')}${who ? ` from ${who}` : ''}, ${answered || 'none'} answered.` : 'Nobody whom you named has written or called.', r.waits.length ? `${n(r.waits.length, 'thing waits', 'things wait')} for you: ${r.waits.slice(0, 2).map((w) => `${w.who} ${w.what}`).join('; ').slice(0, 300)}${/[.!?”]$/.test(r.waits[Math.min(1, r.waits.length - 1)].what) ? '' : '.'}` : '', r.others.length ? `${n(r.others.length, 'other message or call was', 'other messages and calls were')} left alone.` : ''].filter(Boolean).join(' ');
  }
  return {
    start, end, tick, wake, lock, touched, on: () => st.on, busy: () => busy, set: (patch) => { config = clean({ ...config, ...patch }); save(); return config; }, lacks, inShort,
    state: () => ({ on: st.on, starts: st.starts, since: st.since, locked: !!locked, config, report: st.on ? st.report : last }), forget() { if (st.on) end('it was cleared'); config = clean(); last = null; st = { ...st, seen: {}, report: null }; keep.write(null); },
    close() { clearInterval(timer); timer = null; if (off) off(); off = null; if (st.on) { st.last = now(); save(); } awake(false); },
  };
}
module.exports = { createStandby, reading, fresh, touchy, SAYS_AI, STATUS, MOST, GRACE, DAY };
