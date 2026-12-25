'use strict';
/** Is there an app of exactly this name on the computer? So "open YouTube" opens the app where there is one, and the web site where there is none. */
const fs = require('fs'); const os = require('os'); const path = require('path');
const clean = (s) => String(s).normalize('NFC').toLowerCase().trim();

function createInstalled({ platform = process.platform, home = os.homedir(), dirs = null, run = null, desktopFiles = () => [], now = Date.now } = {}) {
  let names = null; let at = 0;
  const folders = dirs || ['/Applications', '/System/Applications', '/System/Applications/Utilities', path.join(home, 'Applications'), path.join(home, 'Applications', 'Chrome Apps.localized'), path.join(home, 'Applications', 'Edge Apps.localized')];
  const mac = async () => new Set((await Promise.all(folders.map((d) => fs.promises.readdir(d).catch(() => [])))).flat().filter((f) => f.endsWith('.app')).map((f) => clean(f.slice(0, -4))));
  // The Start menu also holds the apps of the Store, which are in no folder one could read.
  const ask = run || (() => new Promise((res) => { require('child_process').execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | ForEach-Object { $_.Name }'], { timeout: 6000, windowsHide: true, maxBuffer: 1 << 20 }, (e, out) => res(e ? '' : out)); }));
  const win = async () => { if (!names || now() - at > 600000) { names = ask().then((t) => new Set(String(t).split(/\r?\n/).map(clean).filter(Boolean))); at = now(); } return names; };
  return async (name) => { try { return (await (platform === 'darwin' ? mac() : platform === 'win32' ? win() : new Set(desktopFiles().flatMap((a) => [a.name, a.own]).filter(Boolean).map(clean)))).has(clean(name)); } catch (_) { return false; } };
}
module.exports = { createInstalled };
