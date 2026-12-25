'use strict';
/**
 * Voice on a real Windows desktop, from sound to the finished job: the app fetches its speech model as a user would, the
 * computer's own voice speaks into it (there is no microphone on a build machine), and the real engine does what it heard.
 * Run: SWOOPDIVE_APP_TEST=test/app-voice-live.js SHOTS=<folder> electron app
 */
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const out = process.env.SHOTS || '.'; const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const RATE = 16000; const PIECE = 1600;
exports.mic = () => {};

/** What the computer's voice says, as samples. */
function speech(text, i) {
  const f = path.join(out, `say-${i}.wav`);
  const ps = "Add-Type -AssemblyName System.Speech; $f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono); $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile($env:SAY_TO, $f); $s.Speak($env:SAY_TEXT); $s.Dispose()";
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { env: { ...process.env, SAY_TO: path.resolve(f), SAY_TEXT: text } });
  const b = fs.readFileSync(f); const at = b.indexOf('data') + 8; const n = Math.floor((b.length - at) / 2); const s = new Float32Array(n); for (let k = 0; k < n; k++) s[k] = b.readInt16LE(at + k * 2) / 32768;
  let a = 0; let e = n; while (a < n && Math.abs(s[a]) < 0.01) a++; while (e > a && Math.abs(s[e - 1]) < 0.01) e--; return s.slice(Math.max(0, a - 800), e);
}

exports.start = async ({ app, win, service, store, voice }) => {
  let code = 1; const lines = []; const say = (t) => { lines.push(t); console.log(t); }; const log = []; const t0 = Date.now();
  const send = win.webContents.send.bind(win.webContents); win.webContents.send = (ch, e) => { if (ch === 'event' && e) log.push({ at: Date.now(), ...e }); return send(ch, e); };
  const since = (from, f, ms) => (async () => { for (let i = 0; i < ms / 20; i++) { const e = log.slice(from).find(f); if (e) return e; await sleep(20); } return null; })();
  // The room is never quite still, and time runs as it does with a microphone.
  let queue = []; let last = 0; const room = () => Float32Array.from({ length: PIECE }, () => (Math.random() - 0.5) * 0.0006);
  let next = Date.now(); const feed = setInterval(() => { while (next <= Date.now()) { next += (PIECE / RATE) * 1000; const p = queue.shift(); if (p && !queue.length) last = Date.now(); voice.hear(p || room()); } }, 20);
  const speak = async (s) => { for (let i = 0; i < s.length; i += PIECE) { const p = room(); s.subarray(i, i + PIECE).forEach((v, k) => { p[k] += v; }); queue.push(p); } while (queue.length) await sleep(20); return last; };
  try {
    fs.mkdirSync(out, { recursive: true }); store.set({ voiceAuto: true, voiceStay: true, talks: 'off', voiceWake: true });
    const got = await voice.get('quick'); say(`the model is there after ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(got)}`); if (!got.ok) throw new Error('no model');
    if (!voice.handsFree()) { store.set({ voiceWake: true }); voice.apply(); }
    const order = speech('Hey SwoopDive. Open Calculator.', 1); const second = speech('Open Notepad.', 2); const bye = speech('Stop.', 3); const t1 = Date.now(); while (!voice.ready() && Date.now() - t1 < 150000) await sleep(100); say(`the speech engine is ready ${Math.round((Date.now() - t1) / 100) / 10} s later: ${voice.ready()}`); await sleep(1000);

    let from = log.length; let end = await speak(order); const heard = await since(from, (e) => e.kind === 'voice_did', 20000); const first = await since(from, (e) => e.kind === 'started', 5000); const ended = await since(from, (e) => e.kind === 'ended', 30000);
    say(`heard: "${heard && heard.text}" (${heard && heard.did}); the job started ${first && first.at - end} ms after the last word; ${ended && ended.status}: ${ended && ended.message}`);
    const more = await since(from, (e) => e.kind === 'voice' && e.next, 10000); say(`it asks what is next: ${!!more}`); await sleep(1500);

    from = log.length; end = await speak(second); const heard2 = await since(from, (e) => e.kind === 'voice_did', 20000); const first2 = await since(from, (e) => e.kind === 'started', 5000); const ended2 = await since(from, (e) => e.kind === 'ended', 30000);
    say(`heard, without its name: "${heard2 && heard2.text}" (${heard2 && heard2.did}); the job started ${first2 && first2.at - end} ms after the last word; ${ended2 && ended2.status}: ${ended2 && ended2.message}`);
    await since(from, (e) => e.kind === 'voice' && e.next, 10000); await sleep(1500);

    from = log.length; await speak(bye); const left = await since(from, (e) => e.kind === 'voice_did', 20000); say(`"Stop." ends the talk: ${left && left.did}`);
    const a = require('..').createAgent({}); const c = await a.see({ app: 'Calculator' }).catch(() => null); const n = await a.see({ app: 'Notepad' }).catch(() => null); await a.close(); say(`Calculator is open: ${!!c}; Notepad is open: ${!!n}`);
    if (ended && ended.status === 'done' && more && ended2 && ended2.status === 'done' && left && left.did === 'bye' && c && n) code = 0;
  } catch (e) { say(String(e.stack || e)); }
  clearInterval(feed); if (code) say(log.filter((e) => e.kind !== 'voice_get').slice(-60).map((e) => `  ${e.at - t0} ${JSON.stringify(e).slice(0, 220)}`).join('\n'));
  fs.writeFileSync(path.join(out, 'voice.txt'), lines.join('\n')); voice.close(); app.exit(code);
};
