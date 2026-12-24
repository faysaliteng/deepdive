'use strict';
/** The comparison. Usage: node bench/run.js <folder for the logs>. REPEATS sets how often (default 12). See README.md. */
const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
const TOOLS = require('./tools'); const { createOracle, sleep } = require('./oracle'); const { serve } = require('./form-server');
const OUT = path.resolve(process.argv[2] || 'out'); fs.mkdirSync(path.join(OUT, 'pictures'), { recursive: true });
const REPEATS = Number(process.env.REPEATS || 12); const names = Object.keys(TOOLS); 
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
/** Twelve clicks, and what the display shows after each; the judge looks after every third. */
const CLICKS = [['7', '7'], ['5', '75'], ['3', '753'], ['C', '0'], ['8', '8'], ['6', '86'], ['C', '0'], ['1', '1'], ['9', '19'], ['C', '0'], ['4', '4'], ['2', '42']];
const LABELS = ['Submit', 'Ready']; // the label is a number in the address, so that no tool finds the word there
const KEY_IDS = { C: '81' }; for (let i = 0; i < 10; i++) KEY_IDS[i] = String(130 + i);
const SENTENCE = 'Déjà vu: 12 € for a café crème at 你好 Street 🙂, paid twice & noted (see p. 7). '; const TEXT = Array.from(SENTENCE.repeat(40)).slice(0, 1200).join('');
const file = fs.createWriteStream(path.join(OUT, 'log.jsonl')); let where = {};
const write = (o) => file.write(`${JSON.stringify({ ...where, ...o })}\n`);
const ms = (t0) => Number(process.hrtime.bigint() - t0) / 1e6;

