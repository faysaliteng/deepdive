'use strict';
/**
 * "Ask before sending" or "Auto": the user's choice about what goes out to others.
 *   ask   everything is prepared and left open; the button that sends, submits, posts or publishes waits for their yes.
 *   auto  one job is done to its end.
 * The AI is told which one holds, and in "ask" the hands themselves do not press such a button before the yes.
 */
const { LOCAL_FLOOR, isChatApp } = require('./gate');

const TOLD = {
  ask: 'The user has chosen “Ask before sending”. Prepare everything and fill in all of it, but stop before the button or the key that sends, posts, publishes or submits it, also when the job says to send it: leave it open, and end the job with one short sentence about it and the question whether to do it. When their words now are the yes to that question, or only tell you to send what is open, do that at once and do not ask again. When they want something changed, change what is open and ask again. Searching, opening, saving, signing in and looking something up are not sending.',
  auto: 'The user has chosen “Auto”: one job is done to its end without questions. What it tells you to write, answer, post or fill in is also sent, unless they call it a draft, want to see it first, or say that it is not to go out yet.',
};
const HELD = 'The user wants to be asked before anything is sent or submitted, so this was not pressed. Leave it open as it is and end the job now; your last sentence asks whether to do it.';

/** Only the words that let something go out. "Reply" and "Share" open something to write in or to choose from. */
const OPENS = /^(?:antworten|allen antworten|beantwoorden|weiterleiten|doorsturen|teilen|delen|responder|responder a todos|reenviar|compartir|compartilhar|partilhar|répondre|transférer|partager|odpowiedz|przekaż|udostępnij|مشاركة|শেয়ার|साझा|回复|转发|分享|rispondi|inoltra|condividi|ответить|переслать|поделиться|відповісти|yanıtla|paylaş|返信|転送|共有|답장|공유|傳送)$/u;
const local = LOCAL_FLOOR.send.filter((w) => !OPENS.test(w)); const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const GOES = new RegExp(`(?<![\\p{L}\\p{N}])(?:send|submit|post|publish|tweet|${local.filter((w) => !CJK.test(w)).map(esc).join('|')})(?![\\p{L}\\p{N}])|${local.filter((w) => CJK.test(w)).map(esc).join('|')}`, 'iu');
const STARTS = /^\W*(?:new|create|write|compose|start|draft|neue[rsn]?|erstellen|nouve(?:au|lle)|nuev[oa]|nuov[oa]|nov[oa]|nowy|новое|новый)\b/iu;
const FIELD = /text ?(?:area|field|view)|combo|AXText(?:Area|Field)|web ?area|search/i; const FIND = /search|address|url|find|suche|buscar|recherche|cerca|szukaj|поиск|搜索|検索|검색|بحث|खोज|খুঁজ/i;
const MAILS = /\b(?:mail|outlook|spark|airmail|mimestream|thunderbird)\b/i; const RETURN = /^(?:return|enter)$/; const HARD = /^(?:cmd|command|meta|ctrl|control)\+(?:return|enter)$/;

/**
 * Does this step let something go out? `verdict` is what the rules of gate.js say about it.
 * A button or a link that says so with a few words; ⌘↩ and Return where they send. Return in a page's form is left to the AI: it also adds a line to a list.
 */
