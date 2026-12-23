'use strict';
/**
 * Simple commands that need no AI and no key: "open Calculator, type 12*34, press return". Every part must be
 * understood, or the whole line is a job for the AI. They run through the same engine and the same safety gate.
 */
const KEYS = { enter: 'return', esc: 'escape', del: 'delete', 'page up': 'pageup', 'page down': 'pagedown', spacebar: 'space' };
const NAMED = /^(return|escape|delete|backspace|tab|space|up|down|left|right|home|end|pageup|pagedown|f([1-9]|1[0-2])|[a-z0-9])$/;
const MOD = { cmd: 'cmd', command: 'cmd', ctrl: 'ctrl', control: 'ctrl', alt: 'alt', option: 'alt', shift: 'shift' };

function combo(text, platform) {
  const parts = String(text).trim().toLowerCase().replace(/^the /, '').replace(/ key$/, '').split(/\s*\+\s*/);
  const last = KEYS[parts[parts.length - 1]] || parts[parts.length - 1];
  const mods = parts.slice(0, -1).map((m) => (m === 'primary' ? (platform === 'darwin' ? 'cmd' : 'ctrl') : MOD[m]));
  return NAMED.test(last) && mods.every(Boolean) ? [...mods, last].join('+') : '';
}
function one(part, platform) {
  const t = part.trim(); let m;
  if ((m = /^(?:open|start|launch)\s+([^,;"\n]{2,60})$/i.exec(t)) && !/\b(and|then|to|with|in|on|the|a|my|https?|www)\b|[/\\.]{1,}\w*\//i.test(m[1])) return { action: 'open', app: m[1].trim() };
  if ((m = /^type\s+(?:"([^"]+)"|“([^”]+)”|(.+))$/is.exec(t))) return { action: 'type', text: m[1] || m[2] || m[3] };
  if ((m = /^press\s+(.+)$/i.exec(t))) { const c = combo(m[1], platform); return c ? { action: 'key', combo: c } : null; }
  if ((m = /^wait(?:\s+(\d+(?:\.\d+)?)\s*(?:s|sec|seconds?)?)?$/i.exec(t))) return { action: 'wait', ms: Math.min(5000, Math.round(Number(m[1] || 1) * 1000)), full: true };
  if ((m = /^scroll\s+(up|down)(?:\s+(a bit|a little|a lot))?$/i.exec(t))) return { action: 'scroll', dy: (/up/i.test(m[1]) ? -1 : 1) * (!m[2] ? 15 : /lot/i.test(m[2]) ? 60 : 5) };
  return null;
}
/** The steps, or null when a part is not a simple command. Commas inside quotes belong to the text. */
function parse(line, platform = process.platform) {
  const parts = String(line || '').trim().replace(/[.!]$/, '').match(/(?:"[^"]*"|“[^”]*”|[^,;"“])+/g);
  if (!parts || parts.length > 12) return null;
  const steps = [];
  for (const p of parts) { const s = one(p.replace(/^\s*(?:and\s+then|then|and)\s+/i, ''), platform); if (!s) return null; steps.push(s); }
  return steps;
}
module.exports = { parse };
