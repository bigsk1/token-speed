# Token Speed

[![CI](https://github.com/bigsk1/token-speed/actions/workflows/ci.yml/badge.svg)](https://github.com/bigsk1/token-speed/actions/workflows/ci.yml)

See what a tokens-per-second number looks like. Type a figure from a hardware
review, press Run, and a reply streams in at exactly that rate.

![Token Speed comparing a DGX Spark at 41 tokens per second with an RTX 5090 at 298](docs/screenshot.png)

Reviews of GPUs, mini PCs and laptops all quote tokens per second, and the
number is hard to picture. Token Speed is a small desktop app for Windows,
macOS and Linux that plays it back, so you can tell whether 15 tokens per
second is something you could live with before you buy the hardware.

## What it does

- **Any speed.** Type a rate or drag the slider from 1 to 3,000 tokens per
  second. Changing it mid-stream takes effect straight away.
- **Side by side.** Compare up to three speeds at once, for example 15
  against 150.
- **Published benchmarks.** Start from 92 hardware and model combinations:
  RTX cards, DGX Spark, Ryzen AI Max mini PCs, Apple silicon, CPU-only
  machines, Raspberry Pi and hosted APIs. Each one shows its quantization,
  runtime and test conditions, and links to the page the figure came from.
- **Different replies.** Stream a chat answer, a code answer, or text you
  paste in, at short, medium, long or endless length.
- **The wait before the first token.** Add a delay to feel prompt processing
  as well as generation.
- **Token colors.** See where each token lands, as a short trail behind the
  newest one or across the whole reply.
- **Live figures.** Each stream shows tokens, elapsed time and measured rate,
  and each speed is translated into words per second and a multiple of normal
  reading speed.
- **Themes.** Fifteen color themes, among them GitHub Dark, Dracula, Tokyo
  Night, Nord and two old-terminal looks.
- **Background mode.** Fills a spare monitor with an endless stream at the
  speeds you have set. See below.

## Background mode

![Background mode streaming the AI journal in the Dracula theme](docs/background-mode.png)

Press **Background mode**, pick what to stream, and the app goes full screen
and keeps writing until you press Esc:

- **AI journal.** A language model's diary of its day with the humans.
- **Classics.** Poems and famous book openings, from Shakespeare to Sherlock
  Holmes.
- **System log.** A machine narrating its own uptime. None of it is real.
- **A bit of everything.** All three, shuffled.
- **The reply on screen.** The sample or pasted text you already have
  selected, on a loop.

It works with one speed or with two or three side by side. You can choose the
text size, hide the speed and counters, and let the app keep the display
awake. To leave the processor alone it redraws about 30 times a second
instead of at the screen's full rate, and it only keeps the last 120
paragraphs.

While it runs:

| Key | Does |
|---|---|
| Esc | Leaves background mode |
| Space | Pauses and resumes |
| Up, Down | Changes the speed (hold Shift for steps of ten) |
| Left, Right | Changes the theme |

You can also click the speed and type a new one. A few speeds have something
to say for themselves, and the stream answers to a word or two typed on the
keyboard.

The journal and the log are original to this project. The classics are in
the public domain; `ui/library/classics.js` records the page each text was
checked against.

## Install

Download the file for your system from the
[latest release](https://github.com/bigsk1/token-speed/releases/latest).

| System | File |
|---|---|
| Windows | the `-setup.exe` installer, or the `.msi` |
| macOS, Apple silicon | the `aarch64.dmg` |
| macOS, Intel | the `x64.dmg` |
| Linux | the `.AppImage`, `.deb` or `.rpm` |

The builds are not code-signed, so the first launch needs one extra step:

- **Windows.** SmartScreen shows "Windows protected your PC". Choose
  **More info**, then **Run anyway**.
- **macOS.** If macOS says it cannot verify the developer, open **System
  Settings**, go to **Privacy & Security**, and choose **Open Anyway**. If it
  says the app is damaged, run
  `xattr -cr "/Applications/Token Speed.app"` in Terminal and open it again.
- **Linux.** Install the `.deb` or `.rpm` with your package manager; they are
  about 2 MB and use the system's WebKitGTK 4.1. The AppImage needs nothing
  installed: make it executable with `chmod +x` and run it. It is about 80 MB
  because it carries its own copy of WebKitGTK.

Windows uses the WebView2 runtime, which ships with Windows 11 and current
Windows 10.

## Run from source

In a browser, with nothing to build and no dependencies beyond Node.js:

```
node scripts/serve.mjs
```

Then open http://localhost:4173.

As a desktop app (needs [Rust](https://rustup.rs) and Node.js; on Linux also
the [Tauri system packages](https://tauri.app/start/prerequisites/)):

```
npm install
npm run dev      # run the app
npm run build    # build the app and its installers for this platform
npm test         # run the tests
```

The build puts the standalone program in `src-tauri/target/release/` and the
installers in `src-tauri/target/release/bundle/`. On Windows the program is
about 3.4 MB and each installer is under 2 MB.

The app icons in `src-tauri/icons/` are generated from `ui/icon.svg`. After
changing that file, run `npm run tauri icon ui/icon.svg` to rebuild them.

## How it works

The interface in `ui/` is plain HTML, CSS and JavaScript with no build step
and no dependencies. `src-tauri/` is a small Rust shell
([Tauri](https://tauri.app)) that shows it in a native window using the
system's own web view, which is why most of the downloads are under 2 MB.

- **Timing.** Each frame, the simulator works out how many tokens should have
  arrived by now and draws the difference. The count follows the clock, so the
  rate holds whether the display runs at 60 or 240 frames a second.
- **Tokens.** `ui/tokenizer.js` splits text the way a BPE tokenizer roughly
  would: short words whole, long words in pieces, punctuation and line breaks
  on their own. It is an approximation, close to the usual four characters per
  token for English, and not any particular model's vocabulary.
- **Words and reading speed.** The words-per-second and reading-speed figures
  use 0.75 words per token and a reading pace of 240 words a minute.
- **Background mode.** `ui/feed.js` writes each stream a piece at a time, just
  ahead of where it is being read, from the texts in `ui/library/`. Each color
  theme is a short block of variables in `ui/themes.css`.

## Benchmark figures

`ui/presets.js` holds the published speeds, collected on 2026-12-08. They are
reference points. The same hardware gives different numbers with a different
quantization, context length or runtime version, and hosted API speeds are
re-measured all the time, so follow the source link before quoting one.

Hosted reasoning models are a special case: the published figure averages over
the whole request, thinking included, so the visible reply streams faster than
the number suggests after a long initial wait. Those entries say so.

Corrections and newer figures are welcome. Each entry needs the hardware,
model, quantization, runtime, speed and a link to where it was published.

## Releases

Pushing a tag that matches the version in `src-tauri/tauri.conf.json`, such
as `v0.1.0`, runs `.github/workflows/release.yml`. It builds the installers
for Windows, macOS (Apple silicon and Intel) and Linux, attaches them to a
release, and publishes it once every build has succeeded. To cut a new
version, update the version in `src-tauri/tauri.conf.json`,
`src-tauri/Cargo.toml` and `package.json`, then tag the commit.

## License

[MIT](LICENSE)