function goesOut({ command, element = null, app = null, focused = null, verdict = {} } = {}) {
  const cmd = String((command && command.cmd) || ''); const combo = String((command && command.combo) || '').toLowerCase().replace(/\s+/g, '');
  const says = (e) => { const t = String((e && e.label) || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\([^)]*\)/g, ' ').trim(); return !!t && t.split(/\s+/).length <= 5 && !STARTS.test(t) && GOES.test(t) && !FIELD.test(`${e.kind || ''} ${e.role || ''}`); };
  if (['click', 'double', 'press'].includes(cmd)) return says(element);
  if (cmd === 'type') return /\n/.test(String(command.text || '')) && ['newline-sends', 'chat-return'].includes(verdict.rule) && !MAILS.test(String((app && (app.name || app.bundleId)) || ''));
  if (cmd !== 'key') return false; if (HARD.test(combo)) return verdict.category === 'send'; if (combo === 'space') return says(focused); if (!RETURN.test(combo)) return false;
  if (says(focused)) return true; if (focused && FIND.test(`${focused.kind || ''} ${focused.label || ''} ${focused.placeholder || ''}`)) return false;
  return verdict.rule === 'chat-return' || (verdict.rule === 'return-sends' && isChatApp(app) && !MAILS.test(String((app && (app.name || app.bundleId)) || '')));
}

const YES = /^\W*(?:yes|yeah|yep|yup|ok|okay|sure|go ahead|do it|do that|please do|fine|good|great|perfect|looks good|that'?s it|ja|jawohl|passt|gut|mach das|oui|d'accord|vas-y|parfait|sí|si|dale|claro|vale|perfecto|sim|pode|certo|va bene|perfetto|да|давай|хорошо|отлично|так|гаразд|tak|dobrze|evet|tamam|olur|haan|haa?n ji|thik (?:hai|ache)|theek hai|hya|ha|ji|है?हाँ|हां|जी|ठीक|হ্যাঁ|হ্যা|জি|ঠিক|আচ্ছা|نعم|أيوه|ايوه|تمام|حسنا|بله|باشه|はい|うん|お願い|いいよ|네|예|응|좋아|是|好|行|可以|对|對|嗯)(?![\p{L}\p{M}])|^(?:はい|お願い|是|好|行|可以|네|좋아)/iu;
const NO = /^\W*(?:no|nope|not|don['’]?t|wait|hold on|stop|nein|nicht|noch nicht|warte|non|pas|attends|não|nao|espera|nie|нет|не|ні|hayır|na|nahi|না|नहीं|मत|لا|نه|いいえ|まだ|아니|아직|不|别|別|先不)(?![\p{L}\p{M}])|^(?:不|别|別|まだ|아니)/iu;
const BAN = /\b(?:not|never|don['’]?t|without|nicht|ohne|ne|pas|sans|sin|não|sem|non|senza|niet|zonder|nie|bez|не|без)\b|(?:না|नहीं|मत|لا|不|别|別)/iu;
/** Nothing but the order to let go what is there: "send it", "ok, send the mail now". */
const ONLY = /^\W*(?:(?:please|now|ok|okay|yes|and|then|just|you can|great|perfect|good)\W+)*(?:send|submit|post|publish)(?:\s+(?:it|that|this|them|both|(?:the|my|this|that)\s+(?:mail|e-?mail|message|form|post|reply|answer|draft|application|order)))?(?:\W+(?:now|off|out|please|then|as it is|like that|like this|right away))*\W*$/i;
const few = (t, n) => (CJK.test(t) ? t.length <= n * 4 : t.split(/\s+/).length <= n);

/** Do these words of the user let it go out? `waits`: something is ready and they were asked. A yes in a language that is not in the list is taken when it is short: what it means, the AI judges as well. */
function lets(words, { waits = false } = {}) {
  const t = String(words || '').trim(); if (!t) return false; const sends = GOES.test(t);
  if (sends && BAN.test(t)) return false; if (ONLY.test(t)) return true; if (!waits) return sends && few(t, 3) && !/\b(?:send|submit|post|publish)\b/i.test(t);
  if (NO.test(t)) return sends && !/^\W*(?:not|don)/i.test(t); return sends || (YES.test(t) && few(t, 6)) || few(t, 2);
}
/** Did it end with a question? */
const asks = (text) => /[?？؟]["”’»)\s]*$/.test(String(text || ''));
module.exports = { TOLD, HELD, goesOut, lets, asks, says: (t) => GOES.test(String(t || '')) };
