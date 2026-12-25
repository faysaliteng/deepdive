'use strict';
/**
 * Files for the next words, in the bar, the box and the window alike: dropped anywhere on the page, pasted, or chosen with the + button. The page gets
 * neither the files nor a way to read them; it hands over where they lie. Only what lies nowhere (a copied picture) goes over as it is.
 */
function takesFiles({ list, note, plus, call, pathOf, said }) {
  const MOST = 60 * 1024 * 1024; const body = document.body;
  const show = ({ files = [], note: line = '' } = {}) => {
    note.textContent = line; note.hidden = !line; list.hidden = !files.length;
    list.replaceChildren(...files.map((f) => {
      const li = document.createElement('li'); li.className = f.looking ? 'looking' : ''; li.title = `${f.name}\n${f.about}`; const pic = document.createElement(f.thumb ? 'img' : 'i'); if (f.thumb) { pic.src = f.thumb; pic.alt = ''; } else pic.textContent = (/\.([a-z0-9]{1,4})$/i.exec(f.name) || [])[1] || '?'; pic.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span'); name.textContent = f.name; name.dir = 'auto'; const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.title = 'Take it out'; x.setAttribute('aria-label', `Take out ${f.name}`); x.addEventListener('click', () => call('dropFile', { id: f.id })); li.append(pic, name, x); return li;
    }));
  };
  async function add(all) {
    const paths = []; const loose = []; for (const f of all) { const p = pathOf(f); if (p) paths.push(p); else loose.push(f); } let r = null; if (paths.length) r = await call('addFiles', { paths });
    for (const f of loose.slice(0, 20)) { if (f.size > MOST) { r = { ok: false, why: 'That is too large to be taken like this. Save it as a file, then give me the file.' }; continue; } r = await call('pasteFile', { bytes: await f.arrayBuffer(), type: f.type, name: f.name }); } if (r) said(r);
  }
  const has = (e) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files'); const over = (on) => body.classList.toggle('drop', on);
  document.addEventListener('dragover', (e) => { if (!has(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; over(true); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) over(false); }); document.addEventListener('dragend', () => over(false));
  document.addEventListener('drop', (e) => { over(false); if (!has(e)) return; e.preventDefault(); const all = [...e.dataTransfer.files]; if (all.length) add(all); });
  // Cells and sentences are often copied together with a picture of themselves: then the words are meant.
  document.addEventListener('paste', (e) => { const all = [...((e.clipboardData && e.clipboardData.files) || [])]; const real = all.filter(pathOf); const mine = real.length ? real : e.clipboardData && e.clipboardData.getData('text/plain').trim() ? [] : all; if (!mine.length) return; e.preventDefault(); add(mine); });
  plus.addEventListener('click', async () => { const r = await call('pickFiles'); if (r && !r.none) said(r); });
  return { show };
}
