'use strict';
/**
 * The two formats nearly every AI service speaks, behind one face: how a talk is written down, what a request looks
 * like, and how the answer is put together from the stream. An answer is { text, calls: [{ id, name, args }] } plus
 * what the service wants to get back unchanged with the next request (its thoughts, signed or not).
 */
const PICTURES = 2; const VIEWS = 2; // how many pictures and views in words stay in the talk: older ones cost time and say nothing about the screen now
const dataUrl = (p) => `data:${p.mimeType || 'image/jpeg'};base64,${p.data}`;
const NEWEST = 'The newest picture of the screen:'; const OLD = '(An older picture of the screen was here.)';
const full = (r) => (r.screen ? `${r.said}\n\n${r.screen}` : r.said); const short = (r) => `${r.said} (What stood on the screen then is left out.)`;
const object = (t) => { try { const a = JSON.parse(t || '{}'); return a && typeof a === 'object' && !Array.isArray(a) ? a : null; } catch (_) { return null; } };

const openai = {
  path: '/chat/completions',
  headers: (key, base) => (key ? { authorization: `Bearer ${key}`, ...(/\.azure\.com$/.test(new URL(base).hostname) ? { 'api-key': key } : {}) } : {}),
  talk({ system = '', text, picture = null }) {
    const see = (t, p) => [{ type: 'text', text: t }, { type: 'image_url', image_url: { url: dataUrl(p) } }]; const views = [];
    const messages = [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: picture ? see(text, picture) : text }];
    const user = (words) => { for (const w of words) messages.push({ role: 'user', content: w }); };
    return {
      messages, user,
      answer(m) {
        messages.push({ role: 'assistant', content: m.text || null, ...(m.thought ? { reasoning_content: m.thought } : {}), ...(m.details ? { reasoning_details: m.details } : {}),
          ...(m.calls.length ? { tool_calls: m.calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: object(c.args) ? c.args || '{}' : '{}' }, ...(c.extra ? { extra_content: c.extra } : {}) })) } : {}) });
      },
      results(list, pic, words) {
        for (const r of list) { const told = { role: 'tool', tool_call_id: r.id, content: full(r) }; messages.push(told); if (r.screen) views.push({ told, r }); }
        for (const v of views.splice(0, Math.max(0, views.length - VIEWS))) v.told.content = short(v.r);
        if (pic) { messages.push({ role: 'user', content: see(NEWEST, pic) }); for (const x of messages.filter((m) => Array.isArray(m.content)).slice(0, -PICTURES)) x.content = OLD; }
        user(words);
      },
      /** What can be put right after a refusal, so that the same question is asked again. */
      mend: (status, why, bend) => (status === 400 && /'?user'? after (?:role )?'?tool'?/i.test(why) && !bend.between ? !!(bend.between = true) : false),
    };
  },
  body: ({ model, talk, tools, bend }) => ({
    model, stream: true, tools: tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } })),
    // Some want the model to have a word between a result and the user's next one.
    messages: bend.between ? talk.messages.flatMap((m, i, all) => (m.role === 'user' && i && all[i - 1].role === 'tool' ? [{ role: 'assistant', content: 'I see.' }, m] : [m])) : talk.messages,
  }),
  /** A step on a screen needs a quick look, not a long thought. */
  wish: (model) => (/deepseek|glm|kimi|qwen|hy\d/i.test(model) ? { thinking: { type: 'disabled' } } : {}),
  read(m) {
    return (j) => {
      const c = Array.isArray(j.choices) ? j.choices[0] : null; if (!Array.isArray(j.choices)) return; m.heard = true; if (!c) return; if (c.finish_reason) m.stop = c.finish_reason; const d = c.delta || c.message; if (!d) return;
      if (typeof d.content === 'string') m.text += d.content; if (typeof d.reasoning_content === 'string') m.thought = (m.thought || '') + d.reasoning_content; if (Array.isArray(d.reasoning_details)) m.details = [...(m.details || []), ...d.reasoning_details];
      for (const [i, x] of (d.tool_calls || []).entries()) {
        const at = Number.isInteger(x.index) ? x.index : i; const y = m.calls[at] || (m.calls[at] = { id: '', name: '', args: '' });
        if (x.id) y.id = x.id; if (x.extra_content) y.extra = x.extra_content; if (x.function) { if (x.function.name) y.name = x.function.name; const a = x.function.arguments; y.args += a && typeof a === 'object' ? JSON.stringify(a) : a || ''; }
      }
    };
  },
};

/**
 * The Anthropic format. Newer Claude models sign their thoughts together with everything said before them, so nothing
 * earlier is touched: the talk only grows (the service reads the known part from its cache). When it gets long, the old
 * views go in one stroke, and all thoughts with them.
 */
