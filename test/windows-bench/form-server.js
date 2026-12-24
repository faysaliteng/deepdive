'use strict';
/** Serves form.html on this machine only. The page reports the result text it shows, so the judge needs no tool to read it. */
const http = require('http'); const fs = require('fs'); const path = require('path');
function serve() {
  const page = fs.readFileSync(path.join(__dirname, 'form.html')); const state = { result: null, at: 0, loaded: 0, spots: null };
  const s = http.createServer((q, r) => {
    if (q.method === 'POST') { let b = ''; q.setEncoding('utf8'); q.on('data', (d) => { b += d; }); q.on('end', () => { if (q.url === '/loaded') { state.loaded += 1; state.spots = JSON.parse(b); } else if (state.result === null) { state.result = b; state.at = Date.now(); } r.end(); }); return; }
    if (q.url.startsWith('/form')) { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(page); } r.statusCode = 404; r.end();
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ state, url: `http://127.0.0.1:${s.address().port}/form`, reset() { state.result = null; state.loaded = 0; }, close: () => s.close() })));
}
module.exports = { serve };
