#!/usr/bin/env node
'use strict';
/**
 * The website, swoopdive.com: `site/` with the version of package.json put in, and the pictures it takes from `assets/`, written to `site/dist/`.
 * Every release changes the version, so the page is built again with it: `npm run site`. No library is needed.
 */
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..'); const from = path.join(root, 'site'); const { version } = require('../package.json');
function build(to = path.join(from, 'dist')) {
  fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from).filter((n) => /\.(html|css|js|mp4|jpg|txt)$/.test(n) || n === '_headers')) {
    if (/\.(html|css|js|txt)$/.test(f)) fs.writeFileSync(path.join(to, f), fs.readFileSync(path.join(from, f), 'utf8').replaceAll('{{version}}', version)); else fs.copyFileSync(path.join(from, f), path.join(to, f));
  }
  for (const f of ['logo.svg', 'logo.png', 'banner.png']) fs.copyFileSync(path.join(root, 'assets', f), path.join(to, f));
  return to;
}
module.exports = { build };
if (require.main === module) console.log(`${path.relative(process.cwd(), build()) || '.'}: SwoopDive ${version}`);
