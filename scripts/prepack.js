'use strict';
/**
 * Runs before `npm pack` and `npm publish`: builds the macOS helper and the two Linux helpers (x64, arm64) that go into the npm package, so
 * that nobody who installs it needs Xcode or Go, and looks them over. Whatever is wrong with it ends the packing: there is no package without a good helper. The Windows
 * helper needs nothing here; it goes along as source, and Windows' own compiler builds it when it starts.
 */
const { execFileSync } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');

const ROOT = path.join(__dirname, '..'); const HELPER = path.join(ROOT, 'build', 'computer-helper', 'akron-computer-helper');
const ARCHS = ['arm64', 'x86_64']; const OLDEST = 11; // macOS 11, as the build script says

/** What is wrong with a built helper; an empty list when it may go out. */
function faults(file, { run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), home = os.homedir(), root = ROOT } = {}) {
  const wrong = []; const ask = (what, fn) => { try { const w = fn(); if (w) wrong.push(w); } catch (e) { wrong.push(`${what}: ${String((e && (e.stderr || e.message)) || e).trim().split('\n')[0]}`); } };
  if (!fs.existsSync(file)) return ['it is not there'];
  ask('mode', () => ((fs.statSync(file).mode & 0o111) === 0o111 ? '' : 'it is not executable'));
  ask('lipo', () => { const has = run('lipo', ['-archs', file]).trim().split(/\s+/); const no = ARCHS.filter((a) => !has.includes(a)); return no.length ? `no ${no.join(' and ')} in it` : ''; });
  for (const a of ARCHS) ask('vtool', () => { const m = /minos (\d+)/.exec(run('vtool', ['-arch', a, '-show-build', file])); return m && +m[1] <= OLDEST ? '' : `${a} needs macOS ${m ? m[1] : '?'}, not ${OLDEST}`; });
  ask('codesign', () => { run('codesign', ['--verify', '--strict', '--all-architectures', file]); return ''; });
  ask('strings', () => { const bytes = fs.readFileSync(file); const seen = ['/Users/', home, root].filter((t) => t.length > 3 && bytes.includes(t)); return seen.length ? 'a path of this computer stands in it' : ''; });
  ask('start', () => { const v = run(file, ['--version']).trim(); return /^\d+\.\d+\.\d+$/.test(v) ? '' : `it says "${v}" for its version`; });
  return wrong;
}

function prepack({ platform = process.platform, build = () => execFileSync('bash', [path.join(__dirname, 'build-helper.sh'), '--release'], { stdio: ['ignore', 2, 2] }), check = faults, file = HELPER } = {}) {
  if (platform !== 'darwin') throw new Error('the npm package is made on a Mac: the macOS helper inside it cannot be built here.');
  fs.rmSync(file, { force: true }); // an older one must not slip in when the build fails
  try { build(); } catch (_) { throw new Error('the macOS helper did not build (see above). It needs the Xcode Command Line Tools: xcode-select --install'); }
  const wrong = check(file); if (wrong.length) throw new Error(`the macOS helper may not go out: ${wrong.join('; ')}.`);
}
const LINUX = { x64: 62, arm64: 183 }; /** The number each processor has in the head of a program. */
const linuxHelper = (arch) => path.join(ROOT, 'build', 'computer-helper-linux', arch, 'akron-linux-helper');
/** What is wrong with a built Linux helper: not there, for another processor, needing libraries of its own, or with a path of this computer in it. */
function linuxFaults(file, arch, { home = os.homedir(), root = ROOT } = {}) {
  if (!fs.existsSync(file)) return ['it is not there']; const b = fs.readFileSync(file); const wrong = [];
  if (process.platform !== 'win32' && (fs.statSync(file).mode & 0o111) !== 0o111) wrong.push('it is not executable');
  if (b.length < 64 || b.toString('latin1', 0, 4) !== '\x7fELF') return [...wrong, 'it is no Linux program'];
  if (b.readUInt16LE(18) !== LINUX[arch]) wrong.push(`it is not for ${arch}`);
  const at = Number(b.readBigUInt64LE(32)); const size = b.readUInt16LE(54); for (let i = 0; i < b.readUInt16LE(56); i++) if (b.readUInt32LE(at + i * size) === 3) { wrong.push('it needs libraries of the system it was built on'); break; }
  if (['/Users/', home, root].some((t) => t.length > 3 && b.includes(t))) wrong.push('a path of this computer stands in it');
  return wrong;
}
function prepackLinux({ build = () => execFileSync('bash', [path.join(__dirname, 'build-helper-linux.sh')], { stdio: ['ignore', 2, 2] }), check = linuxFaults, fileOf = linuxHelper } = {}) {
  for (const a of Object.keys(LINUX)) fs.rmSync(fileOf(a), { force: true });
  try { build(); } catch (_) { throw new Error('the Linux helper did not build (see above). It needs Go: https://go.dev/dl/'); }
  for (const a of Object.keys(LINUX)) { const wrong = check(fileOf(a), a); if (wrong.length) throw new Error(`the Linux helper for ${a} may not go out: ${wrong.join('; ')}.`); }
}
module.exports = { prepack, faults, HELPER, ARCHS, prepackLinux, linuxFaults, linuxHelper };

if (require.main === module) {
  try { prepack(); prepackLinux(); console.error(`[prepack] the helpers are in: macOS ${OLDEST} or newer (${ARCHS.join(' and ')}), Linux (${Object.keys(LINUX).join(' and ')})`); }
  catch (e) { console.error(`[prepack] NO PACKAGE: ${e.message}`); process.exit(1); }
}
