'use strict';
/**
 * The package for the Microsoft Store: `npm run dist:store --prefix app`, on Windows. The same app as the other downloads, as an AppX for x64 and
 * ARM. It is not signed here: the Store signs it once it has passed. The three names come from Partner Center (Product identity) and must be the
 * ones reserved there; without them a test package with a made-up identity is built, which the Store refuses.
 * What is different inside such a copy hangs on Electron's `process.windowsStore` (app/main.js).
 */
const { build } = require('./package.json');
const NAMES = ['SWOOPDIVE_STORE_IDENTITY', 'SWOOPDIVE_STORE_PUBLISHER', 'SWOOPDIVE_STORE_PUBLISHER_NAME'];
const TEST = { identityName: 'AkronLogic.SwoopDiveTest', publisher: 'CN=SwoopDive Test', publisherDisplayName: 'AkronLogic (test build)' };

function storeConfig(env = process.env) {
  const [identityName, publisher, publisherDisplayName] = NAMES.map((n) => String(env[n] || '').trim()); const given = [identityName, publisher, publisherDisplayName].filter(Boolean).length;
  if (given && given < 3) throw new Error(`Partner Center's identity is not complete. Set all three: ${NAMES.join(', ')}.`);
  if (given && !/^CN=/.test(publisher)) throw new Error(`${NAMES[1]} is the whole value from Partner Center, which begins with CN=.`);
  const { nsis, mac, ...rest } = build;
  return {
    ...rest, forceCodeSigning: false, directories: { ...build.directories, output: '../dist-store' },
    win: { target: [{ target: 'appx', arch: ['x64', 'arm64'] }], icon: build.win.icon },
    appx: {
      ...(given ? { identityName, publisher, publisherDisplayName } : TEST), applicationId: 'SwoopDive', displayName: 'SwoopDive', backgroundColor: 'transparent', languages: ['en-US'], showNameOnTiles: false,
      minVersion: '10.0.19041.0', maxVersionTested: '10.0.26100.0', capabilities: ['runFullTrust', 'microphone'], setBuildNumber: false, artifactName: 'SwoopDive-${version}-store-${arch}.${ext}', // eslint-disable-line no-template-curly-in-string
    },
  };
}
module.exports = storeConfig();
Object.defineProperty(module.exports, 'storeConfig', { value: storeConfig }); // for the test; the packager does not see it
