# Draws the icons of the collections as 72x72 pictures of their ink: masks.bin, and what each one is: index.tsv. Needs Pillow and rsvg-convert.
#   python3 -I draw.py <folder of get.mjs> <names.tsv> <out folder>
import collections, concurrent.futures, io, os, random, re, subprocess, sys
from PIL import Image, ImageFont, ImageDraw
I = os.path.join(sys.argv[1], ''); N = 72
shut = set()
def table(path):
    out = {}; info = {}; brands = False; shut.clear()
    for l in open(path):
        l = l.strip()
        if l == '#brands': brands = True
        if not l or l[0] == '#': continue
        i, looks, means, ns = [x.strip() for x in l.split('|')]; no = {x[1:] for x in ns.split() if x[0] == '!'}; info[i] = (looks, means, brands); shut.update(no)
        for n in ns.split():
            if n[0] == '!': continue
            cols = [n.split(':')[0]] if ':' in n else ['fluent', 'material', 'tabler', 'bootstrap', 'lucide', 'phosphor', 'ionicons', 'octicons', 'heroicons', 'iconoir'] + (['simple'] if brands else [])
            for c in cols:
                n1 = n.split(':')[-1]
                if f'{c}:{n1}' not in no: out.setdefault((c, n1), i)
    return out, info
fonts = {}
def glyph(src):
    k = src.split(':')
    if (k[1], k[3] if k[0] == 'var' else '') not in fonts:
        f = ImageFont.truetype(I + k[1], N * 4)
        if k[0] == 'var':
            ax = f.get_variation_axes(); v = []
            for a in ax:
                n = a['name'].decode() if isinstance(a['name'], bytes) else str(a['name'])
                v.append(int(k[3]) if 'ill' in n or n == 'FILL' else a['default'] if a['default'] is not None else a['minimum'])
            f.set_variation_by_axes(v)
        fonts[k[1], k[3] if k[0] == 'var' else ''] = f
    f = fonts[k[1], k[3] if k[0] == 'var' else '']; ch = chr(int(k[2])); im = Image.new('L', (N * 6, N * 6), 0); ImageDraw.Draw(im).text((N, N), ch, font=f, fill=255, anchor='lt')
    return im
def svg(src):
    r = subprocess.run(['rsvg-convert', '-w', str(N * 3), '-h', str(N * 3), '-a', I + src[4:]], capture_output=True, timeout=20)
    if r.returncode: return None
    return Image.open(io.BytesIO(r.stdout)).convert('RGBA').getchannel('A')
def fit(im): # the ink fills the picture up to its edge, its proportions stay
    if im is None: return None
    b = im.point(lambda v: 255 if v > 40 else 0).getbbox()
    if not b: return None
    im = im.crop(b); k = N / max(im.size); w, h = max(1, round(im.width * k)), max(1, round(im.height * k)); o = Image.new('L', (N, N), 0); o.paste(im.resize((w, h), Image.BOX if k < 1 else Image.BICUBIC), ((N - w) // 2, (N - h) // 2)); return o.tobytes()
def draw(r):
    try: return fit(svg(r[3]) if r[3].startswith('svg:') else glyph(r[3]))
    except Exception as e: return None
if __name__ == '__main__':
    out = sys.argv[3]; os.makedirs(out, exist_ok=True); names, info = table(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'meanings.txt')); rnd = random.Random(5); rows = [l.rstrip('\n').split('\t') for l in open(sys.argv[2])]
    words = {w for (c, n) in names for w in n.split('-') if len(w) > 2}; mine = []; other = collections.defaultdict(list)
    for r in rows:
        m = names.get((r[0], r[1]))
        if m and f'{r[0]}:{r[1]}/{r[2]}' in shut: continue
        if m: mine.append((r, m))
        elif not any(w in words for w in re.split(r'-', r[1])) or (r[0] == 'simple'): other[r[0], r[1]].append(r)
    by = collections.defaultdict(list)
    for (c, n), l in other.items(): by[c].append(l)
    for c, l in sorted(by.items()):
        rnd.shuffle(l); most = 900 if c in ('fluent', 'material', 'tabler', 'simple') else 300
        for g in l[:most]: rnd.shuffle(g); mine += [(r, '-') for r in g[:2]]
    seen = set(); n = 0
    with open(out + '/index.tsv', 'w') as t, open(out + '/masks.bin', 'wb') as b, concurrent.futures.ThreadPoolExecutor(2) as pool:
        fontrows = [x for x in mine if not x[0][3].startswith('svg:')]; svgrows = [x for x in mine if x[0][3].startswith('svg:')]
        for (r, m), px in list(zip(fontrows, map(draw, [x[0] for x in fontrows]))) + list(zip(svgrows, pool.map(draw, [x[0] for x in svgrows]))):
            if px is None: print('no picture', r); continue
            if (r[0], px) in seen: continue # the same drawing under two names
            seen.add((r[0], px)); t.write(f'{n}\t{r[0]}\t{r[1]}\t{r[2]}\t{m}\n'); b.write(px); n += 1
    print(n, 'drawings')
