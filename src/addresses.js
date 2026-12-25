'use strict';
/**
 * An email address goes into a field only when it comes from somewhere: from the user, from the memory, or from the screen of this job. An AI may know another one, for example that of
 * the account it runs on; it is not for it to give that away, nor to make one up.
 */
const MAIL = /[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu; const low = (t) => String(t || '').normalize('NFKC').toLowerCase(); const mails = (t) => low(t).match(MAIL) || [];
function strange() {
  const user = new Set(); const seen = new Set(); const held = new Set(); const fill = (set, list) => { for (const x of list.flat(3)) for (const m of mails(x)) set.add(m); };
  // "asha at haat dot example": said aloud or written so, it is theirs all the same
  const bare = []; const loose = (t) => low(t).replace(/\s*(?:\(at\)|\[at\]|\bat\b|एट|অ্যাট|@)\s*/gu, '@').replace(/\s*(?:\bdot\b|\bpunkt\b|\bpunto\b|\bpoint\b|डॉट|ডট|\.)\s*/gu, '.').replace(/[\s-]+/g, '');
  return {
    said(list) { const l = [list].flat(3).filter(Boolean); fill(user, l); bare.push(...l.map(loose)); },
    shown(...list) { for (const m of list.flatMap(mails)) if (!held.has(m)) seen.add(m); },
    why(step) {
      if (!step || !['type', 'fill'].includes(step.action) || step.given) return ''; const odd = mails(step.text).find((m) => !user.has(m) && !seen.has(m) && !bare.some((b) => b.includes(m.replace(/-/g, '')))); if (!odd) return ''; held.add(odd);
      return 'the user has not given you this email address, and it does not stand on the screen. If you need one, ask the user which one to take';
    },
  };
}
module.exports = { strange };
