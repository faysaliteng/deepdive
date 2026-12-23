'use strict';
/**
 * The app was called Deepdive up to version 0.7 (the old name). On the first start under the new one its settings, keys, jobs and voice models are
 * taken along; the old folder stays as it is. What macOS sealed can be opened only under the name it was sealed with, so that is written down beside it.
 */
const fs = require('fs'); const path = require('path');
const OLD_NAME = 'Deepdive'; const NOTE = 'sealed-as.txt';

/** @returns {string} the name under which the Keychain holds the key of this folder: '' for the app's own */
function takeAlong(dir, { old = path.join(path.dirname(dir), OLD_NAME), platform = process.platform } = {}) {
  const has = (d, f) => fs.existsSync(path.join(d, f));
  try {
    if (!['settings.json', 'keys.bin', 'jobs.bin'].some((f) => has(dir, f)) && ['settings.json', 'keys.bin', 'jobs.bin'].some((f) => has(old, f))) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const sealed = has(old, 'keys.bin') || has(old, 'jobs.bin');
      if (sealed && platform === 'darwin') fs.writeFileSync(path.join(dir, NOTE), OLD_NAME, { mode: 0o600 });
      for (const f of ['voice', ...(platform === 'win32' ? ['Local State'] : []), 'keys.bin', 'jobs.bin', 'settings.json']) if (has(old, f)) fs.cpSync(path.join(old, f), path.join(dir, f), { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
    }
    return has(dir, NOTE) ? fs.readFileSync(path.join(dir, NOTE), 'utf8').trim() : '';
  } catch (_) { return ''; }
}
module.exports = { takeAlong, OLD_NAME };
