'use strict';
/** A Mac app is a folder: where ours lies, and what its Info.plist says. Nothing here changes anything. */
const os = require('os'); const path = require('path'); const { execFile } = require('child_process');

/** The name macOS knows SwoopDive by: "appId" in app/package.json, which is not part of the built app. A test compares the two. */
const OWN = 'com.akronlogic.swoopdive';

/** Starts a program of the system with a list of arguments, never through a shell. It does not throw: { ok, code, out, err }. */
const run = (file, args, ms = 60000) => new Promise((done) => {
  const p = execFile(file, args, { timeout: ms, maxBuffer: 4e6, env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: os.homedir(), LANG: 'en_US.UTF-8' } }, (e, out, err) => done({ ok: !e, code: e ? e.code : 0, out: String(out || ''), err: String(err || '') }));
  if (p.stdin) { p.stdin.on('error', () => {}); p.stdin.end(); }
});

/** The app a program belongs to: /Applications/SwoopDive.app for the SwoopDive inside it; '' for anything that is not started out of an app. */
function appOf(exec = process.execPath) { const m = /^(\/.+\.app)\/Contents\/MacOS\/[^/]+$/.exec(String(exec)); return m ? m[1] : ''; }

/** { id, version, needs }: its name for macOS, its version, and the oldest macOS it runs on. What is not there is ''. */
async function about(app, { run: go = run } = {}) {
  const file = path.join(app, 'Contents', 'Info.plist'); const value = async (key) => { const r = await go('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', file], 10000); return r.ok ? r.out.trim() : ''; };
  return { id: await value('CFBundleIdentifier'), version: await value('CFBundleShortVersionString'), needs: await value('LSMinimumSystemVersion') };
}

module.exports = { OWN, run, appOf, about };
