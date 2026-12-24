'use strict';
/**
 * Runs before `npm pack` and `npm publish`: builds the macOS helper that goes into the npm package, so that nobody who installs it
 * needs Xcode, and looks it over. Whatever is wrong with it ends the packing: there is no package without a good helper. The Windows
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
module.exports = { prepack, faults, HELPER, ARCHS };

if (require.main === module) {
  try { prepack(); console.error(`[prepack] the macOS helper is in: ${ARCHS.join(' and ')}, macOS ${OLDEST} or newer`); }
  catch (e) { console.error(`[prepack] NO PACKAGE: ${e.message}`); process.exit(1); }
}
