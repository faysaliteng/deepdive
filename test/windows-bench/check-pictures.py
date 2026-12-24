"""Does each picture show the display after its click? python3 check-pictures.py <folder of one run>   (needs Pillow)
Every click changes the display, so the display cut out of each picture has to match the other pictures of the same number
and differ from the number before. Writes pictures.jsonl and sheet.png (first repeat, for the eye) into the folder."""
import json, os, statistics, sys
from collections import defaultdict
from PIL import Image, ImageChops, ImageStat
run = sys.argv[1]; layout = {}; cuts = defaultdict(dict); rows = []
def cut(name, tool, box, win):
    im = Image.open(os.path.join(run, 'pictures', name)).convert('L')
    if tool == 'cua': k = 1; x, y = box['x'] - (win[0] + 7), box['y'] - win[1]          # the window without its unseen 7-pixel edge
    else: k = im.width / 1920; x, y = box['x'] * k, box['y'] * k                          # the whole screen
    c = im.crop((round(x), round(y), round(x + box['w'] * k), round(y + box['h'] * k))); return c.resize((167, 28))
far = lambda a, b: ImageStat.Stat(ImageChops.difference(a, b)).mean[0]
for line in open(os.path.join(run, 'log.jsonl'), encoding='utf8'):
    d = json.loads(line)
    if d.get('task') != 'clicks': continue
    key = (d['tool'], d['variant'], d['repeat'])
    if d['kind'] == 'layout': layout[key] = d
    if d['kind'] == 'step' and d['picture']: cuts[key][d['step']] = (d['should_show'], cut(d['picture'], d['tool'], layout[key]['display'], layout[key]['window']))
for key, steps in cuts.items():
    others = defaultdict(list)
    for k2, s2 in cuts.items():
        if k2[:2] == key[:2]:
            for n, (shows, c) in s2.items(): others[shows].append(((k2[2], n), c))
    for n, (shows, c) in sorted(steps.items()):
        before = steps[n - 1][0] if n - 1 in steps else '0'
        dist = lambda v: statistics.median([far(c, o) for who, o in others[v] if who != (key[2], n)] or [999])
        a, b = dist(shows), dist(before); rows.append(dict(tool=key[0], variant=key[1], repeat=key[2], step=n, should_show=shows, to_same_number=round(a, 2), to_number_before=round(b, 2), shows_the_click=a < b))
with open(os.path.join(run, 'pictures.jsonl'), 'w') as f: f.writelines(json.dumps(r) + '\n' for r in rows)
total = defaultdict(lambda: [0, 0])
for r in rows: t = total[f"{r['tool']} {r['variant']}"]; t[0] += r['shows_the_click']; t[1] += 1
for k, (good, n) in total.items(): print(f'{k}: {good} of {n} pictures show the display after the click')
first = [k for k in cuts if k[2] == 1]; sheet = Image.new('L', (12 * 170, 32 * len(first)), 128)
for i, k in enumerate(first):
    for n, (_, c) in cuts[k].items(): sheet.paste(c, ((n - 1) * 170, i * 32))
sheet.save(os.path.join(run, 'sheet.png'))
