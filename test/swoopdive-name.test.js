'use strict';
/** Up to version 0.7 SwoopDive was called Deepdive (the old name): what people had set up under it goes on working. */
const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const os = require('os'); const path = require('path');
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'name-')); const { folder } = require('../src/home'); const { createVault } = require('../src/vault'); const { takeAlong } = require('../app/lib/moved'); const claude = require('../app/lib/claude');
const OLD_NAME = 'Deepdive'; const old = OLD_NAME.toLowerCase();

test('old name: grants and the list of accounts are taken along once, the old folder stays', () => {
  const base = temp(); fs.mkdirSync(path.join(base, old)); fs.writeFileSync(path.join(base, old, 'logins.json'), '[{"site":"a.example","user":"sam"}]'); fs.writeFileSync(path.join(base, old, 'journal.jsonl'), 'x');
  const dir = folder(base); assert.strictEqual(path.basename(dir), 'swoopdive'); assert.deepStrictEqual(fs.readdirSync(dir), ['logins.json']); assert.ok(fs.existsSync(path.join(base, old, 'logins.json')));
  fs.writeFileSync(path.join(dir, 'logins.json'), '[]'); folder(base); assert.strictEqual(fs.readFileSync(path.join(dir, 'logins.json'), 'utf8'), '[]', 'only the first time');
  const none = temp(); folder(none); assert.deepStrictEqual(fs.readdirSync(none), [], 'nothing is made for nothing');
});

test('old name: a password kept under it is still found; a new one is kept under the new name', async () => {
  const kept = new Map([[`${OLD_NAME}: a.example|sam`, 'old-secret']]); const dir = temp(); fs.writeFileSync(path.join(dir, 'logins.json'), '[{"site":"a.example","user":"sam"}]');
  const run = async (_f, args, input) => { const put = /add-generic-password -U -s "([^"]+)" -a "([^"]+)" -w "([^"]+)"/.exec(input || ''); if (put) { kept.set(`${put[1]}|${put[2]}`, put[3]); return ''; } const k = `${args[2]}|${args[4]}`; if (args[0] === 'delete-generic-password') { if (!kept.delete(k)) throw new Error('none'); return ''; } if (!kept.has(k)) throw new Error('none'); return `${kept.get(k)}\n`; };
  const v = createVault({ dir, platform: 'darwin', run }); assert.strictEqual((await v.get('a.example', 'sam')).secret, 'old-secret');
  const made = await v.make('b.example', 'kim'); assert.strictEqual(kept.get('SwoopDive: b.example|kim'), made.secret); assert.strictEqual((await v.get('b.example')).secret, made.secret);
  await v.remove('a.example', 'sam'); assert.deepStrictEqual(v.accounts('a.example'), []); assert.ok(kept.has(`${OLD_NAME}: a.example|sam`), 'the one of the old program is not touched');
});

test('old name: settings, keys and voice of the app are taken along on the first start only, and the Keychain is asked under the name they were sealed with', () => {
  const root = temp(); const was = path.join(root, OLD_NAME); const dir = path.join(root, 'SwoopDive'); fs.mkdirSync(path.join(was, 'voice', 'quick'), { recursive: true });
  for (const [f, t] of [['settings.json', '{"speed":"fast"}'], ['keys.bin', 'sealed'], ['Local State', '{}'], ['voice/quick/a.onnx', 'model'], ['Cookies', 'x']]) fs.writeFileSync(path.join(was, f), t);
  assert.strictEqual(takeAlong(dir, { platform: 'darwin' }), OLD_NAME); assert.strictEqual(fs.readFileSync(path.join(dir, 'keys.bin'), 'utf8'), 'sealed'); assert.strictEqual(fs.readFileSync(path.join(dir, 'voice', 'quick', 'a.onnx'), 'utf8'), 'model'); assert.ok(!fs.existsSync(path.join(dir, 'Cookies'))); assert.ok(!fs.existsSync(path.join(dir, 'Local State')));
  fs.writeFileSync(path.join(dir, 'settings.json'), '{"speed":"balanced"}'); assert.strictEqual(takeAlong(dir, { platform: 'darwin' }), OLD_NAME, 'also at the next start'); assert.match(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'), /balanced/);
  const win = path.join(root, 'win'); assert.strictEqual(takeAlong(win, { old: was, platform: 'win32' }), '', 'Windows seals with a key that lies in the folder'); assert.ok(fs.existsSync(path.join(win, 'Local State')));
  const fresh = path.join(temp(), 'SwoopDive'); assert.strictEqual(takeAlong(fresh, { platform: 'darwin' }), ''); assert.ok(!fs.existsSync(fresh));
});

test('old name: the entry in Claude is taken over, and another program of that name is left alone', () => {
  const file = path.join(temp(), 'claude.json'); const entry = { command: '/a/SwoopDive', args: ['/x/bin/swoopdive.js', 'mcp'] }; const mine = { command: `/a/${OLD_NAME}`, args: [`/x/bin/${old}.js`, 'mcp'] }; const other = { command: 'someone', args: ['else.js'] };
  const put = (servers) => fs.writeFileSync(file, JSON.stringify({ mcpServers: servers })); const now = () => JSON.parse(fs.readFileSync(file, 'utf8')).mcpServers;
  put({ [old]: mine }); let s = claude.status(entry, file); assert.strictEqual(s.connected, true); assert.strictEqual(s.current, false); claude.connect(entry, file); assert.deepStrictEqual(now(), { swoopdive: entry });
  put({ [old]: mine }); claude.disconnect(file); assert.deepStrictEqual(now(), {});
  put({ [old]: other }); assert.strictEqual(claude.status(entry, file).connected, false); claude.connect(entry, file); assert.deepStrictEqual(now(), { [old]: other, swoopdive: entry }); claude.disconnect(file); assert.deepStrictEqual(now(), { [old]: other });
});
