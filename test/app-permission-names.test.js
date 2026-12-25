'use strict';
/** The name of the permission for mouse and keyboard, as this macOS shows it in its System Settings. */
const test = require('node:test'); const assert = require('node:assert'); const { controlName } = require('../app/lib/permission-names');

test('permissions: the page has the name that this macOS gives it', () => {
  for (const v of ['14.6.1', '15.0', '26.3']) assert.strictEqual(controlName(v), 'Accessibility', v);
  for (const v of ['27.0', '27.2.1', '28.0']) assert.match(controlName(v), /^Device Control and Data Access \(once called Accessibility\)$/, v);
  assert.strictEqual(controlName(undefined), 'Accessibility');
});
