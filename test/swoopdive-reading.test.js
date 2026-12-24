'use strict';
require('./helpers/seal');
/** What the AI is told of the screen: pages with tabs of their own, menus, windows in windows, lists that go on, names in every script. */
const test = require('node:test');
const assert = require('node:assert');
const { buildSnapshot } = require('../src/ax-snapshot'); const { screenWords, readScreen } = require('../src/screen-words');
const FRAME = { originX: 0, originY: 0, scale: 1, width: 1280, height: 800 };
const N = (i, p, role, title, x, y, w, h, more = {}) => ({ i, p, d: 1, role, title, x, y, w, h, ...(/Button|Link|Item|CheckBox/.test(role) ? { actions: ['Press'] } : {}), ...more });
const T = (i, p, value, x, y, w = 80, h = 16, more = {}) => ({ i, p, d: 1, role: 'AXStaticText', value, x, y, w, h, ...more });
const raw = (nodes, more = {}) => ({ snap: 's', app: { name: 'App', pid: 7 }, focusedWindow: nodes[0].title, nodes, ...more });
const words = (nodes, o = {}) => screenWords({ snapshot: buildSnapshot(raw(nodes), { maxElements: 500 }), frame: FRAME, ...o }).text;

test('a page in a browser: its own tabs, its Close button and its address field are told as what they are', () => {
  const browser = [N(0, -1, 'AXWindow', 'Shop', 0, 30, 1200, 700), N(1, 0, 'AXRadioButton', 'Shop', 80, 34, 200, 30, { subrole: 'AXTabButton', value: '1' }), N(2, 0, 'AXRadioButton', 'My bank', 290, 34, 200, 30, { subrole: 'AXTabButton', value: '0' }), N(3, 1, 'AXButton', 'Close', 260, 40, 16, 16), N(4, 0, 'AXTextField', 'Address and search bar', 200, 70, 600, 26, { value: 'shop.example' })];
  const page = [N(5, 0, 'AXWebArea', 'Shop', 0, 110, 1200, 620, { actions: ['ShowMenu'] }), N(6, 5, 'AXRadioButton', 'Overview', 100, 200, 90, 30, { subrole: 'AXTabButton', value: '1' }), N(7, 5, 'AXRadioButton', 'Reviews', 200, 200, 90, 30, { subrole: 'AXTabButton', value: '0' }), N(8, 5, 'AXButton', 'Close', 900, 180, 24, 24), N(9, 5, 'AXTextField', 'Email address', 300, 400, 300, 30)];
  const v = words([...browser, ...page], { browser: true });
  for (const l of ['"Overview" tab button (on) 145,215', '"Reviews" tab button (off) 245,215', '"Close" button 912,192', '"Email address" field 450,415', '(2 tabs are open.)']) assert.ok(v.includes(l), `${l}\n${v}`);
  assert.doesNotMatch(v, /My bank/); assert.strictEqual(v.match(/"Close"/g).length, 1, 'the one of the browser tab is nobody\'s business'); assert.match(v, /address field = "shop\.example" 600,83/);
  // A page that fills the screen has no address bar.
  const alone = words([browser[0], ...page], { browser: true }); assert.match(alone, /"Email address" field 450,415/); assert.doesNotMatch(alone, /address field|tabs are open/);
});

test('a browser on Windows: a page that is there is not waited for', async () => {
  const { normalizeTree, winRole } = require('../src/native'); let slept = 0;
  const see = (title, more) => async () => ({ snapshot: buildSnapshot(normalizeTree(raw([N(0, -1, 'Window', title, 0, 0, 1200, 760), N(1, 0, 'Edit', 'Address and search bar', 200, 40, 600, 26, { value: 'shop.example' }), ...more], { app: { name: 'Microsoft Edge', bundleId: 'msedge.exe', pid: 9 } }), winRole), { maxElements: 500 }) });
  const read = async (title, more) => { slept = 0; const t = Date.now(); const v = await readScreen({ agent: { see: see(title, more), native: {} }, frame: FRAME, before: new Set(), isBrowser: () => true, sleep: async (ms) => { slept += ms; } }); return { v, slept, ms: Date.now() - t }; };
  const page = [N(2, 0, 'Document', 'Order 12', 0, 80, 1200, 680, { url: 'https://shop.example', actions: ['Press'] }), N(3, 2, 'Button', 'Pay', 100, 300, 80, 30)];
  const a = await read('Order 12', page); assert.match(a.v.text, /"Pay" button 140,315/); assert.ok(a.slept <= 60, `waited ${a.slept} ms for a page that was there`);
  const b = await read('Order 13', []); assert.ok(b.slept >= 60, 'a page that has not come yet is waited for');
});
