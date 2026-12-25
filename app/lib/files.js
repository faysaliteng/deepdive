'use strict';
/**
 * The files the user has put on the bar, the box or the window, until the next words take them along; and which files belong to which job
 * of this talk. A file stays where it is. Only a picture that came from the clipboard has no place of its own: it is kept in the app's folder
 * (`pasted`), readable by this user only, for as long as a job in the talk or the history speaks of it, and is deleted with that.
 */
const fs = require('node:fs'); const path = require('node:path'); const { randomUUID } = require('node:crypto');
const LARGEST = 60 * 1024 * 1024; // of what comes without a place on the disk
const END = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp', 'image/tiff': 'tiff', 'image/svg+xml': 'svg', 'image/avif': 'avif', 'image/heic': 'heic' };

/**
 * @param {object} o
 * @param {object} o.files    the core's files.js
 * @param {string} o.dir      the app's data folder
 * @param {function} [o.peek] (file) → pictures of it (peek.js)
 * @param {function} o.sees   () → does the AI that is chosen take pictures?
 * @param {function} o.emit   (event) → the windows
 * @param {function} o.kept   () → the files that jobs still speak of
 */
function createFiles({ files: core, dir, peek = null, sees = () => true, emit = () => {}, kept = () => [], options = {} }) {
  const pasted = path.join(dir, 'pasted'); const making = new Set(); let here = []; let turn = Promise.resolve();
  const one = (f) => ({ id: f.id, name: f.name, kind: f.kind, about: core.about(f), ...(f.thumb ? { thumb: f.thumb } : {}), ...(f.looking ? { looking: true } : {}) });
  const list = () => here.map(one); const note = () => core.shown(here, { sees: sees() });
  const tell = (why = []) => { const e = { at: Date.now(), kind: 'files', files: list(), note: here.length ? note() : '', ...(why.length ? { why: why.join(' ') } : {}) }; emit(e); return e; };
  /** A closer look, one file after the other; a job that starts meanwhile waits for it. */
  function closer(f) { if (!peek) return f; f.looking = true; f.ready = turn = turn.catch(() => {}).then(async () => { try { const p = await peek(f); if (p) Object.assign(f, p); } catch (_) { /* then there is nothing to see of it */ } f.looking = false; if (here.includes(f)) try { tell(); } catch (_) { /* the page asks for it again */ } }); return f; }
  const add = async (paths) => { const all = [].concat(paths || []).filter((p) => typeof p === 'string' && p).slice(0, 200); const r = await core.gather(all, here, options); const fresh = r.files.filter((f) => !here.some((x) => x.path === f.path)); const room = Math.max(0, (options.most || core.MOST) - here.length); if (fresh.length > room && !r.why.some((w) => /too many files/.test(w))) r.why.push(`Those are too many files. I take ${options.most || core.MOST} at a time.`); here.push(...fresh.slice(0, room).map((f) => closer(Object.assign(f, { id: randomUUID() })))); /* two handfuls may arrive at the same time */ return { ok: !!r.files.length || !r.why.length, ...tell(r.why) }; };
  const drop = (id) => { here = here.filter((f) => f.id !== id); sweep(); return { ok: true, ...tell() }; };
  /** Something without a place on the disk: a picture from the clipboard, or one that was dragged out of a web page. */
  async function paste({ bytes, type = '', name = '' } = {}) {
    const b = bytes instanceof ArrayBuffer ? Buffer.from(bytes) : ArrayBuffer.isView(bytes) ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) : null; if (!b || !b.length) return { ok: false, ...tell(['There was no file in that.']) }; if (b.length > LARGEST) return { ok: false, ...tell(['That is too large to be taken from the clipboard. Save it as a file, then give me the file.']) };
    const equal = (f) => { try { return fs.readFileSync(f.path).equals(b); } catch (_) { return false; } }; const same = here.find((f) => f.pasted && f.size === b.length && equal(f)); if (same) return { ok: true, ...tell() };
    const end = END[String(type).toLowerCase()] || path.extname(String(name)).slice(1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8); if (!end) return { ok: false, ...tell(['I do not know what kind of file that is. Save it, then give me the file.']) };
    const base = path.basename(String(name).replace(/\\/g, '/'), path.extname(String(name))).replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, ' ').trim().slice(0, 60); const id = randomUUID(); const place = path.join(pasted, id); making.add(id); try { fs.mkdirSync(pasted, { recursive: true, mode: 0o700 }); fs.mkdirSync(place, { mode: 0o700 }); const file = path.join(place, `${!base || /^\.|^(?:image|blob|unknown)$/i.test(base) ? 'Pasted picture' : base}.${end}`); fs.writeFileSync(file, b, { mode: 0o600, flag: 'wx' });
    const r = await add([file]); for (const f of here) if (path.dirname(path.dirname(f.path)) === realOf(pasted)) f.pasted = true; making.delete(id); if (!r.ok) sweep(); return r; } catch (_) { making.delete(id); sweep(); return { ok: false, ...tell(['It could not be kept: the disk may be full or locked. Save it as a file, then give me the file.']) }; } finally { making.delete(id); }
  }
  const realOf = (p) => { try { return fs.realpathSync.native(p); } catch (_) { return p; } };
  /** The words take the files along. They come back when the job could not be begun. */
  const take = () => { const all = here; here = []; if (all.length) tell(); return all; };
  const putBack = (all) => { if (!all.length) return; here = [...all, ...here.filter((f) => !all.some((x) => x.path === f.path))]; tell(); };
  /** Those of an earlier job once more, as they are now. */
  async function again(old, { look = true } = {}) { const r = await core.gather(old.map((f) => f.path), [], { ...options, most: 40 }); const files = r.files.map((f) => { const was = old.find((x) => x.path === f.path) || {}; const f1 = Object.assign(f, { id: randomUUID(), ...(was.pasted ? { pasted: true } : {}) }); return look ? closer(f1) : f1; }); return { files, why: r.why }; }
  const ready = async (all, ms = 15000) => { let t = null; await Promise.race([Promise.all(all.map((f) => f.ready)), new Promise((r) => { t = setTimeout(r, ms); })]); clearTimeout(t); };
  /** What stays with a job in the history: where the file is and what it is, no words and no pictures from it. */
  const light = (f) => ({ path: f.path, name: f.name, kind: f.kind, ext: f.ext, size: f.size, ...(f.width ? { width: f.width, height: f.height } : {}), ...(f.seconds ? { seconds: f.seconds } : {}), ...(f.pages ? { pages: f.pages } : {}), ...(f.pasted ? { pasted: true } : {}) });
  /** A pasted picture that no job speaks of any more is deleted. */
  function sweep() {
    let all = []; try { all = fs.readdirSync(pasted); } catch (_) { return; } const root = realOf(pasted); const used = new Set([...making, ...[...here, ...kept()].filter(Boolean).map((f) => path.dirname(f.path)).filter((d) => path.dirname(d) === root).map((d) => path.basename(d))]);
    for (const n of all) if (/^[\da-f]{8}-[\da-f-]{27}$/.test(n) && !used.has(n)) { try { for (const f of fs.readdirSync(path.join(root, n))) fs.unlinkSync(path.join(root, n, f)); fs.rmdirSync(path.join(root, n)); } catch (_) { /* next time */ } }
  }
  return { add, paste, drop, waiting: () => here.map((f) => ({ path: f.path, name: f.name })), take, putBack, again, ready, light, sweep, list, note, tell, has: () => here.length > 0, clear() { here = []; } };
}
module.exports = { createFiles };
