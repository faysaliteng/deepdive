'use strict';
/**
 * Settings, keys, saved jobs and history of the app, in one folder that only the user can read.
 * settings.json holds nothing private. keys.bin and jobs.bin are written only through the cipher (the Keychain on
 * macOS, DPAPI on Windows); without one they stay in memory and are gone when the app quits. The cipher is not asked
 * for anything before there is something to read or to save, and what it could not read is never written over.
 */
const fs = require('fs');
const path = require('path');

const DEFAULTS = { backend: 'openai', models: { openai: '', gemini: '', service: '' }, serviceUrl: '', approvals: 'task', mode: 'drive', speed: 'balanced', shortcut: 'CommandOrControl+Shift+Space', openAtLogin: false, history: true, speak: false, voice: false, voiceModel: 'quick', voiceLanguage: '', voiceWake: false, voiceAuto: true, voiceWhy: true, voiceStay: true, welcomed: false };
const KEYED = ['openai', 'gemini', 'service']; // the ones with a key; 'service' is any other AI service, at serviceUrl; 'claude' is the Claude Code of this computer
const ALLOWED = { backend: [...KEYED, 'claude'], approvals: ['task', 'ask'], mode: ['drive', 'background'], speed: ['deliberate', 'balanced', 'fast'], voiceModel: ['quick', 'precise'], voiceLanguage: require('./voice').LANGUAGES };
const HISTORY = 50;

function createStore({ dir, cipher = null }) {
  const at = (f) => path.join(dir, f);
  const write = (f, data) => { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const tmp = `${at(f)}.new`; fs.writeFileSync(tmp, data, { mode: 0o600 }); fs.renameSync(tmp, at(f)); };
  let refused = false; const unread = new Set();
  const readSealed = (f, none) => {
    if (!cipher || !fs.existsSync(at(f))) return none;
    try { return JSON.parse(cipher.decrypt(fs.readFileSync(at(f), 'utf8'))) || none; } catch (_) { unread.add(f); return none; }
  };
  const writeSealed = (f, v) => {
    if (!cipher) return;
    let data; try { data = cipher.encrypt(JSON.stringify(v)); refused = false; } catch (_) { refused = true; return; } // the user said no: it stays in memory
    if (unread.delete(f)) { try { fs.renameSync(at(f), `${at(f)}.unread`); } catch (_) {} }
    write(f, data);
  };
  let settings = { ...DEFAULTS };
  try { settings = clean({ ...DEFAULTS, ...JSON.parse(fs.readFileSync(at('settings.json'), 'utf8')) }); } catch (_) {}
  let keys = readSealed('keys.bin', {}); let jobs = { saved: [], past: [], ...readSealed('jobs.bin', {}) };

  function clean(s) {
    const out = {};
    for (const [k, d] of Object.entries(DEFAULTS)) {
      const v = s[k];
      if (k === 'models') out.models = Object.fromEntries(KEYED.map((b) => [b, String((v && v[b]) || '').trim().slice(0, 120)]));
      else out[k] = typeof v !== typeof d || (ALLOWED[k] && !ALLOWED[k].includes(v)) ? d : v;
    }
    return out;
  }
  return {
    settings: () => ({ ...settings, models: { ...settings.models } }),
    set(patch) { settings = clean({ ...settings, ...patch, models: { ...settings.models, ...((patch && patch.models) || {}) } }); write('settings.json', `${JSON.stringify(settings, null, 2)}\n`); return this.settings(); },
    /** Only for the engine; the window gets `keyInfo`. */
    key: (backend) => String(keys[backend] || ''),
    setKey(backend, key) { if (!KEYED.includes(backend)) throw new Error('unknown provider'); keys = { ...keys, [backend]: String(key).trim() }; writeSealed('keys.bin', keys); },
    removeKey(backend) { keys = { ...keys }; delete keys[backend]; if (Object.keys(keys).length) writeSealed('keys.bin', keys); else fs.rmSync(at('keys.bin'), { force: true }); },
    keyInfo: () => Object.fromEntries(KEYED.map((b) => [b, keys[b] ? { saved: true, end: keys[b].slice(-4) } : { saved: false }])),
    get sealed() { return !!cipher && !refused; },
    jobs: () => ({ saved: jobs.saved.slice(), past: jobs.past.slice() }),
    save(job) { const name = String(job.name || job.task).trim().slice(0, 80); jobs.saved = [{ id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, task: String(job.task).trim().slice(0, 4000), app: String(job.app || '').trim().slice(0, 80) }, ...jobs.saved].slice(0, 100); writeSealed('jobs.bin', jobs); return jobs.saved[0]; },
    unsave(id) { jobs.saved = jobs.saved.filter((j) => j.id !== id); writeSealed('jobs.bin', jobs); },
    past(entry) { if (!settings.history) return; jobs.past = [entry, ...jobs.past].slice(0, HISTORY); writeSealed('jobs.bin', jobs); },
    forget() { jobs.past = []; writeSealed('jobs.bin', jobs); },
  };
}
module.exports = { createStore, DEFAULTS };
