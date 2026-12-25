'use strict';
/**
 * What the AI is shown of a picture or a video: a small copy, or a few still pictures spread over its length. They are drawn in a hidden
 * window that is made for one file and gone afterwards: no Node, no preload, no script of its own, no network, and it can read that one
 * file only, through an address that nobody else has. What this browser cannot draw (HEIC, RAW, some videos) the system makes a small picture of.
 */
const fs = require('node:fs'); const { Readable } = require('node:stream'); const { randomUUID } = require('node:crypto');
const SCHEME = 'peek'; const PART = 'peek'; const SIDE = 1024; const FRAMES = 6; const FRAME = 640; const THUMB = 96;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', jpe: 'image/jpeg', jfif: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif', svg: 'image/svg+xml', ico: 'image/x-icon', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', qt: 'video/mp4', webm: 'video/webm', mkv: 'video/webm', ogv: 'video/ogg' };
/** Before the app is ready: the scheme gets the rights of an ordinary address, so that a video in it can be searched. */
const register = (protocol) => protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);

/** This runs in the hidden window. */
const DRAW = `(async ({ url, video, side, frames, frame, thumb }) => {
  const once = (e, good) => new Promise((yes, no) => { e.addEventListener(good, yes, { once: true }); e.addEventListener('error', () => no(new Error('it cannot be shown')), { once: true }); });
  const draw = (it, w, h, most, q) => { const k = Math.min(1, most / Math.max(w, h)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(it, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  if (!video) { const i = new Image(); const on = once(i, 'load'); i.src = url; await on; const w = i.naturalWidth || 1000; const h = i.naturalHeight || 1000; return { width: w, height: h, pictures: [{ data: draw(i, w, h, side, 0.82) }], thumb: draw(i, w, h, thumb, 0.75) }; }
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; const on = once(v, 'loadeddata'); v.src = url; await on;
  if (!Number.isFinite(v.duration)) { const s = once(v, 'seeked'); v.currentTime = 1e7; await s; } const d = Number.isFinite(v.duration) ? v.duration : v.currentTime; const w = v.videoWidth; const h = v.videoHeight; if (!w) throw new Error('there is no picture in it');
  const n = Math.max(1, Math.min(frames, Math.round(d * 2))); const pictures = []; let small = ''; for (let k = 0; k < n; k++) { const at = Math.min(Math.max(0, d - 0.05), d * (k + 0.5) / n); const s = once(v, 'seeked'); v.currentTime = at; await s; pictures.push({ at, data: draw(v, w, h, frame, 0.75) }); if (k === n >> 1) small = draw(v, w, h, thumb, 0.75); }
  return { width: w, height: h, seconds: d, pictures, thumb: small };
})`;
/** Where there is no preview the system hands out the sign of the file type, a sheet with nothing around it: that is no picture of the file. */
const CLEARS = /^(?:png|gif|webp|svg|tiff?|psd|icns|ico)$/; const signOnly = (i, s) => { const b = i.toBitmap(); const w = Math.round(Math.sqrt(b.length / 4 * s.width / s.height)); const h = Math.round(b.length / 4 / w); const at = (x, y) => b[(y * w + x) * 4 + 3]; return [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].every(([x, y]) => !at(x, y)); };
const bare = (u) => String(u || '').replace(/^data:[^,]*,/, '');

