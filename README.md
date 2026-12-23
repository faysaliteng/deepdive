![Deepdive: lets Claude use the mouse and keyboard of your computer, macOS or Windows](assets/banner.png)

# Deepdive

A computer-use agent for macOS and Windows. It looks at pictures of the screen and works in apps and browsers with real clicks and
keystrokes, within one job. It is the engine behind *Deepdive* in [Akron Code](https://github.com/faysaliteng/akron-code)
and runs without it.

There are two ways to use it: **from Claude** as an MCP server (no API key), or **on its own** with an OpenAI Realtime or
Gemini Live key. Both can be set up in a window: [the Deepdive app](#the-app).

**Status: early.** Both systems are used for real jobs. macOS: by hand on a Mac. Windows: on GitHub's Windows Server 2022 and
2025 machines, where Claude Opus 5.6 did the [jobs shown below](#on-windows), and a scripted run passes 22 of 22 checks. It has not been
tried on a Windows 10 or 11 PC yet. It takes over the real mouse and keyboard while it works, and does one job at a
time. It can make mistakes, so stay at the screen while it runs.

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

**Get it:** [Releases](https://github.com/faysaliteng/deepdive/releases/latest) has an installer for Windows and a disk image for Macs with Apple or Intel chips.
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

- **Tools:** `deepdive_start`, `deepdive_step` (click, drag, type, key, scroll, open, wait, look), `deepdive_steps` (several
  at once), `deepdive_finish`, `deepdive_stop`. One job at a time; a job can move between browsers and apps with `open`.
- **Few calls.** `deepdive_start` can carry the keyboard steps, and with `expect` a job ends by itself once that text is
  on the screen, so a simple job is one call. In a group of clicks, each one first checks that the control under its
  point is still the one that was there at the start of the group, and stops if it is not.
- **What Claude sees:** the whole screen, whichever app is in front, without the host app's own windows. Everything else
  that is visible is in the pictures, and they become part of the conversation with Claude: close what it should not see.
- **Your prompt is the permission.** No question per app or per step. Before it sends, deletes, quits, signs in or runs a
  Terminal line such as `rm` or `sudo`, it stands still for 3 seconds and the sign says what comes; Escape twice stops it.
  Paying still asks, unless your prompt speaks of buying or paying. Password fields, CAPTCHAs and one-time codes are left
  to you, and lines that would wipe a disk or run a remote script are refused.
- These rules read words and labels. They cannot know every button, so watch it when something matters.
- `deepdive mcp --ask` brings back a dialog for each app and each risky step.
- **On the screen** for the whole job: a small sign at the top ("Deepdive is using this Mac" or "this PC", at the end "Deepdive is done")
  and Deepdive's own pointer, which makes a wave where it clicks. Neither is in Claude's pictures, and clicks go through both.
- Nothing is written to disk and no port is opened. On macOS the host app needs Accessibility and Screen Recording.

## How it works on its own

- **Live only.** The screen goes to a realtime model as pictures (a fresh one after every action, and whenever
  something changes); its function calls run the moment they arrive. It needs an **OpenAI Realtime** key (default,
  `gpt-realtime-2.1`) or a **Gemini Live** key. Without one it says so; there is no text-planner fallback.
- **One command vocabulary** as function calls: click, drag, type, key, scroll, open, look, wait, say, ask, done, and
  `do` for several steps in one answer. Each carries the id of the picture it was based on; a command based on a stale picture is refused.
- **Pixel clicks.** A click goes to the picture's pixel position as a real mouse event. It is never moved to an
  accessibility element. With OpenAI, a click first gets an enlarged, gridded cut-out for a second, finer aim.
- **Accessibility is evidence, not aim.** It tells the safety gate what lies under the point, protects password
  fields, checks which app and window are in front, and checks numbers in the final answer against the screen.
- **The prompt is the permission; safety is in code.** A gate decides locally before every click, keystroke and key combo:
  it pauses 3 seconds before sending, deleting, quitting or signing in, asks before paying unless the prompt spoke of it,
  never types into password fields (handover) and refuses destructive shell lines. If the host supplies a judge (a small
  fast model, then the main model), it runs alongside, and its refusal stops the run; a step already made stays made.
  `approvals: 'ask'` asks per app and per risky step instead. A fail-closed audit hook refuses the action when the ledger
  cannot be written.
- **The user owns the input.** Their own mouse or keyboard pauses the agent at once, queued commands are
  dropped, commands based on frames older than that input are refused, and Escape twice stops. Nothing is stored
  except an expiring journal the host may encrypt. Streaming happens only during a task, and the host is told
  when it is on.
- **Measured.** Every command reports three latencies: observation → command, queue wait, execution.

## Run it with just an API key

```bash
export OPENAI_API_KEY=...              # or GEMINI_API_KEY with --backend gemini; read it from your secret store
node bin/deepdive.js see --app Calculator
node bin/deepdive.js run "add 2 and 3" --app Calculator
```

The few questions that remain appear in the terminal. To use a macOS helper built elsewhere, point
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
```

Dependencies: `pngjs` (masking screenshots) and `ws` (the realtime websocket). Node 20 or newer.

## License

The [Akron Code Source-Available License](LICENSE.md): free to use, also at work; no rebranded redistribution. See
[TRADEMARKS.md](TRADEMARKS.md).
