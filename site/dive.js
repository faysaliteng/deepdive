// What moves behind the page: light in the water at the top, and SwoopDive's pointer that dives beside the text with you. Both only for show, both off when less motion is asked for.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Water. A small picture of light, drawn by the graphics chip at half size and 30 times a second, and only while it is on the screen.
  const canvas = document.createElement('canvas'); canvas.className = 'water'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (gl) {
    const shader = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }; const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, `precision highp float;uniform vec2 size;uniform float t;uniform vec3 hit;
      float net(vec2 q,float w){float s=0.;for(int i=0;i<4;i++){float k=float(i);q=mat2(.8,-.6,.6,.8)*q*1.18+vec2(.31*k,w*.11);q+=.62*vec2(sin(q.y*1.35+w*.7+k),cos(q.x*1.2-w*.6+k*1.7));s+=pow(1.-abs(sin(q.x+.7*sin(q.y+w*.5))),7.);}return s*.25;}
      void main(){vec2 u=gl_FragCoord.xy/size;vec2 q=gl_FragCoord.xy/size.y;q.x-=.5*size.x/size.y;
        vec2 d=q-hit.xy;float r=length(d);float ring=hit.z<3.?sin(r*46.-hit.z*13.)*exp(-pow((r-hit.z*.34)*9.,2.))*(1.-hit.z/3.):0.;q+=ring*.035*d/(r+.05);
        float deep=1.-u.y;float c=net(vec2(q.x*3.4/(.42+deep*.9),4.6*log(.32+deep)),t);
        float ray=0.;float a=(q.x+.16)/(1.75-u.y);ray+=.5+.5*sin(a*19.+t*.23);ray*=.5+.5*sin(a*31.-t*.31+1.3);ray*=pow(u.y,1.6);
        vec3 light=mix(vec3(.10,.55,.80),vec3(.72,.95,1.),c);float f=c*.62*pow(u.y,1.15)+ray*.24+ring*.14*u.y;gl_FragColor=vec4(light*f,f*.55);}`));
    gl.linkProgram(p);
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
      gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
      const at = (n) => gl.getUniformLocation(p, n); const [size, t, hit] = ['size', 't', 'hit'].map(at); let seen = true; let last = 0; let drop = [0, 0, -1e9]; let going = 0;
      const fit = () => { const w = Math.min(960, Math.round(canvas.clientWidth / 2)); const h = Math.round(w * canvas.clientHeight / canvas.clientWidth); canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(size, w, h); };
      const draw = (ms) => { going = 0; if (!seen || document.hidden) return; going = requestAnimationFrame(draw); if (ms - last < 32) return; last = ms; gl.uniform1f(t, ms / 1000); gl.uniform3f(hit, drop[0], drop[1], Math.min(9, (ms - drop[2]) / 1000)); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      const wake = () => { if (!going && seen && !document.hidden) going = requestAnimationFrame(draw); };
      fit(); addEventListener('resize', fit); wake(); canvas.classList.add('on'); document.addEventListener('visibilitychange', wake); if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
      canvas.addEventListener('webglcontextlost', () => { seen = false; canvas.classList.remove('on'); });
      addEventListener('pointerdown', (e) => { const y = e.clientY + scrollY; const h = canvas.clientHeight; if (y < h) drop = [(e.clientX - canvas.clientWidth / 2) / h, 1 - y / h, performance.now()]; }, { passive: true });
    }
  }

  // The way down. It runs in the margins and crosses only in the empty space between two parts, so no text ever lies on it.
  const main = document.querySelector('.start main'); if (!main || !window.swoopPointer) return; const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'way'); svg.setAttribute('aria-hidden', 'true'); const dim = document.createElementNS(NS, 'path'); const lit = document.createElementNS(NS, 'path'); dim.setAttribute('class', 'dim'); lit.setAttribute('class', 'lit'); svg.append(dim, lit);
  const diver = document.createElement('div'); diver.className = 'diver'; diver.setAttribute('aria-hidden', 'true'); diver.append(window.swoopPointer()); document.body.append(svg, diver);
  let table = []; let total = 0; let stops = []; let here = 0; let aim = 0; let going = 0; let on = false; let landed = -1;
  const plan = () => {
    const parts = [...main.querySelectorAll(':scope > section')]; const box = parts[0].getBoundingClientRect(); const wide = document.documentElement.clientWidth; const rim = box.left; on = rim >= 44; svg.style.display = diver.style.display = on ? '' : 'none'; if (!on) return;
    const page = document.documentElement.scrollHeight; svg.setAttribute('height', page); svg.setAttribute('viewBox', `0 0 ${wide} ${page}`); svg.style.height = `${page}px`;
    const side = [Math.max(16, rim - 44), Math.min(wide - 30, box.right + 26)]; const film = document.querySelector('.hero .screen').getBoundingClientRect(); let k = 1; let d = `M${side[1]} ${film.top + scrollY + 30}`; stops = [];
    for (const s of parts.slice(1)) { const r = s.getBoundingClientRect(); const top = r.top + scrollY; const gap = parseFloat(getComputedStyle(s).paddingTop); const a = top + gap * 0.08; const b = top + gap * 0.66; const x = side[k]; const z = side[1 - k]; d += `L${x} ${a - 60}C${x} ${b + 14} ${x + (z - x) * 0.3} ${b - 4} ${(x + z) / 2} ${(a + b) / 2}S${z} ${a - 10} ${z} ${b + 90}`; k = 1 - k; stops.push({ y: b + 90, part: s }); }
    const foot = document.querySelector('.end').getBoundingClientRect().top + scrollY; d += `L${side[k]} ${foot - 40}`; dim.setAttribute('d', d); lit.setAttribute('d', d); total = lit.getTotalLength(); lit.style.strokeDasharray = `${total} ${total}`;
    table = []; const n = Math.ceil(total / 24); let low = 0; for (let i = 0; i <= n; i++) { const q = lit.getPointAtLength(total * i / n); low = Math.max(low, q.y); table.push([low, total * i / n]); }
  };
  const lengthAt = (y) => { let a = 0; let b = table.length - 1; while (a < b) { const m = (a + b) >> 1; if (table[m][0] < y) a = m + 1; else b = m; } return table[a] ? table[a][1] : 0; };
  const place = () => {
    const p = lit.getPointAtLength(here); diver.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; lit.style.strokeDashoffset = (total - here).toFixed(1);
    let i = -1; for (let k = 0; k < stops.length; k++) if (stops[k].y <= p.y) i = k; if (i !== landed) { landed = i; for (const e of document.querySelectorAll('.lit')) if (e !== lit) e.classList.remove('lit'); if (i >= 0) { diver.classList.remove('click'); void diver.offsetWidth; diver.classList.add('click'); const f = stops[i].part.querySelector('.film,.talk'); if (f && !f.closest('.shelf')) f.classList.add('lit'); } }
  };
  const move = () => { const far = aim - here; if (Math.abs(far) < 0.6) { here = aim; place(); going = 0; return; } here += far * 0.13; place(); going = requestAnimationFrame(move); };
  const follow = () => { if (!on) return; aim = lengthAt(scrollY + innerHeight * 0.6); if (!going) going = requestAnimationFrame(move); };
  let later = 0; const again = () => { clearTimeout(later); later = setTimeout(() => { plan(); if (on) { aim = here = lengthAt(scrollY + innerHeight * 0.6); place(); } }, 160); };
  plan(); if (on) { aim = here = lengthAt(scrollY + innerHeight * 0.6); place(); } addEventListener('scroll', follow, { passive: true }); addEventListener('resize', again); if ('ResizeObserver' in window) new ResizeObserver(again).observe(main);
})();
