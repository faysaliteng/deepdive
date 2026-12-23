'use strict';
/** SwoopDive as a tool of Claude: the entry in Claude Desktop's configuration, and the line for Claude Code. */
const fs = require('fs');
const os = require('os');
const path = require('path');

const OLD = 'deepdive'; // the old name, up to version 0.7: an entry that starts our own program is taken over
const ours = (e) => !!e && Array.isArray(e.args) && e.args.some((a) => /[\\/]bin[\\/]deepdive\.js$/.test(String(a)));
function configFile({ platform = process.platform, home = os.homedir(), env = process.env } = {}) {
  if (env.SWOOPDIVE_CLAUDE_CONFIG) return env.SWOOPDIVE_CLAUDE_CONFIG;
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  if (platform === 'win32') return path.join(env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  return '';
}
/** `{ there, connected, current }`; an unreadable file is an error, never overwritten. */
function read(file) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; return { there: false, config: {} }; }
  if (!text.trim()) return { there: true, config: {} };
  const config = JSON.parse(text);
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('not an object');
  return { there: true, config };
}
const without = (all) => Object.fromEntries(Object.entries(all || {}).filter(([k, e]) => k !== 'swoopdive' && !(k === OLD && ours(e))));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function status(entry, file = configFile()) {
  if (!file) return { installed: false, connected: false, file: '' };
  const installed = fs.existsSync(path.dirname(file));
  try { const { config } = read(file); const all = config.mcpServers || {}; const e = all.swoopdive || (ours(all[OLD]) ? all[OLD] : null); return { installed, connected: !!e, current: !!e && same(e, entry), file }; } catch (_) { return { installed, connected: false, broken: true, file }; }
}
function save(file, config, there) {
  if (there) fs.copyFileSync(file, `${file}.before-swoopdive`);
  const tmp = `${file}.new`; fs.writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 }); fs.renameSync(tmp, file);
}
function connect(entry, file = configFile()) {
  if (!file || !fs.existsSync(path.dirname(file))) throw new Error('Claude Desktop is not installed on this computer.');
  let r; try { r = read(file); } catch (_) { throw new Error(`Claude's settings file could not be read, so it was left as it is: ${file}`); }
  save(file, { ...r.config, mcpServers: { ...without(r.config.mcpServers), swoopdive: entry } }, r.there);
}
function disconnect(file = configFile()) {
  let r; try { r = read(file); } catch (_) { throw new Error(`Claude's settings file could not be read, so it was left as it is: ${file}`); }
  const rest = without(r.config.mcpServers); if (Object.keys(rest).length === Object.keys(r.config.mcpServers || {}).length) return;
  save(file, { ...r.config, mcpServers: rest }, r.there);
}
/** The line to paste in a terminal for Claude Code. */
function commandLine(entry, platform = process.platform) {
  const q = (s) => (platform === 'win32' ? `"${s}"` : `'${String(s).replace(/'/g, "'\\''")}'`);
  const env = Object.entries(entry.env || {}).map(([k, v]) => `--env ${k}=${/^[\w./-]+$/.test(v) ? v : q(v)}`).join(' ');
  return `claude mcp add --scope user swoopdive ${env ? `${env} ` : ''}-- ${[entry.command, ...entry.args].map(q).join(' ')}`;
}
module.exports = { configFile, status, connect, disconnect, commandLine };
