"""Tables from the raw logs. python3 summary.py <folder of a run> [<folder of a second run> ...]   Prints Markdown."""
import json, math, os, statistics, sys
from collections import defaultdict
runs = sys.argv[1:]; ends = defaultdict(list); steps = defaultdict(list); cold = defaultdict(list); pics = defaultdict(list)
for n, run in enumerate(runs):
    for line in open(os.path.join(run, 'log.jsonl'), encoding='utf8'):
        d = json.loads(line); d['run'] = n
        if d['kind'] == 'end': ends[d['task'], d['tool'], d['variant']].append(d)
        if d['kind'] == 'step': steps[d['tool'], d['variant']].append(d)
        if d['kind'] == 'cold': cold[d['tool']].append(d)
    p = os.path.join(run, 'pictures.jsonl')
    if os.path.exists(p):
        for line in open(p): d = json.loads(line); pics[d['tool'], d['variant']].append(d['shows_the_click'])
def p90(v): v = sorted(v); return v[max(0, math.ceil(0.9 * len(v)) - 1)]           # nearest rank
def ms(v): v = [x for x in v if x is not None]; return f'{statistics.median(v):.0f} | {p90(v):.0f} | {min(v):.0f}–{max(v):.0f}' if v else '– | – | –'
def each(d, key): return ' / '.join(f"{statistics.median([x[key] for x in d if x['run'] == n and x.get(key) is not None] or [float('nan')]):.0f}" for n in range(len(runs)))
print('### Clicks (ms per click)\n\n| Tool, mode | Groups right | Clicks | Pictures after the click | Action answered: median | p90 | range | With picture: median | p90 | range | Median per run |\n|---|---|---|---|---|---|---|---|---|---|---|')
for (tool, v), d in sorted(steps.items()):
    g = [x for x in d if 'right' in x]; p = pics[tool, v]
    print(f"| {tool}, {v} | {sum(x['right'] for x in g)}/{len(g)} | {len(d)} | {sum(p)}/{len(p)} | {ms([x['ms_act'] for x in d])} | {ms([x['ms_with_picture'] for x in d])} | {each(d, 'ms_with_picture')} |")
for task, first, second in (('sum', 'ms', 'ms_answer'), ('text', 'ms', 'ms_answer'), ('form', 'ms_result_on_page', 'ms')):
    title = {'sum': '125*8 (ms from the first call)', 'text': '1,200 characters (ms from the first call)', 'form': 'Form (ms from the first call)'}[task]
    print(f'\n### {title}\n\nTimes of the right runs only.\n\n| Tool, mode | Right | Calls | Until it is really there: median | p90 | range | Until the last answer: median | p90 | range | Median per run |\n|---|---|---|---|---|---|---|---|---|---|')
    for (t, tool, v), d in sorted(ends.items(), key=lambda x: (x[0][0], x[0][2].split(' ')[0] if task != 'text' else '', x[0][1])):
        if t != task: continue
        good = [x for x in d if x['ok']]; calls = sorted({x['calls'] for x in d if 'calls' in x})
        print(f"| {tool}, {v} | {len(good)}/{len(d)} | {'–'.join(map(str, calls[:1] + calls[-1:] if len(calls) > 1 else calls))} | {ms([x.get(first) for x in good])} | {ms([x.get(second) for x in good])} | {each(good, first)} |")
print('\n### Server start and first look (ms)\n\n| Tool | Starts | Server ready: median | p90 | range | First look: median | p90 | range |\n|---|---|---|---|---|---|---|---|')
for tool, d in sorted(cold.items()): print(f"| {tool} | {len(d)} | {ms([x['ms_hello'] for x in d])} | {ms([x['ms_first_look'] for x in d])} |")
print('\n### Not right\n')
for (t, tool, v), d in sorted(ends.items()):
    for n in range(len(runs)):
        bad = [x for x in d if not x['ok'] and x['run'] == n]
        if bad: print(f"- {tool}, {t}, {v}, run {n + 1}: {len(bad)} times, repeats {', '.join(str(x['repeat']) for x in bad)}. The first: " + json.dumps({k: y for k, y in bad[0].items() if k in ('result', 'display', 'characters', 'first_difference', 'got', 'sent', 'errors', 'crash')}, ensure_ascii=False)[:420])
