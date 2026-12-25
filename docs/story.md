# How it was made

One person had the idea, said what it has to be like, watched it work and sent it back whenever it was too slow. An AI, Claude, wrote the program and tested it, with a swarm of helpers. This is what it took, counted from the records of the work.

## In numbers

- **7 days** from the first line about it to version 0.11.0, 19 to 25 December 2026.
- **65 hours** of them somebody was at work: the AI, or one of its helpers. Pauses of more than ten minutes are not counted.
- **133 helpers** AI agents with one small task each: look for faults, repair one part, test on Windows, read the rivals. Added up, they worked 66 hours, many at the same time.
- **23,799 steps** commands, clicks, looks at a page, changes to a file. 2,042 of the commands ran tests.
- **538 changes** to the program are in its history, and 1,186 automatic tests watch over them.
- **299 plays of 103 made-up jobs** with a real AI on a real screen. 79 were right at the first try, 98 are right in their last run. The hardest took 18 tries.

The same days also saw work on Akron Code, the program that SwoopDive was first a part of. The hours and steps above contain that; the changes, the tests and the made-up jobs are SwoopDive's alone.

## What took so many tries

- **Speed.** The first versions looked, thought, clicked and looked again, and stood still in between. Now the hands work while the AI still writes, and the next look is on its way before the last step is over. “It is too slow” was said more often than anything else, and it was right each time.
- **Doing less.** A hard part of the work was to teach it when not to act: not to send the mail twice, not to pay without the order, not to answer a stranger who claims to be the boss.
- **The word “yes”.** In one test “do not send it” counted as a yes in some languages. That was found by asking the same question in about sixty of them.
- **A help call that was not made.** On an overloaded computer the emergency mode once did not find the person it was to call. It was found in a test before anybody had that version, and repaired.
- **A link called “Home”.** In the corner of a page, it was taken for the name of a chat, and a right answer was not sent. Small things like that were most of the work.
- **Our own tests.** Several times the program was right and the test was wrong: a calendar without the Friday in question, a drawing program that nobody had opened. We changed those tests and [say which](https://github.com/faysaliteng/swoopdive/blob/main/docs/scenarios.md).

## What it is not

It is not free of faults; no program is. 5 of the 99 jobs in the list were not right in their last run; the list says which and why. The tests are our own, the people in them are made up, and most jobs were played once in their last form. What has not been tried yet stands with each part, on this site and in the [description](https://github.com/faysaliteng/swoopdive#proof).

If something goes wrong on your computer, [tell us](https://github.com/faysaliteng/swoopdive/issues). That is how the next number in this list grows.
