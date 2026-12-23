'use strict';
/**
 * Whose key is it, and does it work? A key is tried by opening a live session and closing it again: no picture, no
 * text and no sound goes out, so it costs nothing, and it proves more than a list of models would.
 */
const NAMES = { openai: 'OpenAI', gemini: 'Google Gemini' };

/** 'openai', 'gemini' or '' (unknown). Other companies' keys that look alike are named, so the user knows why it is refused. */
function whose(key) {
  const k = String(key || '').trim();
  if (/^sk-ant-/.test(k)) return { backend: '', other: 'Anthropic' };
  if (/^sk-or-/.test(k)) return { backend: '', other: 'OpenRouter' };
  if (/^sk-/.test(k)) return { backend: 'openai' };
  if (/^(AIza|AQ\.)/.test(k)) return { backend: 'gemini' };
  return { backend: '' };
}

/** What went wrong, for a person. The key itself is never part of it. */
function explain(error, backend, key = '') {
  let t = String((error && error.message) || error || '');
  if (key) t = t.split(key).join('(key)');
  const n = NAMES[backend] || backend;
  if (/\b401\b|\b403\b|invalid.{0,12}api.?key|incorrect api key|api key not valid|unauthori[sz]ed|permission.?denied/i.test(t)) return `${n} does not accept this key. Copy it again, whole.`;
  if (/credit|quota|billing|\b429\b/i.test(t)) return `The key is right, but this ${n} account has no credit left. Add credit there, then test again.`;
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
  if (/insufficient.?quota|quota|credit|billing|\b402\b|\b429\b|payment/i.test(t)) return 'credit';
  if (/api.?key|\b401\b|\b403\b|unauthori[sz]ed|permission.?denied|no key/i.test(t)) return 'key';
  return out.code === 'timeout' || out.code === 'open_failed' || /ENOTFOUND|EAI_AGAIN|ECONN|ENETUNREACH|ETIMEDOUT|EHOSTUNREACH|did not open in time|\(10(?:01|06|11|12|13)\b/i.test(t) ? 'network' : '';
}
const WHY = { credit: (n) => `The ${n} account has no credit left.`, key: (n) => `${n} does not accept the saved key.`, network: (n) => `${n} cannot be reached.` };
const because = (c, backend) => (WHY[c] ? WHY[c](NAMES[backend] || backend) : '');

/** Another AI service: does it answer at that address, see pictures and call functions? Only a red square is sent. */
async function testService({ url, key = '', model, createChatDriver, tools }) {
  const k = String(key || '').trim(); const m = String(model || '').trim(); if (/\s/.test(k)) return { ok: false, error: 'This does not look like a key: there is a space in it.' }; if (!m) return { ok: false, error: 'Choose a model.' };
  let d; try { d = createChatDriver({ baseUrl: url, apiKey: k, model: m, tools }); } catch (e) { return { ok: false, error: e.message }; }
  try { return await d.test(); } catch (e) { const t = String((e && e.message) || e); return { ok: false, error: /^This model /.test(t) ? t : explain(e, d.name, k).replace('the chosen live model. Leave the model field empty, or pick another one.', 'this model. Choose another one.') }; }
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
module.exports = { whose, explain, testKey, testService, cause, because, NAMES };
