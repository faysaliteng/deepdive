'use strict';
/** The floating bar and box of the app: one thing, always on top, that gives and takes the keyboard at the right moment. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const path = require('path');

const app = (f) => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8'); const part = (from, to) => { const m = app('main.js'); return m.slice(m.indexOf(from), m.indexOf(to, m.indexOf(from))); };

test('box: one floating thing with a place to write, a microphone, the next move, a stop, settings and a cross, and it gets the keyboard only when that is wanted', () => {
  const page = app('ui/box.html'); for (const id of ['now', 'next', 'done', 't', 'talk', 'stop', 'set', 'hide']) assert.match(page, new RegExp(`id="${id}"`)); assert.ok(!fs.existsSync(path.join(__dirname, '..', 'app', 'ui', 'bar.html')), 'the bar and the box are one window');
  const js = app('ui/box.js'); assert.match(js, /api\.call\('write', \{ on: true \}\)/); assert.match(js, /api\.call\('listen', \{ from: 'bar' \}\)/); assert.match(js, /api\.call\('tell', \{ text \}\)/);
  const f = part('async function write(on', 'function toBox(e)'); assert.ok(f.indexOf('service.writing(true)') < f.indexOf('box.focus()'), 'the hands rest before the keyboard goes there'); assert.ok(f.indexOf('box.showInactive()') < f.indexOf('service.writing(false)'), 'and work again only when the app has it back'); assert.ok(f.indexOf('await handBack()') < f.indexOf('service.writing(false)') && f.indexOf('await handBack()') > 0, 'the app the user was in is in front again before anything else is done');
  assert.match(app('main.js'), /box = new BrowserWindow\(\{[^;]*focusable: false, acceptFirstMouse: true/); const css = app('ui/style.css'); assert.match(css, /#box\.work form \{ grid-template: "logo state time stop hide" auto "field field field field talk"/, 'the field stands above the list, where it does not move'); assert.match(css, /#box\.work #set \{ display: none/); assert.match(css, /#box\.work \{ min-height: 380px/, 'as tall from the first step as with a full list, so nothing jumps'); assert.match(css, /body\.box \{[^}]*position: fixed/, 'the page cannot scroll: a field that gets the keyboard would push its top out of the window'); assert.match(css, /#box\.bar :is\([^)]*#done[^)]*\) \{ display: none/);
});

test('box: it goes to the right when a job begins and back when it is over; it stays on the screen when the app steps aside, and does not bring the window back', () => {
  const t = part('function toBox(e)', '/** What floats over'); assert.match(t, /'started' && !e\.quick\) \|\| e\.kind === 'switched'\) become\('box'\)/); assert.match(t, /'ended'\).*become\('bar'\)/);
  const f = part('async function away()', 'function back()'); assert.ok(f.indexOf('win.hide()') > 0 && f.indexOf('win.hide()') < f.indexOf('await handBack()'), 'the window by itself first: showing the bar again would bring it back'); assert.match(part('async function handBack()', 'async function away()'), /app\.isActive\(\)[^\n]*app\.hide\(\);[^\n]*app\.isHidden\(\)[^\n]*box\.showInactive\(\)/, 'macOS hides the app a moment later: that is waited for');
  assert.match(part('function become(kind)', 'async function write(on'), /^[^/]*if \(kind === 'box' && was !== kind\) putAt\.box = null; toBoxWindow\(\{ kind: 'shape', shape: kind \}\);/m, 'where it was dragged to counts for that job, and the page is told its new shape');
});
