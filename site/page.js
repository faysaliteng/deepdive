// Three small things: the file for this computer, the newest version, and a film that plays only while it is seen.
(() => {
  const repo = 'faysaliteng/swoopdive'; const ua = navigator.userAgent; const small = /iPhone|iPad|Android/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
  const files = [...document.querySelectorAll('[data-file]')]; const get = document.getElementById('get');
  const choose = (kind, name) => { const a = files.find((f) => f.dataset.file === kind); if (!a) return; files.forEach((f) => f.classList.toggle('yours', f === a)); get.href = a.href; get.textContent = name; };
  const own = async () => {
    if (small) return;
    if (/Windows/.test(ua)) return choose('win-x64.exe', 'Download for Windows');
    if (!/Mac/.test(ua)) return;
    // Browsers do not say which chip a Mac has, except those that can be asked. Without an answer you choose below.
    const d = navigator.userAgentData && navigator.userAgentData.getHighEntropyValues ? await navigator.userAgentData.getHighEntropyValues(['architecture']).catch(() => null) : null;
    if (d && d.architecture === 'arm') choose('mac-arm64.dmg', 'Download for Mac'); else if (d && d.architecture === 'x86') choose('mac-x64.dmg', 'Download for Mac'); else { get.href = '#download'; get.textContent = 'Download for Mac'; }
  };
  const newest = async () => {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`); if (!r.ok) return; const v = await r.json(); const n = String(v.tag_name || '').replace(/^v/, ''); if (!/^\d+\.\d+\.\d+$/.test(n)) return;
    for (const a of files) { const f = (v.assets || []).find((x) => x.name === `SwoopDive-${n}-${a.dataset.file}`); if (!f) return; a.dataset.next = f.browser_download_url; }
    for (const a of files) if (a.dataset.next.startsWith(`https://github.com/${repo}/`)) a.href = a.dataset.next;
    for (const s of document.querySelectorAll('[data-version]')) s.textContent = n;
  };
  newest().catch(() => {}).then(own);
  const film = document.querySelector('video'); const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (film && !calm && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (e.isIntersecting) film.play().catch(() => {}); else film.pause(); }, { threshold: 0.35 }).observe(film);
})();
