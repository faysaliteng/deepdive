'use strict';
/**
 * Does a key work? One for live video is tried by opening a session and closing it again: no picture, no text and no
 * sound goes out, so it costs nothing, and it proves more than a list of models would. Another service gets a red square.
 */
const NAMES = { openai: 'OpenAI', gemini: 'Google Gemini' };
const BUSY = /rate.?limit|too many requests|per minute|overloaded/i; const NO_CREDIT = /credit|quota|billing|insufficient|payment/i;

/** What went wrong, for a person. The key itself is never part of it. `own`: 'here' for a program on this computer, 'near' for one in the own network. */
function explain(error, backend, key = '', own = '') {
  let t = String((error && error.message) || error || '');
  if (key) t = t.split(key).join('(key)');
  const n = NAMES[backend] || backend;
  if (/\b401\b|\b403\b|invalid.{0,12}api.?key|incorrect api key|api key not valid|unauthori[sz]ed|permission.?denied/i.test(t)) return `${n} does not accept this key. Copy it again, whole.`;
  if (BUSY.test(t) && !NO_CREDIT.test(t)) return `${n} takes no more requests for the moment. Wait a minute, then test again.`;
  if (/credit|quota|billing|\b429\b/i.test(t)) return `The key is right, but this ${n} account has no credit left. Add credit there, then test again.`;
  if (own && /ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|ETIMEDOUT|ECONNRESET/i.test(t)) return own === 'here' ? `Nothing answers there on this computer. Start ${/^[\w.]+:\d+$/.test(n) ? 'the program' : n} and switch its server on, then test again.` : `${n} does not answer. Is that computer on, and does its server listen to your network?`;
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|ETIMEDOUT|EHOSTUNREACH/i.test(t)) return `${n} could not be reached. Is this computer online?`;
  if (/did not open in time/i.test(t)) return `${n} did not answer in time. Try again.`;
  if (/model.{0,40}(not found|does not exist|not supported)|\b404\b/i.test(t)) return `This account cannot use the chosen live model. Leave the model field empty, or pick another one.`;
  return `${n}: ${t.slice(0, 160)}`;
}

/**
 * Why a live job could not go on: 'credit', 'key', 'network', or '' when it is about the job itself. Only what the
 * session said counts (it has a code), never the words of a result: a job can be about billing.
 */
function cause(out) {
  const t = String((out && out.message) || ''); if (!out || out.status !== 'failed' || !(/^(?:live_error|open_failed|timeout|closed|no_live)$/.test(out.code || '') || /^The live session failed:/.test(t))) return '';
  if (BUSY.test(t) && !NO_CREDIT.test(t)) return 'busy';
  if (/insufficient.?quota|quota|credit|billing|\b402\b|\b429\b|payment/i.test(t)) return 'credit';
  if (/api.?key|\b401\b|\b403\b|unauthori[sz]ed|permission.?denied|no key/i.test(t)) return 'key';
  return out.code === 'timeout' || out.code === 'open_failed' || /ENOTFOUND|EAI_AGAIN|ECONN|ENETUNREACH|ETIMEDOUT|EHOSTUNREACH|did not open in time|\(10(?:01|06|11|12|13)\b/i.test(t) ? 'network' : '';
}
const WHY = { credit: (n) => `The ${n} account has no credit left.`, key: (n) => `${n} does not accept the saved key.`, network: (n) => `${n} cannot be reached.`, busy: (n) => `${n} takes no more requests for the moment.` };
const because = (c, backend) => (WHY[c] ? WHY[c](NAMES[backend] || backend) : '');

/** Any other AI service: does it answer at that address, in which format, does it call functions, does it see? Only a red square is sent. */
async function testService({ url, key = '', model, core, tools }) {
  const k = String(key || '').trim(); const m = String(model || '').trim(); if (/\s/.test(k)) return { ok: false, error: 'This does not look like a key: there is a space in it.' }; if (!m) return { ok: false, error: 'Choose a model.' };
  const at = (() => { try { return { name: core.services.nameOf(core.baseOf(url)), own: core.services.where(url) }; } catch (e) { return { error: e.message }; } })(); if (at.error) return { ok: false, error: at.error };
  try { return await core.findDoor({ baseUrl: url, apiKey: k, model: m, tools }); } catch (e) { const t = String((e && e.message) || e); return { ok: false, error: /^(?:This model |No AI service )/.test(t) ? t : explain(e, at.name, k, at.own).replace('the chosen live model. Leave the model field empty, or pick another one.', 'this model. Choose another one.') }; }
}

async function testKey({ backend, key, model = '', createRealtime }) {
  const k = String(key || '').trim(); const t0 = Date.now();
  if (!NAMES[backend]) return { ok: false, error: 'Choose OpenAI or Google Gemini.' };
  if (!k) return { ok: false, error: 'Paste a key first.' };
  if (/\s/.test(k)) return { ok: false, error: 'This does not look like a key: there is a space in it.' };
  try {
    const rt = createRealtime({ backend, apiKey: k, model });
    const s = await rt.open({ instructions: 'Connection test.', tools: [], openTimeoutMs: 10000 });
    try { s.close(); } catch (_) {}
    return { ok: true, model: rt.model, ms: Date.now() - t0 };
  } catch (e) { return { ok: false, error: explain(e, backend, k) }; }
}
module.exports = { explain, testKey, testService, cause, because, NAMES };
