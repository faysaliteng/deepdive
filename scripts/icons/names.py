# Every drawing of every collection under one plain name: collection, name, style, source.
#   python3 -I names.py <folder of get.mjs> <names.tsv>
import json, os, re, sys
I = os.path.join(sys.argv[1], '')
def rows():
    # Fluent: a font, several sizes drawn apart
    for style in ('Regular', 'Filled'):
        for k, cp in json.load(open(I + f'fluent/FluentSystemIcons-{style}.json')).items():
            m = re.match(r'ic_fluent_(.+)_(\d+)_(regular|filled)$', k)
            if m: yield 'fluent', m[1].replace('_', '-'), f'{style.lower()}{m[2]}', f'font:fluent/FluentSystemIcons-{style}.ttf:{cp}'
    for f, st in (('MaterialIcons-Regular.ttf', 'filled'), ('MaterialIconsOutlined-Regular.otf', 'outlined'), ('MaterialIconsRound-Regular.otf', 'round'), ('MaterialIconsSharp-Regular.otf', 'sharp')):
        for l in open(I + 'material/' + re.sub(r'\..*', '.codepoints', f)):
            n, cp = l.split(); yield 'material', n.replace('_', '-'), st, f'font:material/{f}:{int(cp, 16)}'
    for st in ('Outlined', 'Rounded', 'Sharp'):
        for l in open(I + f'material/MaterialSymbols{st}.codepoints'):
            n, cp = l.split()
            for fill in (0, 1): yield 'material', n.replace('_', '-'), f'symbols-{st.lower()}-{"fill" if fill else "line"}', f'var:material/MaterialSymbols{st}.ttf:{int(cp, 16)}:{fill}'
    def svgs(d):
        for r, _, fs in os.walk(I + d):
            for f in sorted(fs):
                if f.endswith('.svg'): yield os.path.relpath(os.path.join(r, f), I), f[:-4]
    for p, n in svgs('tabler/package/icons'): yield 'tabler', n, 'filled' if '/filled/' in p else 'outline', 'svg:' + p
    for p, n in svgs('bootstrap/package/icons'): yield 'bootstrap', re.sub(r'-fill$', '', n), 'fill' if n.endswith('-fill') else 'line', 'svg:' + p
    for p, n in svgs('lucide/package/icons'): yield 'lucide', n, 'line', 'svg:' + p
    for st in ('regular', 'bold', 'fill', 'light'):
        for p, n in svgs(f'phosphor/package/assets/{st}'): yield 'phosphor', n if st == 'regular' else re.sub(f'-{st}$', '', n), st, 'svg:' + p
    for p, n in svgs('simple/package/icons'): yield 'simple', n, 'fill', 'svg:' + p
    for p, n in svgs('ionicons/package/dist/svg'):
        m = re.match(r'(.*?)(?:-(outline|sharp))?$', n); yield 'ionicons', m[1], m[2] or 'fill', 'svg:' + p
    for p, n in svgs('octicons/package/build/svg'):
        m = re.match(r'(.*?)(-fill)?-(\d+)$', n)
        if m: yield 'octicons', m[1], f'{"fill" if m[2] else "line"}{m[3]}', 'svg:' + p
    for s, st in (('16/solid', 'solid16'), ('20/solid', 'solid20'), ('24/outline', 'outline24'), ('24/solid', 'solid24')):
        for p, n in svgs('heroicons/package/' + s): yield 'heroicons', n, st, 'svg:' + p
    for st in ('regular', 'solid'):
        for p, n in svgs('iconoir/package/icons/' + st): yield 'iconoir', n, st, 'svg:' + p
if __name__ == '__main__':
    seen = {}
    with open(sys.argv[2], 'w') as o:
        for r in rows(): o.write('\t'.join(r) + '\n'); seen.setdefault(r[0], [set(), 0]); seen[r[0]][0].add(r[1]); seen[r[0]][1] += 1
    for k, (s, n) in seen.items(): print(k, len(s), 'names', n, 'drawings')
