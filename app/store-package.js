'use strict';
/**
 * The package for the Microsoft Store: `npm run dist:store --prefix app`, on Windows. The same app as the other downloads, as an AppX for x64 and
 * ARM. It is not signed here: the Store signs it once it has passed. The three names come from Partner Center (Product identity) and must be the
 * ones reserved there; without them a test package with a made-up identity is built, which the Store refuses.
 * What is different inside such a copy hangs on Electron's `process.windowsStore` (app/main.js).
 */
const fs = require('fs');
const path = require('path');
const { build } = require('./package.json');
const NAMES = ['SWOOPDIVE_STORE_IDENTITY', 'SWOOPDIVE_STORE_PUBLISHER', 'SWOOPDIVE_STORE_PUBLISHER_NAME'];
const TEST = { identityName: 'AkronLogic.SwoopDiveTest', publisher: 'CN=SwoopDive Test', publisherDisplayName: 'AkronLogic (test build)' };

/** In the Store's copy "I am not a robot" is always the user's part: the window has no tick for it, and the tools inside the package take no switch for it. */
const SWITCH = "const CAPTCHA = process.argv.includes('--allow-captcha');"; const HELP = /^ \* --allow-captcha .*\r?\n/m;
function usersPart(resources) {
  const file = path.join(resources, 'app', 'core', 'bin', 'swoopdive.js'); const was = fs.readFileSync(file, 'utf8');
  if (was.split(SWITCH).length !== 2 || !HELP.test(was)) throw new Error('bin/swoopdive.js has changed: the switch the Store copy must not have was not found.');
  fs.writeFileSync(file, was.replace(SWITCH, 'const CAPTCHA = false;').replace(HELP, ''));
}

/** The Store takes no package whose number begins with 0, and each new one must be higher than the last: so the first number is one more than the app's, 0.10.1 is 1.10.1.0 and 1.0.0 is 2.0.0.0. The app itself shows its own number. */
function numberFor(manifest) {
  const was = fs.readFileSync(manifest, 'utf8'); const id = /(<Identity\b[^>]*?\sVersion=")(\d+)(\.\d+\.\d+\.0")/; if (!id.test(was)) throw new Error('The manifest has no version of the kind the Store takes.');
  fs.writeFileSync(manifest, was.replace(id, (_, a, first, rest) => `${a}${Number(first) + 1}${rest}`));
}

function storeConfig(env = process.env) {
  const [identityName, publisher, publisherDisplayName] = NAMES.map((n) => String(env[n] || '').trim()); const given = [identityName, publisher, publisherDisplayName].filter(Boolean).length;
  if (given && given < 3) throw new Error(`Partner Center's identity is not complete. Set all three: ${NAMES.join(', ')}.`);
  if (given && !/^CN=/.test(publisher)) throw new Error(`${NAMES[1]} is the whole value from Partner Center, which begins with CN=.`);
  const { nsis, mac, ...rest } = build;
  return {
    ...rest, afterPack: async (c) => { await require('./voice-pack').default(c); usersPart(path.join(c.appOutDir, 'resources')); }, appxManifestCreated: numberFor, forceCodeSigning: false, directories: { ...build.directories, output: '../dist-store' },
    win: { target: [{ target: 'appx', arch: ['x64', 'arm64'] }], icon: build.win.icon },
    appx: {
      ...(given ? { identityName, publisher, publisherDisplayName } : TEST), applicationId: 'SwoopDive', displayName: 'SwoopDive', backgroundColor: 'transparent', languages: ['en-US'], showNameOnTiles: false,
      minVersion: '10.0.19041.0', maxVersionTested: '10.0.26100.0', capabilities: ['runFullTrust', 'microphone'], setBuildNumber: false, artifactName: 'SwoopDive-${version}-store-${arch}.${ext}', // eslint-disable-line no-template-curly-in-string
    },
  };
}
module.exports = { storeConfig, usersPart, numberFor };
