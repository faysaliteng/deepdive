'use strict';
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { build } = require('../scripts/site'); const { version } = require('../package.json');

test('the website is built with the version of the package, and every file it names is there', () => {
  const dir = build(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), 'out')); const page = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  for (const f of fs.readdirSync(dir).filter((n) => /\.(html|css|js)$/.test(n))) assert.ok(!fs.readFileSync(path.join(dir, f), 'utf8').includes('{{'), f);
  // Also the pages for privacy and help, whose addresses stand in the app and at the Microsoft Store.
  for (const f of ['privacy.html', 'support.html']) {
    const p = fs.readFileSync(path.join(dir, f), 'utf8'); assert.ok(page.includes(`href="${f}"`), f); assert.ok(!/<script/.test(p), f);
    for (const [, u] of p.matchAll(/(?:src|href)="([^"#]+)"/g)) if (!/^(?:https:\/\/|mailto:)/.test(u)) assert.ok(fs.existsSync(path.join(dir, u)), u);
  }
  assert.ok(fs.readFileSync(path.join(dir, 'support.html'), 'utf8').includes('id="report"'));
  for (const f of ['mac-arm64.dmg', 'mac-x64.dmg', 'win-x64.exe']) assert.ok(page.includes(`/releases/download/v${version}/SwoopDive-${version}-${f}"`), f);
  for (const [, u] of page.matchAll(/(?:src|href|poster)="([^"#]+)"/g)) if (!/^https:\/\//.test(u)) assert.ok(fs.existsSync(path.join(dir, u)), u);
  for (const [, u] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(page.includes(`id="${u}"`), u);
  // Nothing on the page is loaded from another place, and no file is too large for the host.
  for (const [, u] of page.matchAll(/<(?:script|img|video|link rel="(?:icon|stylesheet|apple-touch-icon)")[^>]*?(?:src|href)="([^"]+)"/g)) assert.ok(!/^https?:/.test(u), u);
  for (const f of fs.readdirSync(dir)) assert.ok(fs.statSync(path.join(dir, f)).size < 25 * 1024 * 1024, f);
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});