const THOUGHT = /^(?:redacted_)?thinking$/; const LONG = 60000; // about as many tokens of views and pictures, then it is cut back
const anthropic = {
  path: '/messages',
  headers: (key, base) => ({ 'anthropic-version': '2023-06-01', ...(key ? { 'x-api-key': key, ...(/(?:^|\.)anthropic\.com$/.test(new URL(base).hostname) ? {} : { authorization: `Bearer ${key}` }) } : {}) }),
  talk({ system = '', text, picture = null }) {
    const see = (p) => ({ type: 'image', source: { type: 'base64', media_type: p.mimeType || 'image/jpeg', data: p.data } }); const say = (t) => ({ type: 'text', text: t });
    const messages = [{ role: 'user', content: [say(text), ...(picture ? [see(picture)] : [])] }]; let old = []; // [{ cost, cut }]: what can be cut back later
    const user = (words) => { const c = words.filter((w) => String(w).trim()).map(say); if (c.length) messages.push({ role: 'user', content: c }); };
    const bare = () => { let had = false; for (const m of messages) if (m.role === 'assistant') { const c = m.content.filter((b) => !THOUGHT.test(b.type)); if (c.length !== m.content.length) { had = true; m.content = c.length ? c : [say('(…)')]; } } return had; };
    const cut = (keep) => { const gone = old.slice(0, Math.max(0, old.length - keep)); if (!gone.length) return false; for (const x of gone) x.cut(); old = old.slice(-keep); bare(); return true; };
    return {
      system, messages, user,
      answer(m) { const c = m.blocks.filter((b) => b.type !== 'text' || String(b.text).trim()); messages.push({ role: 'assistant', content: c.length ? c : [say('(…)')] }); },
      results(list, pic, words) {
        const content = list.map((r) => { const b = { type: 'tool_result', tool_use_id: r.id, content: [say(full(r) || 'Done.')], ...(r.isError ? { is_error: true } : {}) }; if (r.screen) old.push({ cost: r.screen.length / 4, cut: () => { b.content = [say(short(r))]; } }); return b; });
        if (pic) { const at = content.push(say(NEWEST), see(pic)) - 1; old.push({ cost: 3000, cut: () => { content[at] = say(OLD); } }); }
        content.push(...words.filter((w) => String(w).trim()).map(say)); messages.push({ role: 'user', content });
        if (old.reduce((n, x) => n + x.cost, 0) > LONG) cut(VIEWS);
      },
      mend(status, why, bend) {
        if (status === 413 || (status === 400 && /too (?:long|large)|context (?:window|length)|maximum context/i.test(why))) return cut(1);
        if (status !== 400) return false;
        if (/max_tokens/i.test(why) && !bend.max) { const n = (why.match(/\d{4,6}/g) || []).map(Number).filter((x) => x < 16000); bend.max = n.length ? Math.max(...n) : 4096; return true; }
        if (/signature|thinking/i.test(why)) return bare(); if (/cache_control/i.test(why) && !bend.uncached) return !!(bend.uncached = true);
        return false;
      },
    };
  },
  body({ model, talk, tools, bend }) {
    const mark = bend.uncached ? {} : { cache_control: { type: 'ephemeral' } }; const last = talk.messages.length - 1; // the marks move on with the talk; they are no part of it
    return {
      model, max_tokens: bend.max || 16000, stream: true, ...(talk.system ? { system: [{ type: 'text', text: talk.system, ...mark }] } : {}), tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema })),
      messages: talk.messages.map((m, i) => (i === last && m.role === 'user' ? { ...m, content: m.content.map((b, k) => (k === m.content.length - 1 ? { ...b, ...mark } : b)) } : m)),
    };
  },
  wish: (model) => (/claude/i.test(model) ? { output_config: { effort: 'low' } } : openai.wish(model)),
  read(m) {
    m.blocks = []; const parts = [];
    const close = (i) => { const b = m.blocks[i]; if (!b || b.type !== 'tool_use' || b.closed) return; const raw = parts[i] || ''; b.closed = true; const c = { id: b.id, name: b.name, args: raw || JSON.stringify(b.input || {}) }; b.input = object(c.args) || {}; m.calls.push(c); };
    const end = () => { for (const i of m.blocks.keys()) close(i); for (const b of m.blocks) if (b) delete b.closed; m.blocks = m.blocks.filter(Boolean); };
    const take = (j) => {
      if (j.type === 'message') { m.heard = true; m.stop = j.stop_reason; for (const b of j.content || []) { m.blocks.push({ ...b }); if (b.type === 'text') m.text += b.text; } return; }
      if (j.type === 'message_start') { m.heard = true; return; }
      if (j.type === 'content_block_start') { m.heard = true; m.blocks[j.index] = { ...j.content_block }; if (j.content_block.type === 'text') m.text += j.content_block.text || ''; return; }
      if (j.type === 'content_block_stop') { close(j.index); return; }
      if (j.type === 'message_delta') { if (j.delta && j.delta.stop_reason) m.stop = j.delta.stop_reason; return; }
      const b = m.blocks[j.index]; const d = j.delta; if (j.type !== 'content_block_delta' || !b || !d) return;
      if (d.type === 'text_delta') { b.text = (b.text || '') + d.text; m.text += d.text; } else if (d.type === 'input_json_delta') parts[j.index] = (parts[j.index] || '') + d.partial_json; else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + d.thinking; else if (d.type === 'signature_delta') b.signature = (b.signature || '') + d.signature;
    };
    return Object.assign(take, { end });
  },
};
module.exports = { openai, anthropic, object };
