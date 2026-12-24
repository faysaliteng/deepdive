# Letters, digits and short words as 72x72 pictures of their ink: no icons. Fonts for learning and fonts for the test are different ones.
#   python3 -I letters.py <folder of get.mjs> <out folder>
import os, random, sys
from PIL import Image, ImageFont, ImageDraw
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from draw import fit
F = os.path.join(sys.argv[1], 'fonts', ''); rnd = random.Random(2)
learn = {'Roboto': (400, 700), 'OpenSans': (400, 700), 'Lora': (400, 700), 'Montserrat': (400, 700), 'SourceCodePro': (400, 700), 'Oswald': (400, 600), 'NotoArabic': (400,), 'Hind': (None,)}
test = {'Inter': (400, 700), 'Merriweather': (400, 700), 'Ubuntu': (None,), 'Poppins': (None,), 'NotoBengali': (400,)}
latin = [c for c in 'ABCDEFGHIJKLMNOPQRSTUWYZabcdefghijklmnopqrstuwyz0123456789&!§€£¶'] + ['OK', 'Aa', 'EN', 'DE', 'FR', 'No', 'Go', 'on', 'to', 'in', 'of', '12', '24', '99', '10', '3D', 'HD', 'AB', 'abc', 'New', 'Yes', '100', 'PM', 'Tab', 'Fn', 'Esc', 'A1', 'x2', '1x', 'PDF', 'Hi', 'JS', 'UI', 'IT', 'Ln', 'kg', 'TB', '5G']
own = {'NotoArabic': list('ابتجدرسصعفقكلمنهوي'), 'Hind': list('अआकखगचजटडतदनपबमयरलवसह'), 'NotoBengali': list('অআকখগচজটডতদনপবমযরলশসহ')}
n = 0; os.makedirs(sys.argv[2], exist_ok=True)
with open(sys.argv[2] + '/index.tsv', 'w') as t, open(sys.argv[2] + '/masks.bin', 'wb') as b:
    for part, fonts in (('learn', learn), ('test', test)):
        for name, ws in fonts.items():
            for w in ws:
                f = ImageFont.truetype(F + name + '.ttf', 200)
                if w:
                    ax = f.get_variation_axes(); f.set_variation_by_axes([w if b'eight' in a['name'] or a['name'] == b'Weight' else a['default'] for a in ax])
                for s in own.get(name, latin):
                    im = Image.new('L', (1100, 420), 0); ImageDraw.Draw(im).text((60, 60), s, font=f, fill=255); px = fit(im)
                    if px is None: continue
                    t.write(f'{n}\tletters-{part}\t{s}\t{name}{w or ""}\t-\n'); b.write(px); n += 1
print(n, 'letters')
