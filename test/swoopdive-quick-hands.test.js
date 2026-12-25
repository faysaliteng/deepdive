'use strict';
require('./helpers/seal');
/** Hands without a stop: nothing is asked twice. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'); const path = require('path');
const { INTERACTIVE_ROLES } = require('../src/ax-snapshot');

test('quick hands: the helper leaves out only questions whose answer changes nothing', () => {
  const file = path.join(__dirname, '../native/computer-helper-mac/AkronComputerHelper.swift'); const swift = fs.readFileSync(file, 'utf8'); const list = /let CONTROL_ROLES: Set<String> = \[([^\]]+)\]/.exec(swift)[1].match(/AX\w+/g);
  assert.deepStrictEqual([...list].sort(), [...INTERACTIVE_ROLES].sort(), 'the same kinds that are controls by themselves here');
  assert.ok(!/CopyMultipleAttributeValues\(app\b/.test(swift), 'Safari does not say what has the keyboard when it is asked together with other things: a password field would not be known');
});
