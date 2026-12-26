'use strict';
/**
 * Half an hour (MINUTES) of a silent room, faster than it would last, given to what waits for its name: does the memory grow? With recordings, one of them is said every half minute.
 *   node test/long.js <js|rust> […recordings]       NAME: a name of its own, so that the part for names runs too; TWO=1: two at once
 */
const { execFileSync } = require('child_process'); const { open } = require('./worker'); const { wav, room, models, load } = require('./sounds'); const [kind, ...files] = process.argv.slice(2); const MINUTES = Number(process.env.MINUTES || 30);
const usage = (pid) => { const [rss, cpu] = execFileSync('ps', ['-o', 'rss=,time=', '-p', String(pid)], { encoding: 'utf8' }).trim().split(/\s+/); const [s, m = 0] = cpu.split(':').reverse().map(Number); return { mb: Math.round(rss / 102.4) / 10, cpu: s + 60 * m }; };
async function one(tag) {
  const w = open(kind, 'voice'); let last = null; const kinds = {}; w.on((m) => { last = m; kinds[m.kind] = (kinds[m.kind] || 0) + 1; if (m.kind === 'error' || m.kind === 'broken') console.log(tag, m.text); }); w.post(load('quick')); await w.until((m) => m.kind === 'ready', 90000); const name = process.env.NAME || 'SwoopDive';
  w.post({ op: 'wake', args: [true] }); w.post({ op: 'name', args: [name, []] }); if (name !== 'SwoopDive') w.post({ op: 'spot', dir: models.home('spot'), name, tmp: require('os').tmpdir() }); const said = files.map(wav); const minute = room(60 * 16000); const first = usage(w.pid); const rows = [first.mb]; const t0 = performance.now();
  for (let m = 0; m < MINUTES; m++) {
    const x = minute.slice(); if (said.length) for (const at of [2, 32]) { const s = said[(m * 2 + (at > 9 ? 1 : 0)) % said.length]; for (let i = 0; i < s.length && at * 16000 + i < x.length; i++) x[at * 16000 + i] += s[i]; }
    for (let i = 0; i + 512 <= x.length; i += 512) { w.post(x.slice(i, i + 512)); if (i % (512 * 64) === 0) { const sent = m * 1e6 + i; const over = w.until((k) => k.kind === 'alive' && k.sent === sent, 60000); w.post({ op: 'alive', sent }); await over; } } rows.push(usage(w.pid).mb);
  }
  const u = usage(w.pid); console.log(`${tag}: ${MINUTES} minutes in ${Math.round((performance.now() - t0) / 1000)} s, ${(u.cpu - first.cpu).toFixed(1)} s of a core, that is ${(((u.cpu - first.cpu) / (MINUTES * 60)) * 100).toFixed(2)} % while listening; MB after each minute: ${rows.join(' ')}; ${JSON.stringify(kinds)}`); w.kill(); await w.exit;
}
(async () => { await Promise.all(process.env.TWO ? [one(`${kind} 1`), one(`${kind} 2`)] : [one(kind)]); })().catch((e) => { console.error(e.message); process.exit(1); });
