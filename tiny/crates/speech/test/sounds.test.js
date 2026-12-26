'use strict';
/** The sounds that are no words (app/lib/sounds.js), whose arithmetic is Rust here (src/sounds.rs): the same sounds at the same moments with the same tones as in Node, in speech, in a tune and in noise. */
const { test } = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawnSync } = require('child_process'); const { wav, room } = require('./sounds');
const { createSounds } = require('../../../../app/lib/sounds.js'); const BIN = process.env.SPEECH_WORDS; const N = 16000;
/** Plucked tones over a held chord, with a stroke of noise on every second one. */
function tune() { const x = room(12 * N); const tones = [57, 60, 64, 69, 72, 71, 67, 62, 76, 81, 45, 52]; let r = 7; const noise = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x3fffffff - 1; }; for (let i = 0; i < x.length; i++) x[i] += 0.02 * Math.sin((2 * Math.PI * 220 * i) / N) + 0.02 * Math.sin((2 * Math.PI * 330 * i) / N); tones.forEach((t, k) => { const at = Math.round((0.7 + k * 0.85) * N); const f = 440 * 2 ** ((t - 69) / 12); for (let i = 0; i < 0.7 * N; i++) { x[at + i] += 0.25 * Math.exp(-i / (0.25 * N)) * (Math.sin((2 * Math.PI * f * i) / N) + 0.4 * Math.sin((4 * Math.PI * f * i) / N)); if (k % 2 && i < 800) x[at + i] += 0.2 * noise() * (1 - i / 800); } }); return x; }
test('sounds: the same as in Node', { skip: !BIN && 'SPEECH_WORDS: the built example `words`' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-sounds-')); const all = [['a tune', tune()], ['a room', room(5 * N)], ...(process.env.SPEECH_SOUNDS || '').split(':').filter(Boolean).map((f) => [path.basename(f), wav(f)])];
  try {
    for (const [name, x] of all) {
      const want = []; const s = createSounds({ emit: (e) => want.push(e) }); const t0 = process.cpuUsage(); for (let i = 0; i + 512 <= x.length; i += 512) s.hear(x.slice(i, i + 512)); const t = process.cpuUsage(t0); const f = path.join(dir, 'x.f32'); fs.writeFileSync(f, Buffer.from(x.buffer, x.byteOffset, x.byteLength));
      const r = spawnSync(BIN, ['sounds', f], { encoding: 'utf8', maxBuffer: 1 << 28 }); assert.strictEqual(r.status, 0, r.stderr); const got = JSON.parse(r.stdout); console.log(`${name}: ${(x.length / N).toFixed(0)} s, ${want.length} sounds; Node ${Math.round((t.user + t.system) / 1000)} ms, here ${r.stderr.trim()}`); if (name === 'a tune') assert.ok(want.filter((e) => e.tone != null).length >= 8); assert.deepStrictEqual(got, want);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