(async () => {
  const o = createOracle(); const web = await serve();
  write({ kind: 'machine', ...JSON.parse(fs.readFileSync(path.join(OUT, 'machine.json'), 'utf8').replace(/^\ufeff/, '')), ...(await o.ask('ready')), text_characters: Array.from(TEXT).length, text_utf16: TEXT.length });
  const screen = (await o.ask('ready')).screen.split('x').map(Number); const calc = async () => String((await o.ask('calc')).display).trim();
  /** The same start each time: no app of the tasks is open, then the one of this task is started and has settled. */
  async function desk(app, url) {
    o.close('msedge'); for (const cls of ['Chrome_WidgetWin_1']) await o.until(async () => !(await o.ask('window', { cls })).hwnd, 2000);
    o.kill('msedge', 'win32calc', 'notepad'); for (const cls of ['CalcFrame', 'Notepad', 'Chrome_WidgetWin_1']) await o.until(async () => !(await o.ask('window', { cls })).hwnd, 5000); await sleep(400); if (!app) return;
    const [exe, cls, args] = { calc: ['calc.exe', 'CalcFrame', []], note: ['notepad.exe', 'Notepad', []], form: [EDGE, 'Chrome_WidgetWin_1', ['--no-first-run', '--hide-crash-restore-bubble', '--new-window', url]] }[app]; web.reset();
    spawn(exe, args, { detached: true, stdio: 'ignore' }).unref(); await o.until(async () => (await o.ask('window', { cls })).front, 10000); if (app === 'form') await o.until(() => web.state.loaded, 10000); await sleep(app === 'form' ? 1500 : 700);
  }
  await o.ask('minimize'); // the build machine's own console window
  let n = 0; let m = null; const errors = (calls) => calls.filter((c) => c.isError).map((c) => c.text.slice(0, 300));
  const log = (r) => { let pic = null; if (r.image) { pic = `${String(++n).padStart(5, '0')}.${/png/.test(r.mime) ? 'png' : 'jpg'}`; if (where.task === 'clicks') fs.writeFileSync(path.join(OUT, 'pictures', pic), r.image); } write({ kind: 'call', tool_name: r.tool, args: r.args.text && r.args.text.length > 200 ? { ...r.args, text: '…' } : r.args, ms: +r.ms.toFixed(1), at: r.wall, bytes: r.bytes, picture: pic, picture_bytes: r.image ? r.image.length : 0, error: r.isError, answer: r.text.slice(0, 1500) }); };

  const TASKS = {
    async clicks(T, mode) {
      await desk('calc'); const [W, H] = screen; const tree = (await o.ask('tree', { cls: 'CalcFrame' })).tree; const box = (id) => tree.find((e) => e.id === id);
      const rect = (await o.ask('window', { cls: 'CalcFrame' })).rect; const at = async (k) => { const b = box(KEY_IDS[k]); return { x: (b.x + b.w / 2) / W, y: (b.y + b.h / 2) / H }; }; const s = await T.modes[mode](m, at);
      write({ kind: 'layout', display: box('150'), window: rect }); let ok = true;
      for (let i = 0; i < CLICKS.length; i++) {
        const [k, shows] = CLICKS[i]; const t0 = process.hrtime.bigint(); const calls = await s.key(k); const total = ms(t0); const last = calls[calls.length - 1];
        const r = { kind: 'step', step: i + 1, key: k, should_show: shows, ms_act: +calls[0].ms.toFixed(1), ms_with_picture: +total.toFixed(1), calls: calls.length, picture: last.image ? `${String(n).padStart(5, '0')}.${/png/.test(last.mime) ? 'png' : 'jpg'}` : null, errors: errors(calls) };
        if (i % 3 === 2) { r.display_at_once = await calc(); r.display = await o.until(async () => ((await calc()) === shows ? shows : ''), 1000) || await calc(); r.right = r.display === shows; ok = ok && r.right; } write(r);
      }
      await s.end(); return { ok };
    },
    async sum(T, start) {
      await desk(start === 'open' ? 'calc' : ''); const t0 = process.hrtime.bigint(); const calls = await T.sum(m, start === 'open'); const answer = ms(t0);
      const seen = await o.until(async () => (await calc()) === '1000', 3000); const verified = ms(t0); await T.after(m); return { ok: !!seen, ms: +verified.toFixed(1), ms_answer: +answer.toFixed(1), calls: calls.length, display: await calc(), errors: errors(calls) };
    },
    async text(T, how) {
      await desk('note'); const t0 = process.hrtime.bigint(); const calls = await T.text(m, TEXT, how); const answer = ms(t0); let got = '';
      let old = null; let still = 0; // Notepad works off typed keys slowly: wait until the text is right or has not grown for 5 s
      const seen = (await o.until(async () => { got = (await o.ask('notepad')).text; if (got !== old) { old = got; still = Date.now(); } return got === TEXT || Date.now() - still > 5000; }, 40000)) && got === TEXT; const verified = ms(t0); await T.after(m);
      let i = 0; const a = Array.from(got || ''); const b = Array.from(TEXT); while (i < b.length && a[i] === b[i]) i += 1;
      return { ok: !!seen, ms: +verified.toFixed(1), ms_answer: +answer.toFixed(1), ms_typing_call: +calls[calls.length - 1].ms.toFixed(1), calls: calls.length, characters: a.length, ...(seen ? {} : { first_difference: i, got: a.slice(Math.max(0, i - 10), i + 30).join(''), sent: b.slice(Math.max(0, i - 10), i + 30).join('') }), errors: errors(calls) };
    },
    async form(T, button, how) {
      const f = { name: 'Zoë Łukasz', colour: 'Blue', size: 'Large', button, result: 'Result: Zoë Łukasz / Blue / newsletter yes / Large' };
      const url = `${web.url}?button=${LABELS.indexOf(button)}`; await desk('form', url); if (T.beforeForm && await T.beforeForm(m, how, url)) { await o.until(() => web.state.loaded > 1, 10000); await sleep(1500); } const [W, H] = screen; const spots = {}; for (const [k, p] of Object.entries(web.state.spots)) spots[k] = { x: p[0] / W, y: p[1] / H }; write({ kind: 'layout', spots: web.state.spots });
      const t0 = process.hrtime.bigint(); const wall = Date.now(); const calls = await T.form(m, f, how, spots); const answer = ms(t0);
      await o.until(() => web.state.result !== null, 3000); await T.after(m); return { ok: web.state.result === f.result, ms: +answer.toFixed(1), ms_result_on_page: web.state.result === null ? null : web.state.at - wall, ms_last_call: +calls[calls.length - 1].ms.toFixed(1), calls: calls.length, result: web.state.result, errors: errors(calls) };
    },
  };

  // Windows builds its search index in memory the first time the Start menu is used; Stormrider opens apps through it.
  where = { tool: 'stormrider', task: 'prepare' }; m = TOOLS.stormrider.connect(log); await m.hello(); await m.call('reflex_act', { action: 'launch', app: 'Calculator' }); await m.call('reflex_act', { action: 'hotkey', keys: 'esc' }); await m.call('reflex_act', { action: 'launch', app: 'Calculator' }); await m.close(); o.kill('pythonw'); await desk();

  for (let r = 0; r < REPEATS; r++) for (let i = 0; i < names.length; i++) {
    const name = names[(r + i) % names.length]; const T = TOOLS[name]; where = { repeat: r + 1, place: i + 1, tool: name, task: 'warm' };
    await desk('calc'); m = T.connect(log); const h = await m.hello(); const t0 = process.hrtime.bigint(); await T.warm(m); write({ kind: 'cold', ms_hello: +h.ms.toFixed(1), ms_first_look: +ms(t0).toFixed(1), server: h.server });
    for (const [task, variants] of Object.entries(T.plan)) for (const variant of variants) {
      const v = variant.split(' ');
      where = { repeat: r + 1, place: i + 1, tool: name, task, variant }; let end; try { end = await TASKS[task](T, ...v); } catch (e) { end = { ok: false, crash: String((e && e.stack) || e).slice(0, 600) }; try { await T.after(m); } catch (_) {} }
      write({ kind: 'end', ...end }); console.log(`${r + 1}.${i + 1} ${name} ${task} ${variant}: ${JSON.stringify(end).slice(0, 700)}`);
    }
    const err = m.stderr(); if (err.trim()) write({ kind: 'stderr', text: err.slice(-1500) }); await m.close(); if (T.leftovers) o.kill(...T.leftovers); await desk();
  }
  await new Promise((done) => file.end(done)); process.exit(0);
})().catch((e) => { console.error(e); file.end(() => process.exit(1)); });
