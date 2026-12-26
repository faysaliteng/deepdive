'use strict';
/** What scripts/mac-sign.js has to know about SwoopDive. */
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const APP = path.join(__dirname, '..', 'app');

module.exports = {
  /** Which program may do what: the first line that fits its path in the app. A program that no line names gets nothing: it needs nothing. */
  entitlements: [[/^$/, 'app/icons/apple/app.plist'], [/^Contents\/Frameworks\/SwoopDive Helper[^/]*\.app$/, 'app/icons/apple/helper.plist']],
  /** The .dmg and .zip as every release has them: electron-builder makes them out of the finished app and changes nothing in it. */
  pack(app, out) {
    const value = (k) => execFileSync('plutil', ['-extract', k, 'raw', '-o', '-', path.join(app, 'Contents', 'Info.plist')], { encoding: 'utf8' }).trim(); const { version } = require('../app/package.json');
    if (value('CFBundleShortVersionString') !== version) throw Object.assign(new Error(`The app is version ${value('CFBundleShortVersionString')}, and this source is ${version}: take the source of that version.`), { said: true });
    const arch = { arm64: 'arm64', x86_64: 'x64' }[execFileSync('lipo', ['-archs', path.join(app, 'Contents', 'MacOS', 'SwoopDive')], { encoding: 'utf8' }).trim()]; if (!arch) throw new Error('an app for one processor is expected');
    execFileSync(process.execPath, [path.join(APP, 'node_modules', 'electron-builder', 'cli.js'), '--prepackaged', app, '--mac', 'dmg', 'zip', `--${arch}`, '--publish', 'never', `-c.directories.output=${out}`], { cwd: APP, stdio: ['ignore', 2, 2], env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
    return ['dmg', 'zip'].map((e) => path.join(out, `SwoopDive-${version}-mac-${arch}.${e}`)).filter((f) => fs.existsSync(f) || (() => { throw new Error(`${f} was not made`); })());
  },
};
