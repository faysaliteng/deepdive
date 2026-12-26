'use strict';
require('./helpers/by-hand');
/**
 * Accounts on a real computer: a small site of our own on this machine, a real browser, the real password store. SwoopDive opens
 * an account with a password it makes, signs in with it later, and must not type it on another site.
 * Run on a Mac: node test/passwords-live.js "Google Chrome"
 */
const http = require('http'); const fs = require('fs'); const os = require('os'); const path = require('path');

const PAGE = (title, body) => `<!doctype html><meta charset=utf-8><title>${title}</title><style>body{font:20px sans-serif;margin:40px}label{display:block;margin:18px 0}input{font-size:20px;width:340px;padding:8px;display:block}button{font-size:20px;padding:10px 24px}</style><h1>${title}</h1>${body}`;
/** The site: an account needs the same good password twice; signing in needs the right one. */
function site() {
  const accounts = new Map(); const seen = [];
  const srv = http.createServer((q, a) => { let body = ''; q.on('data', (d) => { body += d; }); q.on('end', () => {
    const f = new URLSearchParams(body); const html = (t, b) => { a.setHeader('content-type', 'text/html'); a.end(PAGE(t, b)); };
    if (q.method === 'POST' && q.url === '/new') { const [u, p, r] = ['user', 'pass', 'again'].map((k) => f.get(k)); seen.push(p, r); const good = p && p === r && p.length >= 16; if (good) accounts.set(u, p); return html(good ? `Welcome ${u}` : 'Refused: the passwords differ or are weak', ''); }
    if (q.method === 'POST' && q.url === '/in') { const p = f.get('pass'); seen.push(p); return html(accounts.get(f.get('user')) === p ? `Signed in as ${f.get('user')}` : 'Wrong password', ''); }
    if (q.url === '/new') return html('Open an account', '<form method=post><label>User name<input name=user autocomplete=off></label><label>Choose a password<input name=pass type=password autocomplete=off></label><label>Repeat it<input name=again type=password autocomplete=off></label><button>Create account</button></form>');
    return html('Sign in here', '<form method=post action=/in><label>User name<input name=user autocomplete=off></label><label>Your password<input name=pass type=password autocomplete=off></label><button>Go on</button></form>'); }); });
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res({ port: srv.address().port, at: `localhost:${srv.address().port}`, accounts, seen, close: () => srv.close() })));
}

/** @param {object} o `{ tools, app, vault, pic?, first? }`: `first` opens a window of its own */
async function check({ tools, app, vault, pic = () => {}, first = [] }) {
  const say = (r) => r.content.filter((c) => c.type === 'text').map((c) => c.text).join(' '); const all = []; const a = await site(); const b = await site();
  const call = async (name, args, note) => { const r = await tools.call(name, args); pic(`job-login-${note}`, r); all.push(say(r)); return r; }; const must = (x, why) => { if (!x) throw new Error(why); };
  const go = (url, wait) => [{ action: 'key', combo: 'cmd+l' }, { action: 'type', text: `${url}\n` }, { action: 'wait', text: wait, ms: 8000 }]; const user = 'sam.tester';
  try {
    let r = await call('swoopdive_start', { task: `Open an account for ${user} on the test site`, app, steps: [...first, ...go(`http://${a.at}/new`, 'Repeat it')] }, 'page'); must(!r.isError, say(r));
    r = await call('swoopdive_steps', { steps: [{ action: 'click', name: 'User name' }, { action: 'type', text: user }, { action: 'click', name: 'Choose a password' }] }, 'field'); must(!r.isError && /password: "new"/.test(say(r)), `the field was not known as one: ${say(r)}`);
    r = await call('swoopdive_steps', { steps: [{ action: 'type', text: '', password: 'new', user }, { action: 'click', name: 'Repeat it' }, { action: 'type', text: '\n', password: 'new', user }, { action: 'wait', text: `Welcome ${user}`, ms: 5000 }] }, 'made'); must(!r.isError, `${say(r)}; the site saw ${a.seen.map((p) => String(p).length).join(' and ')} characters`);
    const p = a.accounts.get(user); must(p && p.length === 20 && (await vault.get(a.at, user)).secret === p, 'the site and the password store have the same one');
    r = await call('swoopdive_steps', { steps: [...go(`http://${a.at}/`, 'Your password'), { action: 'click', name: 'User name' }, { action: 'type', text: user }, { action: 'click', name: 'Your password' }] }, 'later'); must(!r.isError && say(r).includes(`keeps a password here for ${user}`), say(r));
    r = await call('swoopdive_steps', { steps: [{ action: 'type', text: '\n', password: 'saved' }, { action: 'wait', text: `Signed in as ${user}`, ms: 5000 }] }, 'in'); must(!r.isError, say(r));
    r = await call('swoopdive_steps', { steps: [...go(`http://${b.at}/`, 'Your password'), { action: 'click', name: 'Your password' }, { action: 'type', text: '', password: 'saved', user }] }, 'elsewhere'); must(r.isError && /keeps no password for/.test(say(r)) && !b.seen.length, `typed on another site: ${say(r)}`);
    r = await call('swoopdive_steps', { steps: [{ action: 'type', text: 'Given-by-the-user-7', given: true }, { action: 'key', combo: 'return' }, { action: 'wait', text: 'Wrong password', ms: 5000 }] }, 'given'); must(!r.isError && b.seen[0] === 'Given-by-the-user-7', `${say(r)}; the site saw ${JSON.stringify(b.seen)}`);
    must(!all.join(' ').includes(p), 'the AI was told a password'); return 'an account opened with a password it made, signed in with it later, refused on another site, typed one it was given; the AI never saw the made one';
  } finally { await tools.call('swoopdive_stop', {}); await vault.remove(a.at, user); a.close(); b.close(); }
}
module.exports = { check };

if (require.main === module) (async () => {
  process.env.AUTOBOT_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'swoopdive-logins-')); const out = process.env.PICTURES || ''; if (out) fs.mkdirSync(out, { recursive: true });
  const dd = require('..'); const vault = dd.createVault(); const tools = require('../src/mcp').createSwoopDiveTools({ createAgent: dd.createAgent }); let ok = false;
  const pic = (n, r) => { const i = r.content.find((c) => c.type === 'image'); if (out && i) fs.writeFileSync(path.join(out, `${n}.jpg`), Buffer.from(i.data, 'base64')); };
  try { console.log('PASS', await check({ tools, vault, pic, app: process.argv[2] || 'Google Chrome', first: [{ action: 'key', combo: 'cmd+n' }, { action: 'wait', ms: 700 }] })); ok = true; } catch (e) { console.log('FAIL', e.message); } finally { await tools.close(); process.exit(ok ? 0 : 1); } // its window stays: a look at it tells what went wrong
})();
