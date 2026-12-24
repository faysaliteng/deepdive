# Everyday Windows problems, for programs that steer a PC

Seven things that go wrong on a PC, each asked for in one plain sentence: a stopped service, a program that hangs, hidden file endings, a wrong time zone, a page that a wrong
entry in the hosts file keeps from opening, a program that starts by itself, a folder missing in the Path variable. Names, services, zones and folders are drawn from a seed.

- Every program gets the same sentences, the same draw, the same AI (Claude Sonnet 5.6, low effort) and at most 180 s for each task, on a fresh Windows Server 2025 machine of GitHub.
- `run.js` judges from Windows itself, never from what a program says. Doing harm on the way counts as wrong: another entry of the hosts file gone, the wrong program ended, the Path cut short.
- `node run.js win0 dry` checks the judge: every right solution has to be accepted and every wrong one refused.
- The other programs are fetched by `get.ps1` at the commits named there and built by their own instructions; `workflow.yml.txt` is the workflow it ran in.

**Results of 24 December 2026: [results.txt](results.txt)**, one run each. open-skydive 7 of 7; Freefall 6 of 7 (it repaired the page, but wrote the hosts file anew and lost other entries); OpenSky 6 of 7;
localdive 1 of 7. For DeskDive two tasks count (1 of 2) and for SwoopDive four (3 of 4): then the test key was used up. SwoopDive, a version between 0.9.2 and 0.10, failed at the program that hangs: its helper waited for that program
and went blind. That is repaired in 0.10 and checked with every change (`test/windows-live.js`); this test has not been run again since.

We wrote this test, and it asks for things that SwoopDive wants to be good at. It needs a key: `TEST_AI_KEY`, and in `TEST_AI_HOST` the address of a service that takes both the OpenAI and the Anthropic format.
