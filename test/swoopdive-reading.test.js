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

test('an open menu that is a window of its own (Windows) is told with its entries; another window of the app is not', () => {
  const nodes = (popup) => [N(0, -1, 'AXWindow', 'Note', 0, 30, 900, 700), N(1, -1, 'AXWindow', '', 300, 300, 200, 600, popup ? { popup } : {}), N(2, 0, 'AXButton', 'File', 10, 60, 40, 20), N(3, 1, 'AXMenuItem', 'Copy', 300, 310, 200, 24), N(4, 1, 'AXMenuItem', 'Paste', 300, 334, 200, 24, { enabled: false }), N(5, 1, 'AXMenuItem', 'Rename', 300, 1000, 200, 24)];
  const v = words(nodes(true)); assert.match(v, /"File" button 30,70\n"Copy" menu item 400,322\n"Paste" menu item 400,346 \(disabled\)/); assert.doesNotMatch(words(nodes(false)), /Copy|Rename/);
  assert.deepStrictEqual(screenWords({ snapshot: buildSnapshot(raw(nodes(true))), frame: FRAME }).far.map((x) => x.line), ['Rename'], 'and what the list still has further down');
});

test('a Store app of Windows, whole in a window inside its window, is read and its calculator has its keys; a dialog that also stands under its owner stays apart', () => {
  const { padOf } = require('../src/keypad'); const keys = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Plus', 'Equals'].map((t, k) => N(10 + k, 2, 'AXButton', t, 110 + (k % 4) * 70, 200 + Math.floor(k / 4) * 50, 60, 40));
  const store = [N(0, -1, 'AXWindow', 'Calculator', 100, 100, 320, 500), N(1, 0, 'AXWindow', 'Calculator', 100, 100, 320, 32), N(2, 0, 'AXWindow', 'Calculator', 93, 100, 334, 507), N(3, 1, 'AXButton', 'Close Calculator', 380, 100, 40, 32), ...keys];
  assert.match(words(store), /"Seven" button 350,270/); const s = buildSnapshot(raw(store)); assert.ok(s.elements.every((e) => e.windowIndex === 1)); assert.strictEqual(padOf(s, 1).size, 12);
  const dialog = (i, p, x, w) => [N(i, p, 'AXWindow', 'Save as', x, 200, w, 300), N(i + 1, i, 'AXButton', 'Save', 700, 460, 80, 24)];
  const v = buildSnapshot(raw([N(0, -1, 'AXWindow', 'Note', 0, 30, 1200, 700), ...dialog(20, -1, 300, 500), N(5, 0, 'AXButton', 'Bold', 10, 60, 40, 20), ...dialog(30, 0, 293, 514)], { focusedWindow: 'Save as' }));
  assert.deepStrictEqual(v.elements.map((e) => [e.label, v.windows[e.windowIndex - 1].title]), [['Save', 'Save as'], ['Bold', 'Note']]); assert.doesNotMatch(screenWords({ snapshot: v, frame: FRAME }).text, /Bold/, 'only the dialog is in front');
  const owner = buildSnapshot(raw([N(0, -1, 'AXWindow', 'Note', 0, 30, 1200, 700), ...dialog(20, -1, 300, 500), N(5, 0, 'AXButton', 'Bold', 10, 60, 40, 20), ...dialog(30, 0, 293, 514)])); assert.doesNotMatch(screenWords({ snapshot: owner, frame: FRAME }).text, /"Save"/);
});
