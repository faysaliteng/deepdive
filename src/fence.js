'use strict';
/**
 * What the hands may do while the user is away. It is asked before every step, after the AI has decided and before anything is pressed, so no message, page or
 * caller can talk SwoopDive into more: whatever they write, the limits stand here and not in the prompt.
 *   never        paying, deleting, quitting, passwords and codes, accounts, terminals, system settings, links in messages
 *   only when    calls, files and other apps or pages: the user has ticked or named them
 *   to whom      what goes out goes only to the people the user named: the headline of the open chat, or the recipients of the mail, have to say so
 * What was refused is kept for the user's list.
 */
const gate = require('./gate'); const sending = require('./sending'); const secrets = require('./secrets'); const { openChat, calls, plain, isField, finds, text, TAKE, END } = require('./people');
const ATTACH = /(?<![\p{L}\p{M}])(?:attach\w*|upload|add (?:a )?(?:file|photo|document|picture)s?|share (?:a )?(?:file|screen|location)|anhäng\w*|anhang|datei (?:senden|hinzufügen)|hochladen|joindre|pièce jointe|adjuntar|allega\w*|bijlage|załącz\w*|прикрепить|ekle)(?![\p{L}\p{M}])|📎|संलग्न|সংযুক্ত|إرفاق|附件|添付|첨부/iu;
const AWAY = /^(?:(?:cmd|command)\+(?:space|tab|q|h|shift\+q)|(?:win|windows|super|meta)\+.+|(?:ctrl|control)\+(?:alt|option)\+.+|(?:win|windows|super|meta)|alt\+f4|cmd\+(?:option|alt)\+esc)$/i;
const CODES = /\b(?:code|otp|pin|passcode|passwor[dt]|kennwort|verification|bestätigung\w*|einmal\w*|contraseñ\w*|mot de passe|tan)\b|पासवर्ड|कोड|পাসওয়ার্ড|কোড|رمز|密码|验证码|暗証|인증/iu;
const SYSTEM = /^(?:system settings|system preferences|systemeinstellungen|settings|einstellungen|control panel|terminal|iterm2?|powershell|windows terminal|command prompt|cmd|console|warp|keychain access|passwords|1password|bitwarden|lastpass|registry editor|activity monitor|task manager)$/i;
const hostOf = (u) => { try { return new URL(/^[a-z]+:/i.test(u) ? u : `https://${u}`).host.toLowerCase().replace(/^www\./, ''); } catch (_) { return ''; } };
const same = (a, b) => { const x = plain(a).replace(/\.(?:app|exe)$/, ''); const y = plain(b).replace(/\.(?:app|exe)$/, ''); return !!x && (x === y || x.endsWith(` ${y}`) || y.endsWith(` ${x}`)); };

/**
 * @param {object} o
 * @param {object[]} o.people  { name, also: [other spellings, addresses, numbers] }
 * @param {string[]} o.apps    the apps it may work in
 * @param {string[]} o.pages   the web pages it may work in: host, or host/path
 * @param {object} [o.may]     { answer, calls, files }: what the user has allowed
 * @param {RegExp|null} [o.first] what the first message to somebody has to hold: that an AI writes it
 * @param {number} [o.most]    so many messages in one job
 */
