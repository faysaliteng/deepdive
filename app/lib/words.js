'use strict';
/**
 * Words with a meaning of their own when they are spoken: "stop" in the languages of the speech models, and the name the
 * app answers to. A stop word only counts when nothing else is said: "stop the music" is a command.
 */
const STOP = [
  'stop', 'stop it', 'stop that', 'stop now', 'stop the job', 'stop everything', 'stop working', 'cancel', 'cancel it', 'cancel that', 'cancel the job', 'abort', 'halt', 'enough', "that's enough", // en
  'stopp', 'anhalten', 'aufhören', 'hör auf', 'abbrechen', 'abbruch', 'brich ab', 'genug', // de
  'arrête', 'arrête ça', 'arrêtes', 'arrêter', 'arrêtez', 'arrête-toi', 'arrêt', 'annule', 'annuler', 'annulez', 'assez', 'ça suffit', // fr
  'para', 'parar', 'para ya', 'detente', 'detén', 'alto', 'cancela', 'cancelar', 'basta', 'ya basta', // es
  'fermati', 'ferma', 'fermo', 'fermare', 'annulla', 'annullare', 'smettila', // it
  'pare', 'pára', 'pare já', 'cancele', 'chega', // pt
  'stoppen', 'annuleer', 'annuleren', 'hou op', 'ophouden', 'genoeg', // nl
  'zatrzymaj', 'zatrzymaj się', 'przestań', 'anuluj', 'dość', 'stój', 'przerwij', // pl
  'стоп', 'остановись', 'останови', 'остановить', 'хватит', 'отмена', 'отмени', 'отменить', 'прекрати', 'стой', // ru
  'зупинись', 'зупини', 'зупинити', 'досить', 'скасуй', 'скасувати', 'відміна', 'припини', 'стій', // uk
  'dur', 'durdur', 'iptal', 'iptal et', 'yeter', 'bırak', // tr
  'توقف', 'قف', 'أوقف', 'إلغاء', 'ألغ', 'كفى', 'ستوب', // ar
  'रुको', 'रुकिए', 'रुक जाओ', 'रोको', 'रोक दो', 'बस', 'बस करो', 'रद्द करो', 'स्टॉप', // hi
  'থামো', 'থামুন', 'থাম', 'থামাও', 'বন্ধ করো', 'বন্ধ কর', 'বাতিল', 'বাতিল করো', 'স্টপ', // bn
  '停', '停止', '停下', '停下来', '停一下', '取消', '别动', '住手', // zh
  'ストップ', '止まれ', '止まって', '止めて', '止めろ', 'とめて', 'とまれ', 'やめて', 'やめろ', '中止', 'キャンセル', // ja
  '멈춰', '멈춰요', '멈추세요', '그만', '그만해', '정지', '중지', '취소', '스톱', // ko
];
const PLEASE = ['please', 'bitte', "s'il te plaît", "s'il vous plaît", 'por favor', 'per favore', 'alsjeblieft', 'proszę', 'пожалуйста', 'будь ласка', 'lütfen', 'من فضلك', 'कृपया', 'প্লিজ', '请', 'ください', '주세요', 'now', 'jetzt', 'ok', 'okay', 'no', 'hey swoopdive'];
/** Small letters, no marks, no accents where they are only writing (Latin, Greek, Cyrillic й stays й; Arabic without vowel signs). */
const flat = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[’`´]/g, "'").replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').normalize('NFD').replace(/([a-z])\p{M}+/gu, '$1').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}']+/gu, ' ').trim();
const STOPS = new Set(STOP.map(flat)); const POLITE = PLEASE.map(flat).sort((a, b) => b.length - a.length);
const NO_SPACES = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/;

/** Is this only a stop word? Also said twice, or with a please. */
function isStop(text) {
  let t = flat(text); if (!t || t.length > 60) return false;
  for (let again = true; again;) {
    if (STOPS.has(t)) return true;
    again = false;
    for (const p of POLITE) { const cut = t.startsWith(`${p} `) ? t.slice(p.length + 1) : t.endsWith(` ${p}`) ? t.slice(0, -p.length - 1) : NO_SPACES.test(p) && t !== p && t.startsWith(p) ? t.slice(p.length).trim() : NO_SPACES.test(p) && t !== p && t.endsWith(p) ? t.slice(0, -p.length).trim() : ''; if (cut) { t = cut; again = true; break; } }
  }
  const words = t.split(' '); for (let n = 1; n <= words.length / 2; n++) { const first = words.slice(0, n).join(' '); if (words.length % n === 0 && STOPS.has(first) && words.every((w, i) => w === words[i % n])) return true; }
  return words.length > 1 && words.length <= 4 && words.every((w) => STOPS.has(w));
}
/** A stop word anywhere: only for what is heard while the app itself is talking. */
function hasStop(text) { const t = ` ${flat(text)} `; for (const s of STOPS) if (NO_SPACES.test(s) ? t.includes(s) : t.includes(` ${s} `)) return true; return false; }

/**
 * "Hey SwoopDive" the way the speech models write it, collected from twenty voices with their accents: "hey, swoop dive", "Hey Soup Dive",
 * "Hey sweep die". It needs the greeting: the bare name is a topic, not a call.
 */
const SWOOP = "(?:k?s[wvu]?(?:oo|o|u|ou|uo|ee|eo|a|i)(?:p+|b)e?d?|s[lchtn]+oo?[pt]|s[lh]?oo[pt]|sloop|slope|sleep|swoo|wh?oops?|super|suop|swimm?[tp]?|smooth|свуп|суп|суип|сўп|сув|سووب|سوب|سوووب|स्वूप|सूप|स्वुप|সুপ|সোয়ুপ|স্যুপ|সোয়াপ|スウープ|スープ|スワップ|스웁|스우프|수프|스쿱)";
const DIVE = "(?:d(?:ive|ives|ived|iver|ife|yve|aive|ay|rive|ie|ied|ies|ime|eif|ave)|дайв|даив|даиф|дайф|دايف|डाइव|ডাইভ|ダイブ|다이브)";
const END = '(?=$|[\\s,.!?…:;"”-])';
const HEY = '(?:hey|hei|hay|hi|ey|he|ok|okay|hé|hello|hallo|эй|хей|окей|هاي|हे|হে|嘿|ヘイ|ねえ|헤이|オーケー)';
const WAKE = new RegExp(`(?:^|[\\s,.!?…"“¡¿-])${HEY}[\\s,.!-]*${SWOOP}[\\s,.-]*${DIVE}${END}[\\s,.!?…:;"”-]*`, 'iu');
/** What else the name turns into: "Okay, so up dive", "Hey, who died? Open…", "Hey swoop. I've opened…". That counts only at the very start, and when a command follows; after what is clearly the name, nothing may follow as well. */
const NEAR = new RegExp(`^[\\s.…-]*(?:hey|hei|hay|hi|ey|he|okay|ok|oh)[\\s,.!-]*(?:(${SWOOP}[\\s,.-]*(?:time|type|live|life|five|nine|knife|guy|i've|they've|the|they|da|di)|so,? ?(?:up|op|auf|ob) ?${DIVE}|so ?(?:updive|optive|opdive)|we ?dive)|s[wlh]?oop|who(?:'s)?[\\s,.-]+(?:died|dive|time|dived)|(?:so |we |she's )?(?:blue|book|root|mood|moon|woo|wood|good|you|whoo|we|so|or)[\\s,.-]*(?:${DIVE}|time|live|five))(?=$|[\\s,.!?…])[\\s,.!?…-]*(.*)$`, 'isu');
/** How the greeting runs into the name with an accent: "His whoop dive", "Kswoop dive", "Face with dive", "Facebook Dive". No greeting stands there any more, so a command has to follow. */
const RUN_ON = new RegExp(`^[\\s.…-]*(?:(?:his|he's|he'll|has|hace|haze|hayes|hase|hells|helfs|face|ace|case|gays|gee|a|and|k|oh|ha[iy]?|days)[\\s,.'-]*(?:${SWOOP}|[ewfh]?w?(?:oo|o)(?:p|b)s?|wook|wooed|would|wood|root|mood|moon|who|woo|will|with|blue)|facebook|hasewoop|hasewn?|hayswoop|heyswoop|ai?swoo?p|face ?woo|helfs ?wo,?(?: ?(?:auf|ob|ab|auch))?|sha?zoo)[\\s,.-]*(?:${DIVE}|live|diet)(?=$|[\\s,.!?…])[\\s,.!?…-]*(.*)$`, 'isu');
const CLEAR = /^\W*(?:(?:face|ace|case|hace|haze|hayes|hase|has|his|k|hay|a)\W*(?:s?wh?oo[pb]s?|s[lw]oop|[fh]oop|woo)|hasewn?)\W*(?:dive|died?)\W*$/i; // with nothing behind it only what nobody says otherwise
/** The name alone, right before a plain command: "SwoopDive, open the browser". */
const BARE = new RegExp(`^[\\s.…-]*(?:${SWOOP}[\\s-]?(?:${DIVE}|live|time|five|5|guy|i've)|so dive)[\\s,.!?…-]+((?:please |now )*(?:open|opened|close|closed|start|started|stop|scroll|search|type|press|click|play|pause|switch|zoom|new tab|new window|undo|minimi[sz]e)\\b(?! (?:to|of|in|into|on|and|is|was|for)\\b).*)$`, 'isu');
const NEXT = /^(?:$|(?:please |can you |could you |now )*(?:open|opened|close|closed|start|started|launch|stop|stopped|cancel|new|go|going|search|find|type|press|click|scroll|play|show|write|send|take|make|switch|turn|zoom|copy|paste|undo|redo|save|minimi[sz]e|again|repeat|what|how|tell|read|call|set|add|create|book|look)\b)/i;
const hears = (s) => s.trim().replace(/^opened\b(?= (?:the|a|an|my|your)\b)/i, 'open').replace(/^(clos|start|stopp)ed\b/i, (x) => ({ closed: 'close', started: 'start', stopped: 'stop' })[x.toLowerCase()]);
/** What follows the name, or null when it was not called. */
function called(text) {
  const t = String(text || ''); if (/^\W*swoop ?dive\W*$/i.test(t)) return ''; const m = WAKE.exec(t); if (m) { const rest = t.slice(m.index + m[0].length).trim(); return /^hi\b|^he\b/i.test(m[0].trim()) && rest && !NEXT.test(rest) ? null : rest; }
  const s = t.replace(/[’`´]/g, "'"); const far = RUN_ON.exec(s); if (far && (far[1].trim() ? NEXT.test(far[1].trim()) : CLEAR.test(s))) return hears(far[1]); const bare = BARE.exec(s); if (bare) return hears(bare[1]);
  const n = NEAR.exec(s); if (!n) return null; const rest = n[2].trim(); if (rest && !n[1] && /^(?:how|what|can|could|call|look|tell|read|now|please)\b/i.test(rest)) return null; // someone of a name like it
  return rest ? (NEXT.test(rest) ? hears(rest) : null) : n[1] ? '' : null;
}

/** "Show me how to …": the user wants to do it, and be shown where. */
const HOW = /^(?:show me how|teach me|(?:can|could) you show me how|show how|zeig(?:e|en sie)? (?:mir|uns)(?: mal| bitte)*,? wie|montre(?:[- ]moi|z[- ]moi)? comment|(?:muéstrame|enséñame|muestra)(?: a)? c[oó]mo|(?:mostra|mostre|ensina)(?:[- ]me)? como\b|me (?:mostr[ae]|ensin[ae]) como\b|(?:mostrami|fammi vedere|insegnami) come\b|laat (?:me|mij)(?: even)? zien hoe|pokaż(?: mi)?,? jak|покажи(?:те)?(?: мне| мені)?,? (?:как|як)|bana .{2,80} (?:göster|öğret)|(?:ارني|علمني) كيف|मुझे (?:दिखाओ|दिखाइए|बताओ|सिखाओ) (?:कि )?कैसे|আমাকে (?:দেখাও|দেখান|শেখাও) (?:কীভাবে|কিভাবে)|(?:教我|告诉我怎么|给我演示)|.{2,80}(?:方法を(?:教えて|見せて)|やり方を)|.{2,80}(?:방법을?|하는 법을?) ?(?:알려|보여|가르쳐))/iu;
const wantsShown = (text) => HOW.test(String(text || '').normalize('NFC').replace(/[أإآ]/g, 'ا').trim());

const SCRIPT = [[/\p{Script=Bengali}/u, 'bn'], [/\p{Script=Devanagari}/u, 'hi'], [/\p{Script=Hangul}/u, 'ko'], [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, 'ja'], [/\p{Script=Han}/u, 'zh'], [/[іїєґ]/i, 'uk'], [/\p{Script=Cyrillic}/u, 'ru'], [/[پچژگ]/, 'fa'], [/\p{Script=Arabic}/u, 'ar'], [/\p{Script=Greek}/u, 'el'], [/\p{Script=Thai}/u, 'th']];
const COMMON = {
  en: 'the and is are was were to of in on for with it you your not this that has have done open now', de: 'der die das und ist sind war ein eine einen zu von mit auf für nicht ich du dein deine wurde fertig im den dem', fr: 'le la les et est sont un une des du de pour avec pas je tu vous votre dans sur fait ouvert au ce',
  es: 'el la los las y es son un una de del para con no que en tu su está hecho listo se al', pt: 'o a os as e é são um uma de do da para com não que em seu sua está feito no na', it: 'il la lo gli le e è sono un una di del della per con non che in tuo sua fatto è nel si', nl: 'de het een en is zijn van voor met niet ik je jouw op in dat deze klaar', pl: 'i jest są nie na w z do to się jak twój gotowe że o dla', tr: 've bir bu için ile değil var yok açık tamam çok ne sen',
};
/** The language of a text, for the voice that reads it. Short texts are a guess: `other` wins a tie. */
function langOf(text, other = 'en') {
  const t = String(text || ''); for (const [re, l] of SCRIPT) if ((t.match(new RegExp(re.source, `g${re.flags}`)) || []).length > t.length / 6) return l;
  const words = t.toLowerCase().match(/\p{L}+/gu) || []; let best = other; let most = 0;
  for (const l of [other, ...Object.keys(COMMON)]) { const set = new Set((COMMON[l] || '').split(' ')); const n = words.filter((w) => set.has(w)).length; if (n > most) { most = n; best = l; } }
  return best;
}
/** How the models write "stop" and "cancel" now and then. Only looked at while a job runs, where one such word can mean nothing else. */
const NEARLY = new Set(['stuck', 'stock', 'stock it', 'stob', 'stub', 'stopped', 'stop the', 'stopen', 'estupo', 'council', 'counsel', 'cancels', 'abrechen', 'firmati', 'a nulla', 'anula']);
const nearlyStop = (text) => isStop(text) || NEARLY.has(flat(text));
/** "What next?" – "nothing": the talk is over. */
const BYES = new Set(['no', 'nope', 'no thanks', 'no thank you', 'nothing', 'nothing else', 'nothing more', 'thats all', "that's all", 'that is all', 'that was all', 'thats it', "that's it", 'thanks', 'thank you', 'thank you very much', 'ok thanks', 'okay thanks', 'ok thank you', 'okay thank you', 'bye', 'bye bye', 'goodbye', 'im done', "i'm done", 'we are done', 'nein', 'nein danke', 'danke', 'das wars', "das war's", 'das war alles', 'nichts', 'nichts mehr', 'tschüss', 'non', 'non merci', 'merci', "c'est tout", 'cest tout', 'rien', 'no gracias', 'gracias', 'eso es todo', 'nada', 'nada más', 'no grazie', 'grazie', 'è tutto', 'basta così', 'não', 'não obrigado', 'obrigado', 'obrigada', 'é tudo', 'nee', 'nee dank je', 'dank je', 'dat is alles', 'nie dziękuję', 'dziękuję', 'to wszystko', 'нет', 'нет спасибо', 'спасибо', 'это всё', 'это все', 'дякую', 'це все', 'hayır', 'teşekkürler', 'teşekkür ederim', 'hepsi bu', 'لا', 'شكرا', 'لا شكرا', 'नहीं', 'धन्यवाद', 'शुक्रिया', 'बस', 'না', 'ধন্যবাদ', 'আর কিছু না', '不用了', '没有了', '谢谢', 'いいえ', 'ありがとう', '以上です', '아니요', '감사합니다', '됐어요']);
const isBye = (text) => { const t = flat(text).replace(/^(?:oh|ah|okay|ok|alright|all right|great|perfect|good|well|super|gut) (?=.)/, '').replace(/ s[wv]?(?:oo|ou|u|ee)p ?div?e$/, ''); return BYES.has(flat(text)) || BYES.has(t); };
module.exports = { isBye, nearlyStop, isStop, hasStop, called, flat, langOf, wantsShown, STOP };