function createPeek({ BrowserWindow, session, nativeImage, platform = process.platform, ms = 20000 }) {
  const open = new Map(); let ses = null;
  /** The one file, whole or the part that is asked for. */
  async function serve(req) {
    const f = open.get(new URL(req.url).pathname.slice(1)); if (!f) return new Response('', { status: 404 }); if (f.page) return new Response('<!doctype html><meta charset="utf-8"><title>peek</title>', { headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'" } });
    const size = fs.statSync(f.path).size; const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); let from = 0; let to = size - 1; if (m && (m[1] || m[2])) { if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, size - Number(m[2])); } if (from > to) return new Response('', { status: 416, headers: { 'content-range': `bytes */${size}` } });
    return new Response(Readable.toWeb(fs.createReadStream(f.path, { start: from, end: to })), { status: m ? 206 : 200, headers: { 'content-type': f.mime, 'content-length': String(to - from + 1), 'accept-ranges': 'bytes', 'cache-control': 'no-store', ...(m ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) } });
  }
  function theSession() {
    if (ses) return ses; ses = session.fromPartition(PART); ses.protocol.handle(SCHEME, serve); // in memory only
    ses.setPermissionRequestHandler((_w, _p, cb) => cb(false)); ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(?:peek|data|blob|devtools):/i.test(d.url) })); return ses;
  }
  async function drawn(file) {
    const mime = MIME[file.ext]; if (!mime) return null; const id = randomUUID(); const page = randomUUID(); open.set(id, { path: file.path, mime }); open.set(page, { page: true }); let w = null; let late = null;
    try {
      theSession(); w = new BrowserWindow({ width: 400, height: 300, show: false, focusable: false, skipTaskbar: true, title: 'SwoopDive looks at a file', webPreferences: { partition: PART, sandbox: true, contextIsolation: true, nodeIntegration: false, webgl: false, backgroundThrottling: false, disableDialogs: true, spellcheck: false } });
      w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.setAudioMuted(true);
      const work = (async () => { await w.loadURL(`${SCHEME}://file/${page}`); return w.webContents.executeJavaScript(`${DRAW}(${JSON.stringify({ url: `/${id}`, video: file.kind === 'video', side: SIDE, frames: FRAMES, frame: FRAME, thumb: THUMB })})`, true); })(); work.catch(() => {});
      const r = await Promise.race([work, new Promise((_, no) => { late = setTimeout(() => no(new Error('it took too long')), ms); }), new Promise((_, no) => w.webContents.once('render-process-gone', () => no(new Error('it broke off'))))]);
      return { width: r.width, height: r.height, ...(r.seconds ? { seconds: r.seconds } : {}), pictures: r.pictures.map((p) => ({ mimeType: 'image/jpeg', data: bare(p.data), ...(p.at != null ? { at: p.at } : {}) })), thumb: r.thumb };
    } catch (_) { return null; } finally { clearTimeout(late); open.delete(id); open.delete(page); if (w && !w.isDestroyed()) w.destroy(); }
  }
  /** What the system's own preview makes of it. Windows would give the sign of the program where it has no preview: that shows nothing of the file. */
  async function previewed(file) {
    if (platform !== 'darwin' && !['picture', 'video'].includes(file.kind)) return null; if (!nativeImage.createThumbnailFromPath) return null; let late = null;
    try { const i = await Promise.race([nativeImage.createThumbnailFromPath(file.path, { width: SIDE, height: SIDE }), new Promise((_, no) => { late = setTimeout(() => no(new Error('late')), ms); })]); if (!i || i.isEmpty()) return null; const s = i.getSize(); if (!CLEARS.test(file.ext) && signOnly(i, s)) return null; const small = i.resize(s.width >= s.height ? { width: THUMB } : { height: THUMB }); return { pictures: [{ mimeType: 'image/jpeg', data: i.toJPEG(80).toString('base64') }], thumb: `data:image/jpeg;base64,${small.toJPEG(75).toString('base64')}` }; } catch (_) { return null; } finally { clearTimeout(late); }
  }
  /** → { pictures, thumb, width?, height?, seconds? }, or null for a file of which there is nothing to see. */
  return async (file) => {
    if (['picture', 'video'].includes(file.kind)) return (await drawn(file)) || previewed(file);
    if (file.ext === 'pdf' || (!file.text && ['document', 'sheet', 'slides', 'model'].includes(file.kind))) return previewed(file); return null;
  };
}
module.exports = { createPeek, register };