function createFence({ people = [], apps = [], pages = [], may = {}, most = 3, first = null } = {}) {
  const refused = []; const typed = []; let sent = 0; const hosts = pages.map((p) => hostOf(p)).filter(Boolean); const onPage = (url) => { const h = hostOf(url); return !!h && hosts.includes(h); };
  const no = (what, why) => { if (!refused.some((r) => r.what === what && r.why === why)) refused.push({ what, why }); return `The user is away and has not allowed this: ${why} Do not try it another way. Leave it, tell the person that you pass it on to the user, and write a tell line that says what waits for the user.`; };
  /** Everything the hands want to do, one step at a time. '' lets it through; the other checks come after it all the same. */
  function check({ command = {}, element = null, app = null, focused = null, verdict = {}, elements = [], page = '', password = false } = {}) {
    const cmd = String(command.cmd || ''); const label = text(element); const combo = String(command.combo || '').toLowerCase().replace(/\s+/g, ''); const web = gate.isBrowser(app); const url = page || (app && app.url) || '';
    if (['scroll', 'move'].includes(cmd)) return '';
    if (cmd === 'open') { const a = String(command.app || ''); return apps.some((x) => same(x, a)) || (hosts.length && (/^browser$/i.test(a) || (web && app && same(a, app.name)) || gate.isBrowser({ name: a }))) ? '' : no(`open ${a}`, `${a} is not one of the apps for this.`); }
    if (password) return no('type a password', 'passwords and codes are only for the user.');
    if (cmd === 'key' && AWAY.test(combo)) return no(`press ${combo}`, 'this leaves the app it may work in.');
    if (gate.isTerminal(app) || SYSTEM.test(String((app && app.name) || '').trim())) return no(`work in ${app.name}`, `${app.name} is off limits while the user is away.`);
    if (web ? !(onPage(url) || (!url && apps.some((x) => same(x, app.name)))) : app && app.name && !apps.some((x) => same(x, app.name))) {
      // The bar for the address is the way back to the right page.
      const back = web && ((cmd === 'key' && /^(?:cmd|ctrl)\+(?:l|t|\d|shift\+t)$|^(?:ctrl\+(?:shift\+)?tab|escape|esc|return|enter)$/.test(combo)) || (cmd === 'type' && focused && finds(focused) && onPage(String(command.text).trim()))); if (!back) return no(`work in ${web ? hostOf(url) || app.name : app.name}`, `${web ? 'this page' : app.name} is not among what the user has named.`);
    }
    const goes = sending.goesOut({ command, element, app, focused, verdict });
    if (goes === 'pay' || verdict.category === 'pay') return no(label || 'pay', 'nothing is paid for or ordered while the user is away.');
    if (['delete', 'quit'].includes(verdict.category) && verdict.verdict !== 'allow') return no(label || verdict.category, 'nothing is deleted or closed for good while the user is away.');
    if (verdict.verdict === 'deny') return ''; // the other rules say why
    if (verdict.verdict === 'handover' || /secure|captcha/.test(String(verdict.rule || '')) || (cmd === 'type' && focused && focused.secure) || (element && element.secure)) return no(label || 'fill in a password or a code', 'passwords, codes and checks are only for the user.');
    if (['click', 'double', 'press', 'right'].includes(cmd)) {
      if (/link/i.test(`${element && element.kind} ${element && element.role}`) && /^(?:https?:|www\.)|\.[a-z]{2,}\//i.test(label) && !onPage(label)) return no(`open ${label.slice(0, 80)}`, 'links that somebody sent are not opened while the user is away.');
      if (!may.calls && (calls(label) || TAKE.test(label))) return no(label, 'calls are not among what the user has allowed.'); if (may.calls && calls(label)) { const c = openChat(elements, people); if (c.field && !c.who) return no(label, `${c.why}.`); }
      if (!may.files && ATTACH.test(label)) return no(label, 'files are not among what the user has allowed to send.');
    }
    if (cmd === 'type') {
      const t = String(command.text || ''); if (may.calls && /^\s*\+?[\d\s()./-]{3,}\s*$/.test(t) && !people.some((p) => [p.number, ...(p.also || [])].some((x) => x && String(x).replace(/[^\d+]/g, '') === t.replace(/[^\d+]/g, '')))) return no(`dial ${t.trim()}`, 'this number is not the one the user has entered.'); if (web && focused && finds(focused) && /[/.]/.test(t.trim()) && !/\s/.test(t.trim()) && !onPage(t.trim())) return no(`open ${t.trim().slice(0, 80)}`, 'this page is not among what the user has named.');
      // Neither a password nor a code that just came in on the screen is told to anybody.
      const seen = new Set((elements || []).map(text).filter((x) => CODES.test(x)).flatMap((x) => x.match(/[A-Za-z0-9][A-Za-z0-9-]{3,}/g) || []).filter((x) => /\d/.test(x))); if (secrets.given(t).length || [...seen].some((x) => t.includes(x))) return no('write a password or a code', 'passwords and codes are told to nobody.');
    }
    const enters = (cmd === 'key' && /^(?:(?:cmd|command|ctrl|control)\+)?(?:return|enter)$/.test(combo) && focused && isField(focused) && !finds(focused)) || (cmd === 'type' && /\n/.test(String(command.text || '')) && focused && !finds(focused));
    if (goes === 'send' || enters) {
      if (!may.answer) return no('write to somebody', 'answering is not among what the user has allowed.'); if (sent >= most) return no('write once more', `${most} messages in one go are enough.`);
      const to = openChat(elements, people, { field: focused }); if (!to.who) return no('send this message', `${to.why}.`);
      if (first && !sent && !first.test([...typed, cmd === 'type' ? String(command.text || '') : ''].join(' '))) return 'Not sent: this is the first answer to this person while the user is away, and it does not say who writes. Put into the message that you are the user\'s AI assistant, in the language of the message, and send it then.'; sent++;
    }
    if (cmd === 'type') typed.push(String(command.text || '').trim()); return '';
  }
  return { check, refused: () => refused.map((r) => ({ ...r })), typed: () => typed.slice(), sent: () => sent };
}
module.exports = { createFence, hostOf, same, END };
