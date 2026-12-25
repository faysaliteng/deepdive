'use strict';
/**
 * The lines of public emergency services: 112, 911, 999, 110 and the others. SwoopDive never calls them on its own. In some countries automatic calls to them are
 * against the rules, and a call made by mistake takes the line from somebody who needs it. The user is told whom to enter instead, and may have the number
 * shown beside the question, to call it themselves.
 */
const LINES = new Set(('112 911 999 000 111 110 119 100 101 102 103 104 105 106 107 108 113 114 115 116 117 118 120 122 123 133 140 141 143 144 145 147 150 155 156 158 166 171 177 190 191 192 193 194 195 197 198 199 '
  + '992 993 994 995 996 997 998 1122 1091 1098 1414 1930 15 17 18 061 062 066 988 116117 116000 116111 116123').split(' '));
/** So well known that they mean nothing else, also with a word beside them: "112 India". */
const KNOWN = /(?<!\d)(?:112|911|999|110)(?!\d)/;
const SERVICE = /^(?:emergency|emergencies|police|ambulance|sos|rescue|paramedics?|fire|firefighters?|notruf|polizei|feuerwehr|rettung|rettungsdienst|notarzt|krankenwagen|urgences?|pompiers|samu|secours|gendarmerie|emergencias?|polic[ií]a|bomberos|ambulancia|emergenza|polizia|carabinieri|ambulanza|emergência|polícia|bombeiros|ambulância|politie|brandweer|noodnummer|noodgeval|policja|pogotowie|straż|ratunkowe|policie|záchranka|hasiči|полиция|скорая|пожарная|экстренная|поліція|швидка|полиция|polis|itfaiye|ambulans|polisi|darurat|पुलिस|एम्बुलेंस|एंबुलेंस|आपातकाल|आपातकालीन|দমকল|পুলিশ|অ্যাম্বুলেন্স|জরুরি|شرطة|الشرطة|إسعاف|الإسعاف|طوارئ|الطوارئ|警察|报警|急救|消防|救急|경찰|구급|소방|응급)$/iu;
const BESIDE = /^(?:services?|number|line|call|calls|department|brigade|station|the|and|of|public|help|nummer|numéro|número|numero|de|del|la|помощь|служба|pożarna|सेवा|নম্বর|সেবা)$/iu;

const SCHEME = /^(?:tel|callto|sips?|facetime(?:-audio)?|skype|whatsapp):\/*/i;
/** Digits of any script: ११२, ১১২, １１２ and ١١٢ are 112. */
const plain = (t) => String(t == null ? '' : t).normalize('NFKC').replace(/\p{Nd}/gu, (c) => { const n = c.codePointAt(0); let v = 0; while (v < 9 && /\p{Nd}/u.test(String.fromCodePoint(n - v - 1))) v++; return String(v); });
/** Is this the number of a public emergency service, also when it is written with a country, a 0 for an outside line, a code that hides the caller, or a pause? */
function isPublic(given) {
  const t = plain(given).trim().replace(SCHEME, '').replace(/(?:[,;]|(?:ext|w|p|x)\.?\s*\d*$).*$/i, ''); if (/\p{L}/u.test(t)) return false;
  const n = t.replace(/^\s*[*#]+\d{2,3}[#*]?/, '').replace(/[^\d+]/g, ''); const d = n.replace(/\D/g, ''); if (!d) return false; if (LINES.has(d)) return true;
  if (/^[0789](?:112|911|999|110)$/.test(d) || /^(?:141|1831|31)(?:112|911|999|110)$/.test(d)) return true;
  if (/^(?:\+|00)/.test(n)) { const e = n.replace(/^(?:\+|00)/, ''); return e.length < 7 && [...LINES].some((l) => l.length > 2 && e.endsWith(l) && e.length > l.length); } return false;
}
/** A name such as "Emergency 911", "112", "Police". A person, a care home or an alarm service with a name of its own is none. */
function namesPublic(name) {
  const t = plain(name).trim(); if (!t) return false; if (isPublic(t)) return true; const all = t.split(/[^\p{L}\p{M}\d]+/u).filter(Boolean); if (KNOWN.test(t) && all.length < 3) return true; const service = all.some((x) => SERVICE.test(x)); return service && (all.some((x) => LINES.has(x)) || all.every((x) => SERVICE.test(x) || BESIDE.test(x)));
}
/** Would this contact lead to such a line? With a full number of its own, a name like "Emergency" is only what the user calls that person. */
function publicOf(c = {}) {
  const own = plain(c.number).replace(/\D/g, '').length > 6; const pages = [c.page, c.message && c.message.page].filter((p) => SCHEME.test(String(p || '')));
  return isPublic(c.number) || (c.also || []).some((x) => isPublic(x)) || pages.some(isPublic) || (own ? isPublic(c.name) : namesPublic(c.name));
}
const NOTE = 'This is the line of a public emergency service, and SwoopDive never calls those on its own. In some countries, the United States among them, automatic calls to such lines are against the rules, and a call made by mistake takes the line from somebody who needs it. Enter somebody who can come and who can call for help: family, a neighbour, or an alarm service with a number of its own. The number itself can be shown beside the question, so that you can call it yourself.';
const why = (name) => `“${name}” is the line of a public emergency service. I never call those on my own. Take it out, and enter somebody who can come and who can call for help: family, a neighbour, or an alarm service with a number of its own.`;
module.exports = { isPublic, namesPublic, publicOf, NOTE, why };
