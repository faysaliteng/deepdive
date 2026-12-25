'use strict';
/**
 * Is a screen reader on (VoiceOver, Narrator, NVDA, JAWS, Orca)? Then the user probably sees little or nothing: the AI is told so, SwoopDive says only what is an
 * answer, a question or a warning, and before it speaks it presses the one key by which every one of them falls silent (Control), so that never two voices
 * talk at once. It only looks which programs run; nothing of the screen reader is changed.
 */
const { execFile } = require('child_process');
const WIN = { 'narrator.exe': 'Narrator', 'nvda.exe': 'NVDA', 'jfw.exe': 'JAWS' };

function createReader({ platform = process.platform, exec = execFile, freshMs = 20000, now = Date.now } = {}) {
  let name = ''; let at = -Infinity; let asking = null;
  const run = (cmd, args) => new Promise((r) => { try { exec(cmd, args, { timeout: 4000, windowsHide: true }, (e, out) => r(e && !out ? '' : String(out || ''))); } catch (_) { r(''); } });
  /** Looks again when the last look is older than a moment. */
  async function look() {
    if (now() - at < freshMs) return name; if (asking) return asking;
    asking = (async () => {
      if (platform === 'darwin') name = /\d/.test(await run('/usr/bin/pgrep', ['-x', 'VoiceOver'])) ? 'VoiceOver' : '';
      else if (platform === 'win32') { const all = (await run('tasklist', ['/FO', 'CSV', '/NH'])).toLowerCase(); name = WIN[Object.keys(WIN).find((k) => all.includes(`"${k}"`))] || ''; }
      else if (platform === 'linux') name = /\d/.test(await run('pgrep', ['-f', '-u', String(process.getuid ? process.getuid() : ''), '^([^ ]*python[^ ]* )?[^ ]*/orca( |$)'])) ? 'Orca' : '';
      at = now(); asking = null; return name;
    })(); return asking;
  }
  return { look, on: () => name };
}
module.exports = { createReader };
