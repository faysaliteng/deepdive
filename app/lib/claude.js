'use strict';
/** Deepdive as a tool of Claude: the entry in Claude Desktop's configuration, and the line for Claude Code. */
const fs = require('fs');
const os = require('os');
const path = require('path');

function configFile({ platform = process.platform, home = os.homedir(), env = process.env } = {}) {
  if (env.DEEPDIVE_CLAUDE_CONFIG) return env.DEEPDIVE_CLAUDE_CONFIG;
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
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function status(entry, file = configFile()) {
  if (!file) return { installed: false, connected: false, file: '' };
  const installed = fs.existsSync(path.dirname(file));
  try { const { config } = read(file); const e = (config.mcpServers || {}).deepdive; return { installed, connected: !!e, current: !!e && same(e, entry), file }; } catch (_) { return { installed, connected: false, broken: true, file }; }
}
function save(file, config, there) {
  if (there) fs.copyFileSync(file, `${file}.before-deepdive`);
  const tmp = `${file}.new`; fs.writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 }); fs.renameSync(tmp, file);
}
function connect(entry, file = configFile()) {
  if (!file || !fs.existsSync(path.dirname(file))) throw new Error('Claude Desktop is not installed on this computer.');
  let r; try { r = read(file); } catch (_) { throw new Error(`Claude's settings file could not be read, so it was left as it is: ${file}`); }
  save(file, { ...r.config, mcpServers: { ...(r.config.mcpServers || {}), deepdive: entry } }, r.there);
}
function disconnect(file = configFile()) {
  let r; try { r = read(file); } catch (_) { throw new Error(`Claude's settings file could not be read, so it was left as it is: ${file}`); }
  if (!r.config.mcpServers || !r.config.mcpServers.deepdive) return;
  const { deepdive: _gone, ...rest } = r.config.mcpServers; save(file, { ...r.config, mcpServers: rest }, r.there);
}
/** The line to paste in a terminal for Claude Code. */
function commandLine(entry, platform = process.platform) {
  const q = (s) => (platform === 'win32' ? `"${s}"` : `'${String(s).replace(/'/g, "'\\''")}'`);
  const env = Object.entries(entry.env || {}).map(([k, v]) => `--env ${k}=${/^[\w./-]+$/.test(v) ? v : q(v)}`).join(' ');
  return `claude mcp add --scope user deepdive ${env ? `${env} ` : ''}-- ${[entry.command, ...entry.args].map(q).join(' ')}`;
}
module.exports = { configFile, status, connect, disconnect, commandLine };
