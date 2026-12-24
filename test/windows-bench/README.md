# Computer-use tools on Windows, side by side, without a model

A script plays the model: it sends the same jobs to each tool over MCP (stdio) and notes how long every answer took.
Another program, not the tool, decides whether the job was done. No AI model, no key and no account is involved.

| File | What it does |
|---|---|
| `run.js` | the start state, the order, the clock, the log |
| `tools.js` | how each tool is asked, in the way its own documentation calls fast |
| `mcp.js` | a small MCP client; the time runs from the request being written to the whole answer being read |
| `oracle.ps1`, `oracle.js` | the judge: reads Calculator (UI Automation) and Notepad (window text) itself |
| `form.html`, `form-server.js` | the page of the form job; it reports the result text it shows to the script |
| `excluded.ps1`, `excluded.js` | shows why Freefall and OpenSky are left out: they need a model or a desktop app to act |
| `check-pictures.py` | does each returned picture show the display after its click? |
| `summary.py` | the tables |

## The jobs

Before each one Calculator, Notepad and Edge are closed. Then the app of the job is opened by the script, except in "125*8, closed".

1. **Clicks**: 12 single clicks on Calculator keys, each followed by the picture the tool returns. The display changes with every click. The judge reads it after every third.
2. **125*8** in the fewest calls: with Calculator closed (the tool opens it) and open.
3. **1,200 characters** with é, €, 你好 and 🙂 into Notepad. The judge compares every character.
4. **A form in Edge**: text field, list, tick box, radio buttons, button. Right only if the result text on the page is exactly right. Once with the button "Submit" and once with "Ready", because Deepdive waits three seconds before it presses a button like "Submit" so that a person can stop it.

Each tool does each job in the ways listed under `plan` in `tools.js`: the way its documentation recommends, and a second one where that failed or where another way could be faster. A tool is never asked again after an error; reading a page a second time is allowed where a first reading shows only the browser's frame.

A fresh server is started for each tool in each repeat; only one runs at a time, and the tool that goes first changes with every repeat.

## Repeat it

Copy `bench.yml.txt` to `.github/workflows/bench.yml` in a repository that holds this folder as `bench/`, and push to a branch called `bench`: it runs on a GitHub-hosted Windows machine and keeps `out/` as the artifact `bench`.
The versions are pinned at the top of that file; `REPEATS` is how often. `results-run-1.txt` and `results-run-2.txt` are the two runs of 23 December 2026. Then, on any computer with Python and Pillow:

    python3 bench/check-pictures.py <folder of the run>
    python3 bench/summary.py <folder of the run> <folder of another run>

`log.jsonl` has a line for every call (`call`), click (`step`) and job (`end`), all with the tool, the repeat and the place in the order.

Run it only on a machine you can throw away: it closes Edge, Calculator and Notepad and types into them.
