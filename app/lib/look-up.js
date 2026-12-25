'use strict';
/** For an AI that cannot search the web itself: what Wikipedia has about a claim. Only the words of the claim go out, nothing about the user. */
const SPACES = /\s+/g; const words = (t) => [...new Set(String(t || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])];
/** The sentences of a text that have the most words of the claim, in their order. */
function near(text, claim, most = 5) {
  const w = words(claim); const all = String(text || '').replace(SPACES, ' ').match(/[^.!?。！？।]+[.!?。！？।]*(?=\s|$)/g) || []; const how = all.map((s, i) => { const l = s.toLowerCase(); return { i, s: s.trim(), n: w.filter((x) => l.includes(x)).length + (i < 2 ? 1 : 0) }; });
  return how.sort((a, b) => b.n - a.n || a.i - b.i).slice(0, most).sort((a, b) => a.i - b.i).map((x) => x.s).join(' ').slice(0, 1200);
}
function createLookUp({ fetchFn = (...a) => fetch(...a), langOf = () => 'en', pages = 4, ms = 12000 } = {}) {
  const get = async (lang, q) => { const r = await fetchFn(`https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...q })}`, { redirect: 'error', signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'SwoopDive (desktop app)' } }); if (!r.ok) throw new Error(`Wikipedia answered ${r.status}.`); return r.json(); };
  async function from(lang, claim, search) {
    const hits = (((await get(lang, { action: 'query', list: 'search', srlimit: String(pages), srsearch: search })).query || {}).search || []).map((x) => x.title); if (!hits.length) return [];
    return (await Promise.all(hits.map(async (title) => { try { const p = ((await get(lang, { action: 'query', prop: 'extracts|info', inprop: 'url', explaintext: '1', redirects: '1', titles: title })).query || {}).pages[0]; return p && p.extract ? { url: p.canonicalurl || p.fullurl, title: p.title, text: near(p.extract, claim) } : null; } catch (_) { return null; } }))).filter((x) => x && x.url && x.text);
  }
  /** @returns {Promise<{ text: string, found: string[] }>} */
  return async (claim, search = '') => {
    const lang = /^[a-z]{2}$/.test(langOf(claim, 'en')) ? langOf(claim, 'en') : 'en'; const ask = String(search || '').trim().slice(0, 120); let all = await from(lang, claim, ask || words(claim).join(' ').slice(0, 200)); if (!all.length && ask) all = await from(lang, claim, words(claim).slice(0, 5).join(' '));
    return { found: all.map((x) => x.url), text: all.map((x) => `${x.url}\n${x.title}: ${x.text}`).join('\n\n') };
  };
}
module.exports = { createLookUp, near };
