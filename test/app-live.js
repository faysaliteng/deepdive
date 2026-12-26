'use strict';
require('./helpers/by-hand');
/**
 * The app on a real Windows or Linux desktop: its own window starts a simple command, the real engine does it in Calculator, and
 * the result is read back from Calculator. Run: SWOOPDIVE_APP_TEST=test/app-live.js SHOTS=<folder> electron app
 */
const fs = require('fs'); const path = require('path');
const out = process.env.SHOTS || '.'; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
exports.start = async ({ app, win, service, store }) => {
  const js = (c) => win.webContents.executeJavaScript(c, true); let code = 1; const lines = []; const say = (t) => { lines.push(t); console.log(t); };
  const shot = async (n) => { await sleep(300); fs.writeFileSync(path.join(out, `${n}.png`), (await win.webContents.capturePage()).toPNG()); };
  try {
    fs.mkdirSync(out, { recursive: true }); await sleep(1500);
    for (const p of ['job', 'ai', 'permissions', 'look', 'know', 'away', 'wallet', 'general']) { await js(`document.querySelector('#page-list [data-page=${p}]').click()`); await shot(p); }
    await js("document.querySelector('#page-list [data-page=permissions]').click(); $('check').click()"); for (let i = 0; i < 60 && !(await js("document.querySelectorAll('#check-list li').length")); i++) await sleep(500);
    say(`check: ${await js("[...document.querySelectorAll('#check-list li')].map((l) => l.innerText.replace(/\\n/g, ' ')).join(' | ')")}`); await shot('check');
    await js("fill({ task: 'open Calculator, wait 2 s, type 12*34, press return' }); $('run').click()"); await sleep(1000);
    for (let i = 0; i < 120 && service.busy(); i++) await sleep(500);
    const past = store.jobs().past[0]; say(`job: ${past && past.status}, ${past && past.message} ${past && past.ms} ms`); await sleep(800); await shot('after');
    const a = require('..').createAgent({}); let v = null; const t0 = Date.now(); do { v = await a.see({ app: 'Calculator' }); if (/408/.test(v.text)) break; await sleep(300); } while (Date.now() - t0 < 5000); await a.close(); // a slow computer needs a moment for the result
    const right = /408/.test(v.text); say(`Calculator shows 408: ${right}, after ${Date.now() - t0} ms`); if (!right) say(`it shows: ${v.text.split('\n').filter((l) => !/ button "/.test(l)).join(' | ').slice(0, 900)}`);
    const back = win.isVisible() && !win.isMinimized(); say(`the window is back: ${back}`);
    if (past && past.status === 'done' && right && back) code = 0;
  } catch (e) { say(String(e.stack || e)); }
  fs.writeFileSync(path.join(out, 'result.txt'), lines.join('\n')); app.exit(code);
};
