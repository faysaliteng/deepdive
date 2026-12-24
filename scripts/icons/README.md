# The recogniser of icons

Some buttons carry only a picture and tell nobody their name. SwoopDive then says what the picture looks like, always as a guess:

```
button 512,40 (looks like a gear: settings?)
icon 18x18 600,40 (looks like an x: close?)
```

It is a small network of its own (`src/icons.js`, `src/icon-math.js`, `src/icon-model.bin`, 283 KB). It runs on the user's computer without a graphics card, uses no
service, and no picture leaves the computer for it. It knows 344 meanings (`meanings.txt`); what it is not sure of gets no guess.
A guess only ever adds care: a press on something without a name that looks like a bin is judged like a press on "Delete". It never allows a step.

## What it learned from

Seven collections under free licences, in the versions `get.mjs` names: Fluent System Icons, Material Icons and Symbols, Tabler, Bootstrap Icons, Lucide, Phosphor, Simple Icons
(brand signs). Their notices are in `src/icon-model.NOTICES.md`. Letters of free fonts taught it what is no icon. Nothing was taken from Apple's SF Symbols, nor from
the icons of any system or app.

## How good it is

Measured once, after everything was fixed, on four collections it did not learn from: Ionicons, Octicons, Heroicons, Iconoir. Their drawings were put on made-up buttons in
14 to 32 pixels, in many colors, off centre, some with a frame or a badge (`scene.js`), two of each: 4,660 pictures with a known icon, 3,506 without one.
A name is given from 0.85 on; that number was chosen before, on Bootstrap, Lucide and Phosphor, with a network that had not learned from those three.

| | first answer right | named right | named wrong | wrong among 100 names |
|---|---|---|---|---|
| all | 90.6 % | 66.8 % | 0.4 % | 0.6 |
| without brand signs | 90.5 % | 66.5 % | 0.4 % | 0.6 |
| only drawings unlike every learned one (likeness below 0.9) | 85.3 % | 52.9 % | 0.5 % | 1.0 |

| gets a name although it has none in the table | |
|---|---|
| icons with another meaning | 5.0 %, often a fitting one (`motorcycle` → bike, `sleeper-chair` → sofa) |
| letters, digits, short words (fonts it did not learn) | 0.2 % |
| boxes, rings, lines, bits of photos and the like | 0.0 % |

More makers to learn from is what helped most: with four collections instead of seven (and a slightly smaller table), tried on Bootstrap, Lucide and Phosphor, the first answer was right for 82.7 % and 51.0 % were
named right, 1.6 of 100 names being wrong. Simply taking the most similar learned drawing instead of a network was right for 45 % there and could not be made reliable
(3.8 to 12.6 of 100 names wrong).

Time: about half a millisecond for each picture on an Apple M-series processor, once it is worked in; a look at the screen spends at most 60 ms on it, the rest has its turn in the next look, and
what was seen before costs nothing.

On a real screen (Windows Server 2025 in GitHub's CI, Edge, 1024×768; five pages of 60 icons of the same four collections in 16 to 24 pixels): 203 of 300 named right, 3 wrong (1.5 of 100
names), nothing named on a page of text, boxes and colors. A look took about 130 ms there instead of about 110, on a page that has just come up up to about 100 ms more; the names were complete after one to three looks.
On 66 stored pictures of Mac, Windows and web screens 604 different drawings got a name; by eye about 15 of them were wrong.

Seldom or never named: the bus, the train, the medal, two speech bubbles, the unlinked chain, the wine glass, the side bar in some drawings. Known mix-ups on real screens: the
button that makes a Windows window smaller looks like "copy", a speech bubble with three dots like "more".

## Making it again

Needs Python 3 with Pillow, `rsvg-convert`, a C compiler and Node. About 80 MB are fetched. The training takes about a quarter of an hour on one core of an Apple M-series processor.

```sh
cd scripts/icons; W=/some/new/folder
node get.mjs $W/sets
python3 -I names.py $W/sets $W/names.tsv
python3 -I draw.py $W/sets $W/names.tsv $W/set
python3 -I letters.py $W/sets $W/letters
node samples.js $W/set $W/letters --collections fluent,material,tabler,bootstrap,lucide,phosphor,simple,letters-learn --seed 9 --out $W/samples.bin
cc -O3 -ffast-math -o $W/train train.c -framework Accelerate     # elsewhere: -lcblas -lm
$W/train $W/samples.bin $W/weights.bin 345 14 16 32 64            # 345: the meanings and "none of them"
node pack.js $W/weights.bin ../../src/icon-model.bin fluent,material,tabler,bootstrap,lucide,phosphor,simple
node measure.js ../../src/icon-model.bin $W/set $W/letters --known ionicons,octicons,heroicons,iconoir --each 2 --out $W/seen.json
node apart.js ../../src/icon-model.bin $W/seen.json $W/set
```

A new meaning is one more line in `meanings.txt`; then everything from `draw.py` on has to run again. Whoever changes the network after looking at the results of the four test
collections has used them up as a test and needs others.

`test/icons-live.js` tries it in Edge on a real Windows screen (`.github/workflows/icons.yml` runs it).
