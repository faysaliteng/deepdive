// Starts OpenSky's own app unchanged, types the one sentence into its bar, and presses the button it offers itself ("Carry on" / "Try again") when it stops, as a person would.
const { app } = require('electron'); const path = require('node:path'); app.setPath('userData', process.env.RACE_DATA);
const task = process.env.RACE_TASK; const t0 = Date.now(); const say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}]`, ...a); let sent = false; let ends = 0;
app.on('web-contents-created', (_e, wc) => {
  const send = wc.send.bind(wc);
  wc.send = (channel, ...a) => { try { if (channel === 'ui' && a[0] !== 'status') say('ui', JSON.stringify(a).slice(0, 400)); if (channel === 'ui' && a[0] === 'end') setTimeout(() => ended(wc, a[1] || {}), 350); } catch (e) { say('hook', e.message); } return send(channel, ...a); };
  wc.on('did-finish-load', () => { if (sent || !/bar\.html/.test(wc.getURL())) return; sent = true; setTimeout(() => give(wc), 700); });
});
const js = (wc, code) => wc.executeJavaScript(code).catch((e) => say('js', e.message));
const give = (wc) => { say('=== the sentence'); return js(wc, `sky.send('command', ${JSON.stringify(task)})`); };
function ended(wc, x) {
  if (++ends > 40) { say('=== 40 ends, over'); return app.quit(); } const acts = JSON.stringify(x.notice || {}); say(`=== end ${ends}: ${x.kind}`);
  const act = /"act":"carry"/.test(acts) ? 'carry' : /"act":"retry"/.test(acts) ? 'retry' : ''; if (act) { say(`=== presses ${act}`); return js(wc, `sky.send('next', '${act}')`); } say("=== over"); return setTimeout(() => app.quit(), 300);
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => app.exit(0));
require(process.env.RACE_MAIN);
