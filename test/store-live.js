'use strict';
/**
 * SwoopDive as the Microsoft Store delivers it, installed and open. Its window is used from outside, by the SwoopDive of this folder: it must ask before
 * an AI sees the screen, have no CAPTCHA tick and no page for Claude Desktop, link to privacy, help and the report, and do a simple job in Calculator.
 * Run on Windows: SHOTS=<folder> node test/store-live.js
 */
const fs = require('fs'); const path = require('path'); const { createAgent, createNativeFor } = require('..'); const { createSwoopDiveTools } = require('../src/mcp'); const { buildSnapshot } = require('../src/ax-snapshot');
const out = process.env.SHOTS || '.'; fs.mkdirSync(out, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const YES = 'Yes, my AI may see my screen while a job runs';
(async () => {
  const tools = createSwoopDiveTools({ createAgent }); let n = 0; let bad = 0; const native = createNativeFor(process.platform);
  const say = (r) => r.content.filter((c) => c.type === 'text').map((c) => c.text).join(' ');
  const keep = (name, r) => { const i = r.content.find((c) => c.type === 'image'); if (i) fs.writeFileSync(path.join(out, `store-${++n}-${name}.jpg`), Buffer.from(i.data, 'base64')); };
  const words = async (app) => { const s = buildSnapshot(await native.tree({ app }), {}); return s.elements.map((e) => `${e.kind}:${e.label} ${e.value || ''}`).join(' | '); };
  const until = async (app, re, ms = 20000) => { let t = ''; for (const end = Date.now() + ms; Date.now() < end; await sleep(300)) { try { t = await words(app); } catch (e) { t = String(e.message); } if (re.test(t)) return t; } return t; };
  const check = async (name, fn) => { try { const t = await fn(); console.log(`ok   ${name}${t ? `: ${t}` : ''}`); } catch (e) { bad++; console.log(`FAIL ${name}: ${String((e && e.message) || e).slice(0, 1500)}`); } };
  const must = (ok, why) => { if (!ok) throw new Error(why); };
  const job = async (task, steps, name) => { const r = await tools.call('swoopdive_start', { task, app: 'SwoopDive', steps }); keep(name, r); await tools.call('swoopdive_stop', {}); must(!r.isError, say(r)); return say(r).slice(0, 160); };

  await check('it asks before an AI sees the screen', async () => { const t = await until('SwoopDive', /may see my screen/); must(/may see my screen/.test(t), t); must(/Your AI sees your screen/.test(t), t); must(!/button:Claude /.test(t), `a page for Claude: ${t}`); });
  await check('without the yes a job for an AI does not begin', async () => { const r = await job('ask for a job in SwoopDive', [{ action: 'click', name: 'The job' }, { action: 'type', text: 'tidy my desktop' }, { action: 'click', name: 'Start' }, { action: 'wait', ms: 1500 }], 'no-yes'); const t = await words('SwoopDive'); must(/First say yes/.test(t), t); return r; });
  await check('the yes is given with one click', async () => { await job('say yes in SwoopDive', [{ action: 'click', name: YES }, { action: 'wait', ms: 1200 }], 'yes'); const t = await words('SwoopDive'); must(!/may see my screen while/.test(t), t); must(/Before the first job/.test(t), t); });
  await check('the settings: no CAPTCHA tick, no start at sign-in, the yes can be taken back, privacy and help are there', async () => {
    await job('open the settings of SwoopDive', [{ action: 'click', name: 'Settings' }, { action: 'wait', ms: 1200 }], 'settings'); let t = await words('SwoopDive');
    // On a small screen the end of the page is below the edge of the window, and what cannot be seen is not told: scrolled there, as a person would.
    for (let i = 0; i < 6 && !/Passwords SwoopDive made/.test(t); i++) { await job('scroll the settings of SwoopDive', [{ action: 'scroll', dy: 20 }, { action: 'wait', ms: 500 }], `settings-${i + 2}`); t += ` | ${await words('SwoopDive')}`; }
    must(!/CAPTCHA/i.test(t), 'a CAPTCHA tick'); must(!/Open when I sign in/.test(t), 'opens at sign-in'); for (const w of ['Take it back', 'Privacy', 'Help']) must(t.includes(w), `no ${w}: ${t}`);
  });
  await check('history: a bad answer can be reported', async () => { await job('open the history of SwoopDive', [{ action: 'click', name: 'History' }, { action: 'wait', ms: 1200 }], 'history'); must(/Report it/.test(await words('SwoopDive')), await words('SwoopDive')); });
  // Who has the keyboard while it works, and what Calculator shows: a job that types into nothing looks like one that is done.
  const trace = async (ms) => {
    const t0 = Date.now(); const seen = []; let was = '';
    while (Date.now() - t0 < ms) {
      let f = null; let d = ''; try { f = await native.front(); } catch (e) { f = { front: { name: `(${e.message})` } }; } const a = (f && (f.front || f)) || {};
      try { d = (/Display is [^|]*/.exec(await words('Calculator')) || ['no display yet'])[0].trim(); } catch (_) { d = 'not open'; }
      const now = `${a.name || '?'}${a.title ? ` "${String(a.title).slice(0, 40)}"` : ''}, ${d}`; if (now !== was) { was = now; seen.push(`${((Date.now() - t0) / 1000).toFixed(1)} s ${now}`); }
      if (/is 408\b/.test(d)) return { ok: true, seen }; await sleep(80);
    }
    return { ok: false, seen };
  };
  const rounds = Math.max(1, Number(process.env.ROUNDS) || 1);
  for (let k = 1; k <= rounds; k++) {
    await check(`the installed app does a job in Calculator${rounds > 1 ? `, ${k} of ${rounds}` : ''}`, async () => {
      if (k > 1) { require('child_process').spawnSync('taskkill', ['/f', '/im', 'CalculatorApp.exe'], { stdio: 'ignore' }); await sleep(1500); }
      await job('give SwoopDive a job', [{ action: 'click', name: 'Job' }, { action: 'click', name: 'The job' }, { action: 'key', combo: 'cmd+a' }, { action: 'type', text: 'open Calculator, wait 2 s, type 12*34, press return' }, { action: 'click', name: 'Start' }], 'job');
      const r = await trace(20000); console.log(r.seen.map((x) => `       ${x}`).join('\n')); must(r.ok, 'Calculator does not show 408');
    });
  }
  await sleep(2500); const last = await tools.call('swoopdive_start', { task: 'look at the screen', app: 'SwoopDive' }); keep('end', last); await tools.call('swoopdive_stop', {});
  console.log(bad ? `${bad} failed` : 'All good.'); await tools.close(); native.stop && native.stop(); setTimeout(() => process.exit(bad ? 1 : 0), 300);
})();
