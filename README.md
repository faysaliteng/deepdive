![Deepdive: lets Claude use the mouse and keyboard of your computer, macOS or Windows](assets/banner.png)

# Deepdive

**The alternative to ChatGPT Skydive for macOS and Windows that works with the AI you already have.** Say or write what you want.
Deepdive looks at your screen and does it in your apps and browsers, with the real mouse and keyboard, in one go and without questions.

- **Your AI.** Claude Desktop or Claude Code, without an API key. Or your own OpenAI Realtime or Gemini Live key.
- **Fast hands.** A click and the new picture take 0.18 s on a Mac. Up to 20 steps go into one answer. [Measure it yourself](#proof).
- **No questions.** Your prompt is the permission. Before it sends something or deletes it for good, it waits 3 seconds so you can stop it.
- **It checks its own work.** "Done" counts only when the result stands on the screen or the file is there.
- **Yours stays yours.** Passwords are blacked out before a picture leaves the computer. No open port, no telemetry.

We build it to be the best alternative to Skydive there is, and we say only what can be checked: [the proof](#proof), and
[how it compares](#how-it-compares) with Skydive and five free projects, also where they are ahead.
It is the engine behind *Deepdive* in [Akron Code](https://github.com/faysaliteng/akron-code).

**Status: early.** Both systems are used for real jobs. macOS: by hand on a Mac. Windows: on GitHub's Windows Server 2022 and 2025
machines, where every change runs 30 checks in real apps; not yet on a Windows 10 or 11 PC. It takes over the real mouse and
keyboard while it works, one job at a time, and it can make mistakes, so stay at the screen while it runs.

## See it work

### On a Mac

Claude Opus 5.6 does each job below through Deepdive from one prompt, on a real Mac (M4, 24 GB). The clock in the corner is the real time
of the whole job, Claude's thinking included. The Mac was busy with other work (load 100 to 290), so these are not best cases.

**Video: a trailer in DaVinci Resolve.** Six shots cut to four seconds each, music under them, a dissolve on every cut,
zooms, a title, a colour grade on all shots, exported: 250 s from the prompt to the finished file. The clips were in the media
pool already. The first 154 s are shown five times faster (the clock is real); the save dialog is left out, and another app
that came to the front for a moment is blurred.

![DaVinci Resolve: a 24 second trailer is cut, titled and graded](assets/demo-trailer.webp)

The film it made (24 s, 1920×1080, with sound; here small and silent). Footage: NASA, which does not endorse this project.

![The finished trailer: To the Moon](assets/demo-trailer-film.webp)

**Photo: a dull picture graded.** Gain, contrast, saturation, temperature, a vignette, a still saved: 99 s (shown three times faster).

![DaVinci Resolve: a dark photo becomes bright and warm](assets/demo-photo.webp)

**An app, made and tried.** Claude types a tip calculator in VS Code, saves it, opens it in Safari and enters 80 and 15 %:
92.00, after 82 s (shown three times faster).

![VS Code and Safari: a tip calculator is written and used](assets/demo-app.webp)

**Browser: 20 targets in order.** 20 of 20 hit, in 3.3 s of clicking; 11.5 s for the whole job.

![Safari: 20 numbered targets are clicked in order](assets/demo-targets.webp)

**Browser: a shop.** Three things in the cart and a note on the parcel: 16.3 s, in real time (Safari's own start page is blurred).

![Safari: a cart is filled and a note written](assets/demo-shop.webp)

**A long document, finished from one prompt.** Title and seven headings, a misspelt name corrected in 9 places, a new
summary written from the text, page numbers, a table of contents, saved: 127 s. Checked in the saved file.
This one is shown four times faster; its clock is not.

![LibreOffice Writer: a plain report gets styles, a summary, page numbers and a table of contents](assets/demo-report.webp)

**A small edit.** Title bold and centred, a line added at the end: 8.1 s, in real time.

![TextEdit: a title is formatted and a line is added](assets/demo-textedit.webp)

### On Windows

Claude Opus 5.6 does these on a rented Windows Server 2025 machine without a graphics card. Its commands went there and back through GitHub, which takes
several seconds each, so **this clock counts only the time Deepdive worked**, and the waiting between commands is cut out. It cannot be compared
with the Mac's clock above. The film and the house are second tries: in the first, a recording was lost and two shapes were drawn in the wrong order.

**Video: a short film in Kdenlive.** Four clips brought in, each trimmed at both ends, a dissolve on every cut, played and rendered: 53 s in ten commands.

![Kdenlive: four clips are trimmed, joined with dissolves and rendered](assets/demo-win-film.webp)

The film it made (11 s, 1280×720; here small). Footage: NASA, which does not endorse this project.

![The finished film: Orion, the Moon, the Earth at night](assets/demo-win-film-result.webp)

**A long document in LibreOffice.** A title and eight headings, a misspelt name corrected in 9 places, a new summary, page numbers, a table of contents, saved: 68 s.
Checked in the saved file.

![LibreOffice Writer on Windows: a plain report is finished](assets/demo-win-report.webp)

**An app, made and tried.** A tip calculator typed in VS Code (18 lines in 6 s), saved, opened in Edge, 80 and 15 % entered: 92.00, after 19 s.

![VS Code and Edge: a tip calculator is written and used](assets/demo-win-app.webp)

**A picture in Paint.** Drawn in 4.9 s, coloured in 3.7 s, then saved.

![Paint: a house is drawn and coloured](assets/demo-win-paint.webp)

**Browser: 20 targets.** 20 of 20 hit in 1.9 s of clicking.

![Edge: 20 numbered targets are clicked](assets/demo-win-targets.webp)

**Browser: a shop.** Three things in the cart and a note on the parcel: 4.3 s.

![Edge: a cart is filled and a note written](assets/demo-win-shop.webp)

## Proof

**Deepdive's own speed**, without the thinking time of any AI. Each time runs from the request to the answer with the new picture:

| Median | Mac (M4) | Windows Server 2022 | Windows Server 2025 |
| --- | --- | --- | --- |
| One click | 0.18 s | 0.34 s | 0.36 s |
| Several clicks in one call | four in 0.40 s | six in 1.05 s | six in 0.87 s |
| Text | about 500 characters in 0.9 s (TextEdit) | 1,286 characters in 0.6 s (Notepad) | 1,286 characters in 0.6 s (Notepad) |
| A whole sum in Calculator: opened, typed, result checked | – | 1.14 s | 1.15 s |

The Windows numbers are from [run 51300598752](https://github.com/faysaliteng/deepdive/actions/runs/51300598752) on GitHub's machines, which have no graphics card; anyone
can read its log, and every change to Deepdive is measured there again. For your own computer: `npm run speed` (it uses your mouse for about 20 seconds and prints fastest and slowest too).

**A whole job with the AI:** "work out 63 times 27 in Calculator" took 4.7 s from the prompt to the checked result with Claude Haiku 5.5, 5.6 s with Claude Sonnet,
on a Mac with a Claude plan and no API key. Try it: `node bin/deepdive.js run "work out 63 times 27 in Calculator" --model haiku` (from a terminal, add about 3 s until Claude Code has started).

**It works on Windows:** [every change](https://github.com/faysaliteng/deepdive/actions/workflows/windows.yml) goes through 30 checks with Calculator, Notepad, Edge and a terminal on both systems, with pictures.

**Long jobs:** [the films above](#see-it-work), with a real clock in the corner.

The whole jobs are single runs, not averages. **Not proven yet:** it has never run on a Windows 10 or 11 PC, and there is no large test over many tasks yet, such as OSWorld.

## How it compares

As of 23 December 2026. What stands here about others comes from their own pages or from reading their code; "–" means that we did not find it.
Something wrong or out of date? Open an issue and we correct it.

### With ChatGPT Skydive

| | ChatGPT Skydive | Deepdive |
| --- | --- | --- |
| Systems | macOS 26 or later; Windows [since 18 December](https://openai.com/index/meet-skydive/) | macOS and Windows |
| AI | OpenAI's own model | Claude, OpenAI Realtime or Gemini Live |
| Price | part of ChatGPT Pro and Business Premium: 5 to 25 hours a week, depending on the plan, then credits | free; you pay for the AI you use, for example your Claude plan |
| How fast the AI answers | about 0.28 s, 0.18 s in the "Fastest" tier ([third-party figures](https://tokenstrom.com/posts/skydive-for-free-the-open-source-clones-compared-and-where-local-hits/)) | 1 to 3 s with Claude, for up to 20 steps at once |
| Whole small job | – | 63 × 27 in Calculator: 4.7 s from the prompt to the checked result (Claude Haiku 5.5) |
| Questions on the way | a short pause before it sends or deletes for good | the same: 3 seconds, Escape twice stops it |
| You take the mouse | it lets go | it lets go, and goes on from a new picture |
| Use from other AI programs | – | yes, as an MCP server |
| Source code | closed | here, to read and change |

**Where Skydive is ahead: the AI.** OpenAI runs a model made for this on its own machines, and it answers several times faster than any model we can
connect. Deepdive makes up for part of that: it sends many steps at once, clicks by name without looking first, and ends a job by itself.
For work with many small looks, such as a game, Skydive is faster.

### With other free projects

| | Deepdive | [OpenSky](https://github.com/saadkamal/opensky) | [Freefall](https://github.com/walidboulanouar/freefall) | [Cua Driver](https://github.com/trycua/cua) | [localdive](https://github.com/EschatiaLabs/localdive) | [Stormrider](https://github.com/makersradar/stormrider-mcp) |
| --- | --- | --- | --- | --- | --- | --- |
| Systems | macOS, Windows | macOS, Windows, Linux | macOS; Windows and Linux as preview | macOS, Windows, Linux | macOS, Windows, Linux | Windows |
| Works from Claude, without an API key | yes, over MCP | – | over MCP | over MCP | over MCP | over MCP |
| A plan instead of a key, without another program | Claude, through Claude Code | ChatGPT, through Codex | ChatGPT, through Codex, in part | – | – | – |
| Steps in one answer | 20 | 8 | 6 | 64 | 1 | 40 |
| Who says "done" | the screen and the files | the AI | a second AI call | a check per step | refused if no step had an effect | a check per step |
| Password fields | blacked out; you type them | told to the AI in words | blacked out | blanked on Windows | asks before typing into one | masked |
| Before sending, paying, deleting | rules in code, about 10 languages | asks | asks | – | rules in code, several languages | asks, by the button's label |
| "Show me how", without clicking | yes | points | yes | – | yes | – |
| Open port on your computer | none | local, with a secret path | local | none unless you want it | none unless you want it | local, with a token |
| Licence | [source-available](LICENSE.md) | MIT | MIT | MIT | Apache 2.0 | MIT |

**Where they are ahead:** OpenSky has Linux and signed updates. Freefall has published 90 real runs with three models. Cua Driver can work in a
window in the background, without your mouse. localdive runs on your own computer, with no cloud at all. All of them have a freer licence.

**Speed against them** is being measured on the same machine with the same jobs. The numbers will stand here, also where Deepdive is slower.

## The app

![The Deepdive app: a job in plain words on the left, a key being added on the right](assets/app.png)

- **AI and keys.** Paste an OpenAI or Google key. The app sees whose it is, tries it (no picture and no text is sent), and
  keeps it encrypted: in the Keychain's protection on a Mac, in Windows' own on a PC. A key that fails never replaces one that works.
- **Claude.** One button adds Deepdive to Claude Desktop and keeps a copy of Claude's old settings file; for Claude Code there is a line to copy. No key needed.
- **Access.** Shows which permission is missing and opens the right page. *Check my computer* tries each part and says what works.
- **Job.** Write what should happen, watch each step, stop it, or tell it something while it works. Save a job to start it again with one click.
- **The small bar.** Command+Shift+Space (Ctrl+Shift+Space on Windows) opens it over any app. You can choose other keys.
- **Without a key.** Simple commands run on their own: `open Calculator, type 12*34, press return`, `scroll down`, `press page down`.
- **History and settings.** Your last 50 jobs, encrypted, or no history at all; when it asks; pace; opening at sign-in.

**Get it:** the app is at version 0.6.0; "show me how" and Claude without an API key inside the app come with 0.7.0 and work from this folder today. [Releases](https://github.com/faysaliteng/deepdive/releases/latest) has an installer for Windows and a disk image for Macs with Apple or Intel chips.
They are not signed with a certificate from Apple or Microsoft yet, so both systems warn at the first start: on a Mac, open *System Settings > Privacy & Security*
and choose *Open Anyway*; on Windows, choose *More info*, then *Run anyway*. If you would rather not, start it from this folder, after [Install](#install):

```bash
npm run app
```

## Install

You need Node 20 or newer. On macOS also the Xcode Command Line Tools (`xcode-select --install`). Windows needs nothing more:
its own PowerShell compiles the helper when Deepdive starts, so skip `npm run build:helper`.

```bash
git clone https://github.com/faysaliteng/deepdive.git
cd deepdive
npm install
npm run build:helper
```

Then add it to Claude Code:

```bash
claude mcp add --scope user deepdive -- node "$PWD/bin/deepdive.js" mcp
```

In Windows PowerShell, write `"$PWD\bin\deepdive.js"` for the path.

On macOS, the app that starts it (Claude, or your terminal) must be allowed under *System Settings → Privacy & Security →
Accessibility* and *Screen Recording*.

## Use it from Claude (MCP)

`deepdive mcp` is an MCP server on stdin/stdout. Claude looks at each picture and gives the next step itself, so no
API key is needed. This is one picture per step, not the live stream described below.

- **Tools:** `deepdive_start`, `deepdive_step` (click, drag, type, key, scroll, open, wait, look, point), `deepdive_steps` (up to 20
  at once), `deepdive_finish`, `deepdive_stop`. One job at a time; a job can move between browsers and apps with `open`.
- **By name.** A click can name its control ("Save") instead of giving a point; it is then found by what is written on it, also in a
  menu that is just opening. `wait` waits for a text to come or to go, and `look` with a point enlarges small print.
- **"The browser"** is the one you have set as your default.
- **"Show me how".** Ask to be shown, and Deepdive clicks nothing: its pointer goes to each thing with a few words, and waits until you did it.
- **Few calls.** `deepdive_start` can carry the keyboard steps, and with `expect` a job ends by itself once that text is
  on the screen, so a simple job is one call. In a group of clicks, each one first checks that the control under its
  point is still the one that was there at the start of the group, and stops if it is not.
- **What Claude sees:** the whole screen, whichever app is in front, without the host app's own windows. Everything else
  that is visible is in the pictures, and they become part of the conversation with Claude: close what it should not see.
- **Your prompt is the permission.** Nobody is asked anything on the way. Before it sends something, deletes it for good, quits an app you did not
  speak of, or runs a line such as `rm` or `sudo`, it stands still for 3 seconds and the sign says what comes; Escape twice stops it.
  It pays only when your prompt speaks of buying or paying, after the same pause. Lines that would wipe a disk or run a remote script are refused.
- **Your part stays yours.** Passwords, one-time codes, card numbers and "I'm not a robot" checks: it goes to the field, says "Your turn", and
  carries on by itself when you are done. It does not solve such checks and holds no wallet or passwords.
- These rules read words and labels. They cannot know every button, so watch it when something matters.
- `deepdive mcp --ask` brings back a dialog for each app and each risky step.
- **On the screen** for the whole job: a small sign at the top ("Deepdive is using this Mac" or "this PC", at the end "Deepdive is done")
  and Deepdive's own pointer, which makes a wave where it clicks. Neither is in Claude's pictures, and clicks go through both.
- Nothing is written to disk and no port is opened. On macOS the host app needs Accessibility and Screen Recording.

## How it works on its own

- **With a live model.** The screen goes to a realtime model as pictures (a fresh one after every action, and whenever
  something changes); its function calls run the moment they arrive. That needs an **OpenAI Realtime** key (`gpt-realtime-2.1`)
  or a **Gemini Live** key.
- **With Claude Code, no key.** If it is installed and signed in, it gives the steps through the tools above and nothing else: no shell, no files,
  none of your settings, hooks or other servers. Your task is on no command line.
- **One command vocabulary** as function calls: click, drag, type, key, scroll, open, look, wait, say, ask, done, and
  `do` for several steps in one answer. Each carries the id of the picture it was based on; a command based on a stale picture is refused.
- **Pixel clicks.** A click goes to the picture's pixel position as a real mouse event. It is never moved to an
  accessibility element. With OpenAI, a click first gets an enlarged, gridded cut-out for a second, finer aim.
- **Accessibility is evidence, not aim.** It tells the safety gate what lies under the point, protects password
  fields, checks which app and window are in front, and checks numbers in the final answer against the screen.
- **The prompt is the permission; safety is in code.** A gate decides locally before every click, keystroke and key combo:
  it pauses 3 seconds before sending or deleting for good, pays only if the prompt spoke of it,
  never types into password fields (handover) and refuses destructive shell lines. If the host supplies a judge (a small
  fast model, then the main model), it runs alongside, and its refusal stops the run; a step already made stays made.
  `approvals: 'ask'` asks per app and per risky step instead. A fail-closed audit hook refuses the action when the ledger
  cannot be written.
- **The user owns the input.** Their own mouse or keyboard pauses the agent at once, queued commands are
  dropped, commands based on frames older than that input are refused, and Escape twice stops. Nothing is stored
  except an expiring journal the host may encrypt. Streaming happens only during a task, and the host is told
  when it is on.
- **Measured.** Every command reports three latencies: observation → command, queue wait, execution.

## Run it from a terminal

```bash
node bin/deepdive.js run "open the browser and go to example.com"      # Claude Code, installed and signed in: no key
node bin/deepdive.js run "add 2 and 3 in Calculator" --model haiku     # haiku is the fastest, sonnet the default, opus the strongest
export OPENAI_API_KEY=...              # or GEMINI_API_KEY with --backend gemini; read it from your secret store
node bin/deepdive.js run "add 2 and 3" --app Calculator
node bin/deepdive.js see --app Calculator                              # what it reads there, no AI
```

To use a macOS helper built elsewhere, point
`AKRON_COMPUTER_HELPER` at it. A Windows program that runs as administrator does not take clicks from one that does not.

## The provider interface

A provider is a plain object; six adapters ship in `providers/`, and a host can hand in its own.

```js
provider = {
  id, kind, model,
  complete({ messages, tools, maxTokens, temperature, signal, onDelta })
    → { text, toolCalls: [{ id, name, args }], usage, ms, model, finish },
  warm?()                      // one tiny request, to open the connection while the user types
  realtime?: { available(), open({ instructions, tools, onEvent }) → session }   // required to run a task
}
```

Messages are in the OpenAI chat shape (`content` a string or parts of `text` / `image_url` data URLs); tools are
`{ name, description, parameters }` JSON-schema functions. A realtime `session` has `sendFrame(jpegBase64,
{ frameId, capturedAt })`, `sendText`, `sendAudio`, `commitAudio`, `sendToolResult`, `respond`, `interrupt`,
`close`, and reports `ready | text | toolCall | turnDone | interrupted | error | closed` events.

| kind | adapter | notes |
| --- | --- | --- |
| `anthropic` | `createAnthropic({ apiKey, model })` | Messages API, streamed, tools and images |
| `openai` | `createOpenAI({ apiKey, model, realtimeModel })` | chat completions + Realtime websocket |
| `gemini` | `createGemini({ apiKey, model, liveModel })` | generateContent SSE + Live API websocket |
| `openai-compatible` | `createOpenAICompatible({ baseUrl, apiKey, model })` | any server with `/chat/completions` |
| `ollama` | `createOllama({ model, baseUrl })` | a local server, no key |
| `akron-tiny` | `createAkronTiny({ tiny })` | a host's small model as the fast tier |

`createProvider(spec)` picks by `kind`; `providerFromEnv()` reads the variables above. No key is ever stored by
this package: hosts pass keys in at run time.

## Use it from a host

```js
const { createAgent, createProvider } = require('akron-deepdive');
const agent = createAgent({
  provider, fastProvider,                 // the main model and an optional fast tier
  browser,                                // optional: a DOM adapter for a web surface
  journalDir, grantsFile, cipher,         // storage under the host's data folder; optional line cipher
  confirm, requestGrant,                  // the approval and per-app grant cards (async → boolean)
  audit,                                  // a ledger; throwing refuses the action
  hud, emit, openApp, capture, speak,     // overlay, events, app launcher, screenshots, speech
  realtime, excludeBundle,                // a host-supplied live session factory; the host's own windows stay out of the capture
});
await agent.warm({ app: 'Calculator' });  // while the user is still typing
const out = await agent.run({ task, app, speed: 'balanced', mode: 'background', });
agent.stop(); agent.steer('use the second result'); agent.interrupt(); agent.status();
```

`run` resolves with `{ status: done | asked | stopped | denied | handover | failed | max_turns, message, actions,
ms, timing: { obsToCmdMs, queueMs, execMs, … } }` and `emit` receives every event along the way
(`started`, `turn`, `frame`, `action`, `nack`, `confirm`, `confirm_pill`, `paused`, `resumed`, `say`, `live`,
`judged`, `warm`, `ended`).

## Layout

```
index.js            createAgent and the public surface
providers/          the provider interface, six adapters, the realtime transport
src/                perception (ax-snapshot, grounding, perceive, watch, web), the live loop (live-loop),
                    chat-model helpers (planner, model, loop; not used by a run), safety (gate, judge, grants), input (monitor, native*), journal, voice
src/mcp.js          the MCP server for Claude (with caller-session, dialog and badge)
src/claude-driver.js  jobs through the Claude Code of this computer
scripts/speed.js    the speed test: npm run speed
assets/             the logo (svg, png), the banner and the demos; colours #1ACCB8 to #082E6B
native/             the macOS helper (Swift), the Windows helper (C#, compiled on the spot), and an unfinished Linux AT-SPI helper
bin/deepdive.js     the CLI demo
app/                the window and the small bar (Electron); it only calls the package above
test/               runs with `npm test`; the one test that needs a live server skips without its variables
```

## Development

```bash
npm test                              # every test, no network, no real home folder touched
DEEPDIVE_LIVE_BASE_URL=… DEEPDIVE_LIVE_API_KEY=… DEEPDIVE_LIVE_MODELS=a,b npm test   # plus the live smoke test
npm run speed                         # how fast it is on this machine; uses the mouse for about 20 seconds
node test/windows-live.js pictures    # Windows only: 30 checks in real apps
```

Dependencies: `pngjs` (masking screenshots) and `ws` (the realtime websocket). Node 20 or newer.

## License

The [Akron Code Source-Available License](LICENSE.md): free to use, also at work; no rebranded redistribution. See
[TRADEMARKS.md](TRADEMARKS.md).
