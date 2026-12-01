# How the Caddie launch media kit was made

> A practical, reusable playbook for producing a launch kit for another application.
> Written on 1 December 2026 after rereading the actual capture, design, audio, editing, rendering and verification source files.

**Start here:** If you are new to this process, read section 0 first. If you are an AI implementing it in another repository, read section 0 and the AI execution runbook in section 19, then follow the technical sections as needed. Section 14 contains commands for **Caddie specifically**; do not execute them unchanged in an unrelated application.

This document can act as an implementation specification without the Caddie repository: recreate the described modules if the linked source files are unavailable. You still need access to the target application, its launch instructions, approved assets and a safe demonstration scenario. Documentation alone cannot supply an app's unknown selectors, internal APIs or customer permissions.

## Contents

0. [Start from the basics](#0-start-from-the-basics)
1. [The short answer](#1-the-short-answer)
2. [What was produced](#2-what-was-produced)
3. [Tools and prerequisites](#3-tools-and-prerequisites)
4. [Files and dependency order](#4-files-and-dependency-order)
5. [Choose the story before making assets](#5-choose-the-story-before-making-assets)
6. [Capture honest, repeatable product evidence](#6-capture-honest-repeatable-product-evidence)
7. [Record the interaction and its event markers](#7-record-the-interaction-and-its-event-markers)
8. [Build the visual identity and illustrations](#8-build-the-visual-identity-and-illustrations)
9. [Turn HTML/CSS into social graphics](#9-turn-htmlcss-into-social-graphics)
10. [Generate the original audio](#10-generate-the-original-audio)
11. [Edit the recording with React and Remotion](#11-edit-the-recording-with-react-and-remotion)
12. [Render the videos and extra formats](#12-render-the-videos-and-extra-formats)
13. [Verify and deliver](#13-verify-and-deliver)
14. [Exact commands for this repository](#14-exact-commands-for-this-repository)
15. [Port the workflow to another application](#15-port-the-workflow-to-another-application)
16. [Troubleshooting and interruption recovery](#16-troubleshooting-and-interruption-recovery)
17. [A reusable brief for an AI coding agent](#17-a-reusable-brief-for-an-ai-coding-agent)
18. [Final checklist](#18-final-checklist)
19. [AI execution runbook: bring everything together](#19-ai-execution-runbook-bring-everything-together)

## 0. Start from the basics

### 0.1 What are we actually making?

Imagine you are showing someone your application on your computer. You open it, enter an example, let it do its work, make a choice and show the result. That is the **demonstration**.

Now imagine putting that demonstration inside a branded presentation: a headline explains why it matters, the relevant panel is enlarged, the boring pauses are shortened, and a logo/URL closes the presentation. That is the **edited launch video**.

A social graphic is the still-image equivalent: one genuine application screenshot, a clear benefit headline and a branded layout.

We automate these steps instead of manually assembling each file in a design/video editor. The AI writes the instructions and code; the local tools execute them and produce the actual files.

### 0.2 Essential vocabulary

| Term | Plain-language meaning |
| --- | --- |
| App process | The running application being demonstrated |
| Browser context | An isolated browser session with its own cookies/storage |
| Page | A browser tab or Electron renderer that Playwright can control |
| Viewport | The rectangular area of the page we capture, in CSS pixels |
| Selector / locator | How automation finds a real button, input, heading or panel |
| Fixture | A safe sample dataset used to make the demo predictable |
| Screenshot | Pixels copied from the rendered page at one moment |
| Frame | One image in a video sequence |
| FPS | How many frames a video presents each second |
| Marker | A recorded time when a meaningful demo event happened |
| Source footage | The unedited recording of the interaction |
| Scene | One part of the edited story, such as input, choice or result |
| Composition | A complete video definition with dimensions, FPS and length |
| Crop | Showing a selected region of an image/video without inventing its content |
| Encode | Turn frames/audio into a playable media file |
| Codec / container | The compression method / file wrapper, e.g. H.264 inside MP4 |
| Manifest | A machine-readable list describing files and their expected properties |

Two different browsers can be involved: one controls the app for capture; another renders the HTML designs or Remotion frames. They do not have to run at the same time.

### 0.3 How the AI gets access to the screen

Playwright does not need to visually guess where buttons are. For a browser-based interface it can inspect the page structure and interact with the same controls a person would use.

For example, `page.getByRole('button', { name: 'Create project' })` finds a button by its accessible role and name. A click on that locator triggers the app's normal interaction. It does not paint a fake button into the screenshot.

Choose the correct connection:

```text
Web application:
  start local app server → launch Chromium → open app URL → get page

Electron application:
  launch Electron with debug port → obtain its CDP endpoint
  → connect Playwright to existing Chromium renderer → get page

Other native application:
  use native automation/recording → obtain footage
  → continue with the same graphics/edit/export pipeline
```

CDP means Chrome DevTools Protocol: the debugging connection used to control the Chromium engine inside Electron. In the Caddie capture script the endpoint is discovered from Electron's startup output, not guessed from a fixed port.

### 0.4 First milestone: capture one real screen

Before trying to produce a full kit, prove that you can launch the app and save one correct PNG.

For a web app, the following is a **standalone smoke-capture example**, not a script installed in this repository. Save it as `capture-smoke.mjs` in your target project, install Playwright there, start your app separately, and use Node 24. Replace the URL with the correct local address. It does not mock APIs, log in, record a video or modify app data.

```js
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const url = process.env.APP_URL ?? 'http://127.0.0.1:3000';
await mkdir('launch/capture-smoke', { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({
    viewport: { width: 1680, height: 1050 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded' });

  // Add a real app-specific readiness check here, for example:
  // await page.getByRole('heading', { name: 'Your projects' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.images].every(image =>
      image.complete && image.naturalWidth > 0
    )
  );
  await page.screenshot({
    path: 'launch/capture-smoke/home.png',
    animations: 'disabled',
    scale: 'css',
  });
} finally {
  await browser.close();
}
```

Run in the target project:

```sh
APP_URL=http://127.0.0.1:3000 node capture-smoke.mjs
```

Open the PNG and inspect it. Does it show the app rather than an error, a loading skeleton or a login page? Is the viewport correct? Are fonts and meaningful content visible?

A generic image/font wait does not guarantee that asynchronous app data is ready. Add an application-specific heading/result/state check. If authentication is required, use an approved test account and isolated storage; do not bypass it or borrow personal session tokens without permission.

**Completion gate:** do not start the large image/video batch until this single real-app capture works.

### 0.5 Next milestone: automate a useful interaction

Once the page is controllable, write down the demonstration as a list of real actions with observable results:

| Action | What automation does | What proves success |
| --- | --- | --- |
| Begin | Open the app's entry view | Entry heading/input is visible |
| Input | Type or import sample content | Entered content is visible |
| Start | Click the main action | Working state or resulting entity appears |
| Observe | Wait for useful changes | Cards/tasks/analysis become visible |
| Decide | Choose or edit an option | Selection/change is reflected in the app |
| Finish | Open the useful result | Final view/export preview is visible |

Prefer role/name locators over fragile screen coordinates. Use test IDs when the app provides stable ones. Inspect the real target app before choosing selectors; the labels in this guide are examples, not universal controls.

Use `pressSequentially()` when the story needs visible typing. Use `fill()` when only the final field value matters. Avoid recording unnecessary login/setup/navigation unless that is the product feature you are explaining.

**Completion gate:** the interaction runs correctly with capture disabled. Recording should document a working scenario, not hide a broken one.

### 0.6 How screenshots become a recording

The Caddie recorder captures page pixels repeatedly while the interaction script is doing its work. These two activities run concurrently:

```text
Time ──────────────────────────────────────────────────────────→

Actions:   type input     click start     wait for result   choose
Capture:   JPG JPG JPG JPG JPG JPG JPG JPG JPG JPG JPG JPG JPG JPG
Markers:   input-start    submitted       result-ready      chosen
```

The screenshot loop returns a finishing function. The caller keeps doing actions, then invokes that function to stop capture and encode the frames. This is why the recording contains real typing and progress rather than a slideshow of unrelated final screens.

A simplified FFconcat file looks like this:

```text
ffconcat version 1.0
file 'frame-000000.jpg'
duration 0.125000
file 'frame-000001.jpg'
duration 0.180000
file 'frame-000002.jpg'
duration 0.125000
file 'frame-000002.jpg'
```

The varying durations preserve how much real time passed between captured images. Repeating the final file lets FFmpeg honor its preceding duration. The actual recorder writes many more entries and encodes them to an MP4.

Markers solve a different problem: they tell the editor **where the meaningful actions are**. A screenshot timestamp is for frame timing; a `result-ready` marker is for selecting a scene. Keep both relative to a consistent recording origin and inspect the encoded result for any startup offset.

### 0.7 How everything joins into one finished video

Suppose your app produces a project board:

1. Save one recording containing input → tasks appearing → user choice → final board.
2. Save timestamps for input, result readiness, choice and final board.
3. Define an edited input scene using that recording's input range.
4. Define a progress scene using the task-creation range.
5. Define a choice scene and a final-result scene.
6. Add a coded hook before the footage and a coded outro after it.
7. Reframe those scenes for horizontal, vertical and square screens.
8. Add a quiet audio bed, promotional copy and disclosures.
9. Ask Remotion to render the whole composition.

The video renderer does **not** reopen the application or repeat the interaction for every format. It reads the saved recording. Similarly, the graphic renderer reads saved screenshots rather than recapturing the app for every card.

That separation makes the process manageable:

- Change an app interaction → recapture and update markers, then rerender affected assets.
- Change a graphic headline → rebuild graphics only.
- Change video copy/crops → rerender video only.
- Change the gallery layout → rebuild the gallery only.

### 0.8 Keep three kinds of output separate

1. **Source:** recording, screenshots, markers, brand files, fonts, code and audio.
2. **Delivery:** PNGs, MP4s, WebM and GIF files intended for upload.
3. **Review:** diagnostic captures, selected frames, logs and verification results.

Do not mix them into one enormous folder or call every intermediate image a finished asset. The AI should be able to identify what is reusable, what is upload-ready and what only exists for checking work.

## 1. The short answer

**This is a small code-based media production system.** One set of brand assets, a few genuine app screenshots and one guided recording were reused across many layouts and video cuts.

```text
Product facts + brand assets + demo scenario
                  │
          Real application capture
           ┌──────┴───────────┐
       Screenshots       Video + event markers
           │                  │
      HTML/CSS + SVG      React / Remotion + audio
           │                  │
     Playwright → PNG     Remotion → H.264/AAC MP4
                              │
                       FFmpeg → silent MP4 / WebM / GIF
           └──────────────────┘
                   Verification
                        │
                  Local HTML gallery
```

The AI assistant wrote the copy, SVG, CSS, scripts and React components. The browser rendered the graphics; Remotion and FFmpeg rendered the videos. The final kit does **not** depend on an image-generation API, a video-generation API or a paid hosted model to regenerate its saved assets.

Important distinctions:

- The existing Magic Cove logo was an **input**, not a newly generated logo in this pipeline. This guide does not claim how that earlier logo was originally created.
- The new flight/stay/activity illustration is **SVG code**, not an AI-generated photograph.
- Product interfaces are **screenshots and recordings of the real application**, not fabricated UI images.
- The guided recording uses **scripted local model responses and sample travel data**. It is not evidence of live search quality, real prices or model speed.
- The music is **synthesized locally from mathematical waveforms**, not downloaded stock music.
- Review images and temporary recording frames are not additional launch graphics. A large number of intermediate frames does not mean a large image-generation batch.

The repeatable idea: **capture once, design reusable components, export many formats.**

## 2. What was produced

### Graphics: 23 PNG files

| Group | Count | Dimensions |
| --- | ---: | --- |
| Launch hero | 1 | 1920×1080 |
| Square launch artwork | 1 | 1080×1080 |
| Open Graph / link preview | 1 | 1200×630 |
| LinkedIn workflow, comparison and budget | 3 | 1200×1400 |
| Product Hunt gallery | 4 | 1270×760 |
| Instagram carousel cards | 6 | 1080×1350 |
| Instagram stories | 3 | 1080×1920 |
| YouTube thumbnails | 2 | 1280×720 |
| Reel covers | 2 | 1080×1920 |

These are this kit's chosen sizes, not a guarantee that every platform's current specifications will remain the same. Recheck platform upload and crop requirements before a new launch.

### Videos: 8 primary MP4 files

| Cut | Duration | Layouts |
| --- | ---: | --- |
| Promo | 15s | Horizontal and vertical |
| Launch | 30s | Horizontal, vertical and square |
| Walkthrough | 60s | Horizontal and vertical |
| Extended | 90s | Horizontal |

Horizontal: 1920×1080. Vertical: 1080×1920. Square: 1080×1080. Primary exports are H.264 video, AAC audio and 30fps.

### Additional formats: 5 files

- Horizontal and vertical 30s silent MP4s.
- Horizontal and vertical 30s WebM versions.
- A 6s looping GIF teaser.

The total is **36 upload-oriented files**, excluding source files, manifests and review frames. See the [gallery](media/index.html), [image manifest](media/images.json), [video manifest](media/videos.json) and [verification report](media/review/verification.json).

## 3. Tools and prerequisites

| Tool | Role in this production |
| --- | --- |
| Node.js | Runs capture, image, audio, render and delivery scripts |
| Playwright / Chromium | Controls the real app and renders HTML graphics |
| Electron | Runs the actual Caddie desktop application |
| React + TypeScript | Defines video components and timeline data |
| Remotion | Renders those components into video frames and encodes the result |
| FFmpeg | Assembles the recording, encodes audio and creates alternate formats |
| FFprobe | Inspects media dimensions, durations, codecs and audio streams |
| Local WOFF2 fonts | Makes typography available without relying on a web font request |

Versions used in the studio package: Remotion packages **4.0.548**, React **19.3.1**, Playwright **1.65.1**, TypeScript **5.9.3**. The lockfile pins the installed dependency tree. Keep all Remotion packages on the same version.

Use a supported Node release; Node 24 is a straightforward choice for reproducing this setup. The studio declares `^20.19.0 || ^22.13.0 || >=24`.

On macOS, FFmpeg can be installed with Homebrew:

```sh
brew install ffmpeg
node --version
ffmpeg -version
ffprobe -version
```

Run these dependency commands from `launch/media-studio/`:

```sh
npm ci
npx playwright install chromium
```

The root application has its own package and installation requirements. Its native SQLite module must match Electron's ABI; the repository's root `postinstall` performs an Electron rebuild. Follow the application README if starting from a fresh checkout.

No Canva, Figma, Premiere or After Effects is required to run this pipeline. They could be added as optional design tools, but the saved sources here are code and media files.

Network caveat: installing dependencies/Chromium needs downloads. The screenshot capture also loads real map services. Local media rendering is not the same as claiming the whole application is offline.

Licensing caveat: retain font licenses and check [Remotion's licensing requirements](https://www.remotion.dev/license) for your organization. A repository's own license does not override third-party tool or asset terms.

## 4. Files and dependency order

Paths below are relative to the repository root.

```text
magic-cove/                         Existing approved logo assets
docs/media/                         Existing real-app screenshots
scripts/
  demo-trip.mjs                     Finished illustrative screenshot fixture
  screenshots.mjs                   Screenshot capture of the real Electron app
  capture-launch.mjs                Guided interaction recording and event markers
  record-walkthrough.mjs            Timestamped JPEG capture → 24fps source video
launch/
  product-facts.md                  Evidence-backed positioning and claim boundaries
  media-studio/
    package.json / package-lock.json
    remotion.config.ts             Browser, frame format and rendering configuration
    public/
      brand/                       Copied logos + generated travel-art.svg
      fonts/                       Local WOFF2 files + license notices
      screens/                     Copies of docs/media screenshots
      capture/                     guided-demo.mp4 + timeline.json + captured stills
      audio/                       cove-ambient.m4a + cove-chime.m4a
    src/
      index.ts                     Registers the Remotion root
      Root.tsx                     Registers composition IDs, sizes and durations
      timeline.ts                  Scene copy, source ranges and cut lengths
      CaddieVideo.tsx               Hook, crop panels, progress, layout and outro
    scripts/
      prepare-assets.mjs           Copies brand, screenshots and fonts into public/
      build-images.mjs             Writes SVG and HTML, exports PNGs and images.json
      make-audio.mjs               Synthesizes and encodes original audio
      render-videos.mjs            Renders MP4s and FFmpeg derivatives
      verify-media.mjs             Inspects exports and extracts ending frames
      build-gallery.mjs            Creates a browsable local HTML index
    out/                           Per-composition rendering logs
  media/
    images/ / videos/              Final upload files
    source-html/ / source-art/     Editable graphic source exports
    review/                        Review frames and verification.json
    images.json / videos.json      Asset manifests
    index.html / README.md         Gallery and handoff instructions
```

Actual dependency order:

1. Prepare the brand, fonts and screenshot inputs.
2. Capture the guided recording and its marker JSON if they do not already exist.
3. Run `build-images.mjs`; it also writes the SVG needed by video hooks.
4. Run `make-audio.mjs` if audio is not already saved.
5. Preview and lint the video source.
6. Render the video batch.
7. Verify exports; this writes the poster/ending frames.
8. Build the gallery, which references those ending frames.

**Do not recapture the application just to change a headline or render another video cut.** Preserve expensive source work and rerun only its dependents.

## 5. Choose the story before making assets

The positioning came from [product-facts.md](product-facts.md): Caddie turns travel advice into an editable, connected plan rather than leaving everything in chat text.

That contrast supplied the hook:

> A trip is more than a chat. Turn the idea into a plan.

The demonstration then proved the contrast through actions:

```text
Hook
  → type a meaningful trip brief
  → watch structured planning appear
  → compare alternatives
  → make a choice
  → type a follow-up request
  → review budget, itinerary and checklist
  → see the finished plan
  → branded ending and one clear destination link
```

The 15s promo abbreviates this sequence; it does not contain every walkthrough action.

For another application, answer these before writing design code:

1. Who is the viewer?
2. What frustrating starting state do they recognize?
3. What single transformation does the app deliver?
4. Which real interaction visibly proves that transformation?
5. Which human decision should remain visible?
6. What is the final useful result?
7. Where should the viewer go next?

Examples of equivalent stories:

| Application | Input | Visible work | Decision | Result |
| --- | --- | --- | --- | --- |
| Project manager | Create a project brief | Tasks and milestones appear | Assign or reprioritize | Organized project board |
| Finance app | Import sample transactions | Categorization and totals | Correct a category | Budget/report |
| Document assistant | Open a sample document | Analysis and extraction | Review a suggestion | Edited/exportable document |
| Design tool | Start with a brief | Canvas changes | Select a variation | Finished composition |

The software need not have AI. Replace chat typing with the natural starting action for the product.

## 6. Capture honest, repeatable product evidence

There are **two separate capture paths** in this kit.

### A. Finished-state screenshots

Source: [`scripts/screenshots.mjs`](../scripts/screenshots.mjs), with fixture data in [`scripts/demo-trip.mjs`](../scripts/demo-trip.mjs).

The script opens the built Electron app, seeds an illustrative trip through the real `window.api` IPC interface, navigates through actual views and saves eight screenshots:

`home`, `trip`, `compare`, `prepare`, `itinerary`, `budget`, `map`, `board`.

The seed includes sample choices, ratings, review counts and booking statuses. They are interface examples, not real endorsements or actual bookings.

Reliability measures:

- A temporary profile, selected with `WAYFINDER_USER_DATA`, keeps demo data separate from normal user data.
- `ELECTRON_RUN_AS_NODE` is removed when launching the app.
- Database initialization uses Electron's Node runtime to avoid a native SQLite ABI mismatch.
- The viewport is fixed at **1680×1050 CSS pixels**.
- Capture waits for headings, fonts and image readiness.
- Map capture additionally waits for markers and detailed, stable canvas pixels; ordinary `networkidle` is insufficient for map worker requests.
- Screenshots are staged in a temporary directory and copied to `docs/media/` only after the capture succeeds.
- Animation is disabled for final stills and the mouse is moved out of the meaningful content area.

### B. Start-to-finish guided recording

Source: [`scripts/capture-launch.mjs`](../scripts/capture-launch.mjs).

This path starts from the application's entry screen, rather than showing only a pre-populated finished plan. Playwright types the brief, clicks Start planning, opens Compare, chooses a stay, types a follow-up and visits the resulting views.

The first brief is:

> Plan 4 nights in Goa from Bengaluru, 20–24 December. Two adults, one child and my dad. Budget ₹1.8 lakh. Beach time, easy walks and family stays.

The follow-up is:

> Choose the recommended options. Build the itinerary and a packing checklist.

### How the staged backend works

The capture script creates an HTTP server bound to `127.0.0.1` on an available port and points the temporary app profile's OpenAI-compatible endpoint at it.

The server:

1. Returns a sample model entry from `/models`.
2. Reads the conversation and the current plan from Caddie's request format.
3. Streams text using Server-Sent Events with OpenAI-style `choices[].delta` payloads.
4. Streams real tool-call payloads such as `update_trip`, `add_stop`, `add_item`, `add_option`, `choose_option`, `set_day_notes` and `set_prepare_checklist`.
5. Advances through scripted stages as the real app requests the next assistant response.

The **responses are staged; their application is real**. Caddie's actual tool execution and state updates build the visible plan. This is more useful for a controlled feature demonstration than inventing a mock interface in a video editor.

It is also deliberately not a benchmark. Text chunks wait about 48ms per word and responses have a scripted 600ms end hold. Editing later changes playback speed again.

### Important fixture distinction

The graphics use `public/screens/`, copied from `docs/media/`. The video uses `public/capture/guided-demo.mp4`. The screenshot seed is richer than the guided-recording seed, so some totals and item counts differ.

This does not make either capture a fabricated UI, but it means they are **not frame-for-frame versions of the same scenario state**. For a new application, use one shared fixture if numbers must match across all media, or explicitly treat them as separate sample scenarios. Do not silently claim cross-asset numerical continuity.

### Porting the capture layer

- **Electron:** keep the Chromium-over-CDP connection pattern, but replace launch configuration, profile override, IPC API, selectors and fixture logic.
- **Web app:** use `chromium.launch()` and `page.goto(yourLocalUrl)`, plus an isolated browser context and a test backend/database. Electron and its SQLite setup are unnecessary.
- **Other native app:** capture a genuine recording using a suitable native automation or recording tool, then supply an MP4 and event markers to the editing layer. Playwright is not a universal native-app controller.

Always use synthetic or approved data. Do not record customer identities, API keys, account tokens, notifications or personal browser tabs.

## 7. Record the interaction and its event markers

Source: [`scripts/record-walkthrough.mjs`](../scripts/record-walkthrough.mjs).

Instead of relying on Electron compositor screencasting, the recorder repeatedly takes viewport-sized JPEG screenshots. That avoids mismatches between the physical Electron window size and Playwright's CSS viewport.

How it works:

1. Start a concurrent screenshot loop before the scripted interaction.
2. Save sequential JPEGs at quality 90, CSS scale and with the caret hidden.
3. Record the wall-clock time for each frame.
4. Aim for one capture every 125ms, approximately 8 captured frames per second; actual throughput depends on the machine.
5. After the interaction ends, write an FFconcat manifest with each frame's actual duration.
6. Use FFmpeg to encode a silent **24fps H.264 source MP4**, CRF 24, `yuv420p`, TV color range and fast-start metadata.

The source recording is approximately 49 seconds. The final videos are edited at 30fps.

**24fps encoding does not mean 24 unique captured screenshots per second.** This lightweight capture method repeats frames between screenshots. It works for text, cards and UI navigation, but a motion-heavy app may need a higher-rate recorder.

The capture script separately writes markers such as:

```json
{
  "width": 1680,
  "height": 1050,
  "prompt": "Your demonstration input",
  "closingPrompt": "Your follow-up action",
  "disclosure": "Guided demo • illustrative data • timings edited",
  "markers": [
    { "name": "typing", "at": 0.811 },
    { "name": "submitted", "at": 8.72 },
    { "name": "options-ready", "at": 18.378 }
  ]
}
```

Those sample timestamps are from the saved Caddie capture. **Do not copy the numbers to another recording.** Record new event times relative to its own start.

Use readiness checks to decide when an action succeeded; use deliberate holds to let a viewer see it. These are different purposes. A fixed sleep alone is a weak substitute for “the result is ready.”

The marker JSON and MP4 should be treated as a pair. Recapturing one without updating the other breaks trims and progress synchronization. Keep trim ranges inside the actual encoded duration, since wall-clock timing and encoded duration can differ slightly.

## 8. Build the visual identity and illustrations

Source inputs are copied by [`prepare-assets.mjs`](media-studio/scripts/prepare-assets.mjs).

The visual recipe used here:

| Element | Choice |
| --- | --- |
| Background | Dark ink `#100d1b` with subtle purple radial gradients |
| Primary text | Warm white `#fff9f4` |
| Secondary text | Muted lavender, around `#c2b2ce` |
| Accents | Violet `#a978ff`, pink `#f25caa`, peach around `#ffbd84` |
| Headlines | Bricolage Grotesque, large, bold, tight tracking |
| Body copy | Instrument Sans |
| UI framing | Rounded panels, subtle borders and shadows |
| Decorative motif | Travel route, orbit rings, waves and a small sparkle |
| Ending | Existing Magic Cove icon + product name + two-line promise + URL |

The SVG illustration in [`build-images.mjs`](media-studio/scripts/build-images.mjs) contains three rotated cards labeled flights, stays and activities, linked by a dashed gradient route. It is saved both as `media/source-art/travel-plan.svg` and `media-studio/public/brand/travel-art.svg`.

Why SVG: it is editable, reusable and resolution-independent, and gives the campaign a recognizable visual without compromising the real product screenshots.

For another app, preserve the approach but change the metaphor. A document tool might use pages and annotations; a finance tool might use ledger cards and a report. Do not leave travel imagery in an unrelated product launch.

Fonts are copied locally with their license files. This reduces network dependencies and prevents a late font swap from changing headline wrapping during export.

## 9. Turn HTML/CSS into social graphics

Source: [`build-images.mjs`](media-studio/scripts/build-images.mjs).

### Reusable building blocks

The script creates a shared visual vocabulary:

- `wordmark`: transparent brand mark and product name.
- `footer()`: positioning and destination URL.
- `proof(name)`: real screenshot with a decorative window bar and sample-data label.
- `crop(name, x, y, width, height)`: enlarged region of a screenshot.
- `art`: the reusable original SVG.
- Shared classes for hero, feature, gallery, carousel, story and thumbnail layouts.

Each asset is registered with its name, pixel dimensions, layout class, HTML and alt text. The same components support 23 compositions rather than 23 unrelated designs.

### Export process

For every registered asset:

1. Compose a complete HTML document with inline CSS.
2. Embed screenshot images, logo and font files as base64 data URLs.
3. Save the HTML to `media/source-html/`.
4. Open a headless Chromium page at the exact target width and height, `deviceScaleFactor: 1`.
5. Wait for `document.fonts.ready` and all images to load.
6. Check selected text elements against the footer safe area.
7. Take a PNG screenshot of the page.
8. Write metadata and alt text to `images.json` after the batch completes.

Embedding assets makes the exported HTML portable without requiring the original app server. The output PNG is just a browser-rendered design.

### Cropping without stretching

The current crop helper assumes a **1680px-wide source screenshot**. A selected source rectangle is magnified inside an overflow-hidden box:

```text
displayed image width = source width / crop width × 100%
left offset           = -crop x / crop width × 100%
top offset            = -crop y / crop height × 100%
container ratio       = crop width / crop height
```

For a 960px-wide region starting at source x=675, the original image is enlarged and shifted left so the region becomes the focus. The source pixels are not changed to invent product details.

For another app, change the hard-coded source width and measure new crop rectangles. Check that every rectangle remains inside the source screenshot. Reusing Caddie's coordinates on a differently sized interface will cut off important content.

### Layout decisions that make the assets useful

- Headlines communicate the benefit even when the embedded UI is too small to read.
- Comparison and budget visuals use enlarged details, not always the full desktop.
- Six carousel cards form a narrative: promise → input → structure → decision → costs → CTA.
- Product-gallery images emphasize one feature each.
- Thumbnails use a very short promise, large logo and one UI detail.
- Stories and reel covers use vertically composed typography instead of stretching a horizontal graphic.

The safe-area check is not a full visual QA system. It checks selected text elements near the bottom; it does not detect every image overlap, cut-off screenshot or side collision. Human review still matters.

Editing note: generated `source-html/` files are convenient for inspection, but `build-images.mjs` is the batch source of truth. A manual change to generated HTML will be overwritten by the next batch unless you also update the generator.

## 10. Generate the original audio

Source: [`make-audio.mjs`](media-studio/scripts/make-audio.mjs).

The script synthesizes mono, 44.1kHz signed 16-bit PCM and encodes it to AAC in M4A files at 160kbps. Temporary PCM files are removed afterward.

### Ambient bed

`cove-ambient.m4a` is 92 seconds long. It combines:

- Four repeating chords, changing every five seconds.
- Quiet sine-wave pad tones with attack/release envelopes.
- A lightly plucked arpeggio using exponential decay, repeating at 0.625s intervals.
- A low tone and overall start/end fades.

### Outro chime

`cove-chime.m4a` lasts three seconds. It layers C5, E5 and G5, staggered by 0.18 seconds, with decay envelopes and a quiet second harmonic.

The video adds the ambient bed at a volume envelope rising to 0.42 and fading out at the end. The outro adds the chime at 0.5. These are relative gain settings, not measured loudness targets.

There is **no recorded narration or generated voiceover** in this kit. Promotional text carries the explanation; ambient music provides continuity.

For another app, replace the chime and music if they do not suit its identity. If extending videos beyond 92 seconds, extend or loop the bed deliberately. Listen for clipping, abrupt endings and distracting volume; the current verification script checks audio presence, not musical quality or loudness compliance.

## 11. Edit the recording with React and Remotion

Sources: [`timeline.ts`](media-studio/src/timeline.ts), [`CaddieVideo.tsx`](media-studio/src/CaddieVideo.tsx), [`Root.tsx`](media-studio/src/Root.tsx).

### Scene data separates editing from recording

Each scene specifies:

```ts
type Scene = {
  id: string;
  kind: 'hook' | 'clip' | 'outro';
  seconds: number;       // Edited duration, not original recording duration
  title: string;
  support: string;
  label: string;
  start?: number;       // Start time in the saved source video
  end?: number;         // End time in the saved source video
};
```

`point(name)` reads source timestamps from the capture JSON. Small offsets avoid capturing a navigation transition at the wrong instant. The cut definitions assign different lengths to the same source scenes.

For the 30s launch edit:

| Scene | Edited duration |
| --- | ---: |
| Hook | 2s |
| Typing | 4s |
| Build / progress | 4s |
| Compare / choose | 3s |
| Follow-up / assemble | 3s |
| Budget | 3s |
| Itinerary | 3s |
| Prepare | 4s |
| Outro | 4s |
| **Total** | **30s** |

### Speed adjustment

The panel computes:

```text
playbackRate = (source end - source start) / edited scene seconds
```

A 10s source segment placed into 4s plays at 2.5×. A 4s segment stretched to 8s plays at 0.5×. Longer cuts are not new recordings: they give scenes more viewing time, sometimes by slowing playback.

`trimBefore` is calculated using the **composition FPS** (30 here), as used by this Remotion component. Do not blindly use the source file's 24fps value in that calculation.

### Frame-based motion

Remotion asks the React tree to render a specific frame. Animations derive from `useCurrentFrame()` and `interpolate()` rather than wall-clock timers or CSS transitions.

The components include:

- `Backdrop`: ink gradient, slow orbit expansion and wave paths.
- `Wordmark` / `Header`: persistent identity and scene labels.
- `Hook`: animated benefit statement and SVG illustration.
- `VideoPanel`: scaled/cropped real recording with disclosure.
- `Progress`: stage indicators driven by source timestamps.
- `Clip`: headline, supporting text, footage and scene progress line.
- `Outro`: icon reveal, promise, URL and chime.

Typography and panels use short fades and upward reveals, with a cubic-bezier easing curve of approximately `(0.2, 0.8, 0.2, 1)`. The idea is to make the information feel intentional without obscuring the interaction.

Fonts are loaded explicitly; `delayRender()` holds rendering until font loading resolves. `Sequence` components place each scene at a cumulative frame offset.

### Responsive editing, not simple aspect-ratio conversion

The composition checks whether height is greater than width, equal to width, or less than width.

- **Horizontal:** copy on the left, footage on the right. The build scene pans from the assistant side toward the structured plan.
- **Vertical:** headline and support above a larger close-up. Typing focuses on the input; build and assembly focus on the assistant area; comparison/result views focus on the relevant plan panel.
- **Square:** a stacked layout with shorter panel height and adjusted typography.

The video crop uses this geometry:

```text
scale = output panel width / chosen source crop width
rendered video size = original source size × scale
left = -source crop x × scale
top  = -source crop y × scale
```

All of `1680`, `1050`, crop widths and x/y offsets are specific to the saved Caddie UI. Measure and replace them for another app.

The vertical typing scene also renders an enlarged copy of the prompt, progressively revealed according to the source typing markers. This is editorial overlay text, not a replacement for the real text being entered in the recording.

Progress badges use the mapped source time and a `marker + 1.3s` threshold. They are editorial indicators based on staged timing, **not independent measurements of backend task completion**. For another app, use actual completion markers if the exact transition matters.

### Preventing truncated endings

The initial edit definitions exceeded their registered lengths: the planned launch scenes totaled 36s inside a 30s composition; walkthrough scenes totaled 70s inside 60s; extended scenes totaled 100s inside 90s. That would cut off content and/or the outro.

The scene lengths were corrected before final rendering. `scenesFor()` now checks that the total equals `secondsFor[cut]`.

When editing:

- Keep total scene time equal to composition duration.
- If adding a new cut, update `timeline.ts`, `Root.tsx` and the render job list together.
- Prefer frame-aligned durations. If using arbitrary fractional seconds, also validate the sum of rounded scene frames against `durationInFrames`.
- Keep a visible, readable ending instead of letting the composition end in a mid-action frame.

## 12. Render the videos and extra formats

Source: [`render-videos.mjs`](media-studio/scripts/render-videos.mjs).

The script runs the registered jobs sequentially, each using:

```text
codec: H.264
audio codec: AAC
CRF: 20
frame-render concurrency: 3
log level: error
```

Concurrency 3 applies to rendering a job; it does not launch three full video exports at once. Sequential jobs keep memory use more predictable.

[`remotion.config.ts`](media-studio/remotion.config.ts) selects Playwright's installed Chromium, or `REMOTION_BROWSER_EXECUTABLE` if supplied, disables Rspack for this configuration, uses JPEG frame images, permits overwrite and sets a default premount time of two seconds. This configuration is for CLI use; direct Remotion Node API calls need their own equivalent options.

### Resumability

Before rendering, the script probes an existing MP4 for expected codec, dimensions, duration within 0.15s and an AAC stream. A matching file is reused unless `--force` is supplied.

This is **format-based reuse, not source-hash caching**. A video with old copy can pass the probe. If source, fonts, imagery or audio changes, explicitly force regeneration of affected cuts.

Each job writes a log under `media-studio/out/`. An invalid or partial MP4 is not reused.

### Derivative exports

After a full batch, FFmpeg creates:

- **Silent MP4:** stream copy with `-an`; video is not re-encoded.
- **WebM:** VP9 at CRF 34, zero target bitrate for constant-quality encoding, row multithreading, Opus audio at 96kbps.
- **GIF:** first six seconds of the horizontal promo, 8fps, scaled to 640px wide, using a generated palette and looping forever.

Single-composition selection skips this derivative stage. Running the full batch again reuses valid MP4s but recreates the extra formats.

The primary-video manifest includes only jobs whose files pass the completion probe. It does not list the five derivative files or constitute a full decode/visual inspection.

## 13. Verify and deliver

Source: [`verify-media.mjs`](media-studio/scripts/verify-media.mjs).

The automated checks:

- Inspect PNG header dimensions against `images.json`.
- Inspect primary MP4 width, height, H.264 codec, 30fps, expected duration and AAC audio.
- Extract a frame one second before each primary video's end.
- Confirm silent variants contain no audio stream.
- Confirm WebM variants have a VP9 stream.
- Confirm the GIF file exists and is nonempty.
- Write results to `media/review/verification.json`.

The final batch passed checks for 23 images, eight primary videos and five additional exports. Ending frames were reviewed to ensure the Magic Cove outro was visible, including the longer horizontal and vertical cuts.

### What these checks do not prove

- They do not judge whether marketing claims are true.
- They do not detect every visual collision, unreadable crop or bad transition.
- They do not guarantee full decode integrity of every frame.
- They do not verify audio loudness, melody quality or the absence of silence.
- They do not independently assert that every intended job appears in a reduced manifest.

For a new product, additionally compare the manifest with the intended job list, inspect several key frames, watch at least one complete cut in each layout, listen to the audio, and test playback on the intended device/platform.

### Gallery and handoff

[`build-gallery.mjs`](media-studio/scripts/build-gallery.mjs) reads both manifests and creates `media/index.html` with:

- Image previews and PNG download links.
- Video controls, ending-frame posters and MP4 download links.
- Links to silent versions, WebM and GIF.
- Dimensions, duration and disclosures.
- Links to metadata, verification and usage instructions.

Images use lazy loading and videos use `preload="none"`, so opening the gallery does not eagerly load all large assets.

Deliver both **upload files and editable source**. Nothing in the render pipeline publishes to social accounts. A completed kit is not the same as a scheduled or published launch.

## 14. Exact commands for this repository

### A. Reproduce from already saved inputs

Run from `launch/media-studio/`. This does not require opening the app or recapturing footage.

```sh
npm ci
npx playwright install chromium
node scripts/build-images.mjs
npm run lint
node scripts/render-videos.mjs --force
node scripts/verify-media.mjs
node scripts/build-gallery.mjs
```

Saved fonts, logos, screenshots, recording, markers and audio must remain in `public/`. `--force` regenerates the videos even when valid exports already exist. Without it, valid primary MP4s are reused.

Optional preview, run separately because it is a persistent development server:

```sh
npm run dev
```

### B. Deliberately refresh application captures

Run from the repository root, after installing the root app dependencies:

```sh
npm run screenshots
node scripts/capture-launch.mjs
```

`npm run screenshots` builds the app first. Alternatively, build explicitly and capture only the guided sequence:

```sh
npm run build
node scripts/capture-launch.mjs
```

Then run from `launch/media-studio/`:

```sh
node scripts/prepare-assets.mjs
node scripts/build-images.mjs
node scripts/make-audio.mjs
npm run lint
node scripts/render-videos.mjs --force
node scripts/verify-media.mjs
node scripts/build-gallery.mjs
```

`prepare-assets.mjs` needs the root font packages and `docs/media/` files. It copies the still screenshots, **not** the guided MP4 or marker JSON; the guided capture already writes those directly into the studio.

Regenerating audio is optional if the existing audio is unchanged. Do not use the older `npm run demo`/`docs/media/walkthrough.mp4` as a silent substitute for the new guided recording: it is a different source and would need new marker-based edits.

### C. Force just one changed video

Run from `launch/media-studio/`:

```sh
node scripts/render-videos.mjs Caddie-launch-vertical --force
```

Other examples: `Caddie-promo-horizontal`, `Caddie-walkthrough-vertical`, `Caddie-extended-horizontal`.

To refresh the derivative files afterward, run the full command without selection. It reuses valid primary MP4s:

```sh
node scripts/render-videos.mjs
node scripts/verify-media.mjs
node scripts/build-gallery.mjs
```

### D. Standalone Remotion commands

Run from `launch/media-studio/`:

```sh
npx remotion render src/index.ts Caddie-launch-vertical ../media/videos/custom-launch.mp4 --codec=h264 --audio-codec=aac --crf=20 --concurrency=3
npx remotion still src/index.ts Caddie-launch-vertical ../media/review/custom-frame.png --frame=840
```

Frame 840 is 28s into a 30fps composition, inside the current launch outro. Direct custom exports are not automatically added to the job manifest or gallery.

## 15. Port the workflow to another application

### Step 1: Copy the production structure, not the whole application

Copy `launch/media-studio/` as a starting point, excluding `node_modules/`, `out/` and stale exports. Preserve package/lockfile, source and scripts, then install dependencies in the destination.

Copy or rewrite the root capture helpers separately. Caddie's `capture-launch.mjs` and `demo-trip.mjs` are **not plug-and-play adapters** for an unrelated app.

### Step 2: Replace product and brand inputs

Supply approved logos, fonts/license notices, a URL, positioning and a synthetic scenario. Update `prepare-assets.mjs` to copy the destination project's actual assets, or populate `public/` manually.

### Step 3: Implement a capture adapter

Replace selectors, routes, app launch configuration, profile isolation and data setup. For an AI app, adapt the mock protocol to its actual request/response and tool-call format; the `<plan>` parsing in Caddie's mock is specific to Caddie.

For a non-AI app, use normal application actions and fixture data instead of inventing an AI server.

Capture at a fixed viewport and save a new video/marker pair. The editing layer does not require the same application stack as the original, only usable footage and timings.

### Step 4: Replace static screenshots and crops

Capture relevant screens, name them consistently and replace `public/screens/`. Recalculate screenshot and video crop geometry. Remove capture code for irrelevant screens such as travel maps or booking comparisons.

### Step 5: Adapt campaign artwork and copy

Update the SVG metaphor, palette, headline typography, feature messages, CTA and disclosure. Adapt the six-card narrative to the new product. Keep one claim and one primary visual per asset.

### Step 6: Adapt the timeline

Change scene IDs, marker names, source ranges and cut lengths. Replace Caddie-specific progress labels and the enlarged prompt overlay. Update composition registrations and jobs if changing sizes or durations.

Some hook/outro copy is hard-coded in `CaddieVideo.tsx`, even though `timeline.ts` also contains title fields for those scenes. Editing only `timeline.ts` will **not** change all visible copy.

### Step 7: Render a pilot before the complete batch

First review one hero graphic and one 30s vertical video. The current image builder renders all registered graphics; to make an image-only pilot, temporarily register a small list or add an explicit asset filter in your adapted generator.

Check source readability, crop boundaries, wrapping, disclosure, sound and ending. Only then run all orientations and lengths. This prevents expensive rework and oversized batches.

### Step 8: Verify and deliver

Adjust verifier assumptions for the new job list. Regenerate the gallery and write product-specific usage notes. Confirm the CTA points to a real destination and claims still match the shipped application.

### Concrete substitution map

| What changes | Where to change it |
| --- | --- |
| Product name, URL, file prefix, package metadata | `build-images.mjs`, `CaddieVideo.tsx`, `Root.tsx`, `render-videos.mjs`, `build-gallery.mjs`, package files and READMEs |
| Logos/fonts/input source paths | `prepare-assets.mjs`, `public/brand/`, `public/fonts/` |
| Mock API, seed data, domain tools and action selectors | Adapted capture script and fixture helpers |
| Source screenshot/video dimensions | Capture viewport, `crop()` and `VideoPanel` |
| Static feature screenshots | `public/screens/` and image asset definitions |
| Recording and marker schema | `public/capture/` and marker consumers in `timeline.ts`/video components |
| SVG metaphor and visual palette | `build-images.mjs` and `CaddieVideo.tsx` |
| Hook, feature text, CTA and sample-data language | Image generator, video components, scene definitions and gallery |
| Progress indicators | `Progress()` and new completion/event markers |
| Output lengths and layouts | `secondsFor`, cut definitions, `Root.tsx`, render jobs and verifier |
| Audio identity/length | `make-audio.mjs`, `public/audio/`, video audio components |
| Platform-specific exports and gallery links | Render derivative stage, verifier and gallery builder |

Before exporting, search the copied production files for `Caddie`, `caddie`, `Magic Cove`, `Goa`, `BotleApps`, `1680`, `1050` and the travel-specific scene names. Review matches deliberately rather than doing a blind global replacement.

Suggested future improvement, **not present as a complete abstraction today**: centralize name, URL, colors, source dimensions and output job definitions in a campaign config. That would reduce duplicated values across the generator, video and verifier. The current implementation is reusable source, not a fully product-neutral package.

## 16. Troubleshooting and interruption recovery

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Process stops after about two minutes | Coding-agent shell timeout, not necessarily a rendering error | Give the background job a suitably longer timeout; this batch was resumed with a 3,600,000ms allowance |
| Some MP4s finished before interruption | Sequential render batch | Rerun the same full command without `--force`; completed valid MP4s are reused |
| Existing video shows old copy | Format probe cannot detect source changes | Force the affected compositions, then rebuild derivatives/gallery |
| Outro missing | Scene totals exceed registered duration | Fix timeline totals, validate and force rerender |
| Missing Chromium executable | Playwright browser not installed or custom path invalid | Install Chromium or set `REMOTION_BROWSER_EXECUTABLE` to a valid compatible executable |
| Native SQLite load error | Electron/Node ABI mismatch | Rebuild the module for Electron; use Electron's runtime for the capture DB initialization |
| Empty map or tiles | Worker requests or map readiness incomplete | Wait for detailed rendered canvas pixels; do not rely only on page network idle |
| Header/button wait times out | Selectors or fixture no longer match the app | Inspect the capture-error screenshot and update the adapter; do not just add longer sleeps |
| Cropped-off total or selection button | Old crop coordinates or changed viewport | Remeasure the source region and verify at target size |
| Graphic safe-area check fails | Text exceeds available space | Shorten copy, reduce type size, adjust spacing or change layout before export |
| Font substitution | Missing files or font-load failure | Check local paths and explicit load readiness |
| Audio ends early | Bed shorter than the new composition | Extend/loop audio and review fades |
| Gallery missing video posters | Verification has not produced ending frames | Run verifier before gallery builder |
| Count looks unexpectedly large | Generated HTML, review PNGs, copied screenshots or temporary capture JPEGs counted as final art | Count final files from manifests, not every intermediate file |

If a render runner kills the parent process, ensure it has not left orphaned render/browser children before starting a competing job. Never delete broad user-data directories to fix capture; isolate the demo profile instead.

### Practical cost and speed control

- Reuse saved screenshots, video, markers, fonts and music.
- Do not regenerate brand art to change a scene headline.
- Keep still-image export separate from video rendering.
- Start with a small proof, then expand.
- Render jobs sequentially with modest concurrency; tune based on memory and CPU.
- Avoid saving hundreds of final review images; choose representative frames and endings.
- Expect runtime to depend on machine, browser and cut length; there is no measured universal “takes N minutes” promise here.
- No generation API calls are needed for the saved-source production stages, but local computation, installation downloads and tool licensing still have costs.

## 17. A reusable brief for an AI coding agent

Paste and fill in the following in another application's repository. This is a reusable task brief, not a claim that one prompt alone produced the whole original kit.

```text
Build a repeatable launch-media production pipeline for this application.

Use this playbook as the implementation specification. Start with section 0
and follow the stage gates, artifact contracts and orchestration in section 19.
If linked Caddie source files are unavailable, recreate the modules from
the specification rather than pretending those files exist locally.

Product: [name]
Audience: [who should recognize the problem]
Main contrast: [starting frustration → useful result]
Approved claims: [facts supported by the shipped product]
CTA: [real URL]
Brand inputs: [logo paths, colors, fonts and licenses]
App launch instructions: [command/URL/platform]
Demo scenario: [synthetic input, key choice and final result]
Capture approach: [Electron CDP / web Playwright / supplied native footage]
Staged data disclosure: [exact language, if applicable]

Use real app screenshots and interaction footage, not invented UI images.
Use an isolated demo profile/backend; do not modify my normal data.
If external responses are staged, use the app's actual protocol and real
state updates. Label staged results and edited timings. Do not present
the demo as a live benchmark or real transaction.

Create an editable media-studio project using React/Remotion, Playwright
HTML-to-PNG graphics, original SVG artwork and FFmpeg exports.
Reuse a shared brand system and a saved recording with event markers.
Prefer locally generated or properly licensed audio; state whether a
voiceover is included. Preserve asset license notices.

Story: hook → real input → visible work → comparison/decision → final
result → branded ending and one CTA. Adapt it to this app, not travel.

Requested deliverables:
- launch hero and link preview
- screenshot-based feature cards
- six Instagram feed cards and three stories
- product-gallery frames, YouTube thumbnails and reel covers
- 15s, 30s and 60s horizontal/vertical videos
- 30s square and 90s horizontal video
- silent 30s MP4s, WebM versions and a small GIF teaser
- source HTML/SVG, source footage/markers, manifests, verification report
  and an HTML preview/download gallery

First inspect product facts and propose the story/asset list.
Then create a small pilot before rendering the complete batch.
Keep source capture, graphics and video rendering separate.
Validate scene frame totals and crop boundaries. Check endings, text
readability, audio and exact final-file inventory.
Make rendering resumable, allow per-cut forcing and keep per-job logs.
Use adequate background timeouts; do not restart valid completed work.
Do not publish to any account. Document commands and adaptation points.
```

## 18. Final checklist

### Before capture

- [ ] Product facts, audience, contrast and CTA are established.
- [ ] Sample data is safe, coherent and approved.
- [ ] Brand assets and font rights are available.
- [ ] App profile/backend is isolated from user data.
- [ ] The story demonstrates one useful transformation.
- [ ] Screenshot fixture and recording scenario either agree or are clearly separate examples.

### Before full rendering

- [ ] Recording and marker JSON refer to the same capture.
- [ ] Source crop dimensions match the real screenshot/video size.
- [ ] One pilot layout and video have been reviewed.
- [ ] Fonts load locally.
- [ ] Scene durations and rounded frame totals fit compositions.
- [ ] The outro and CTA have sufficient viewing time.
- [ ] Disclosures distinguish staged data and edited timings from live performance.
- [ ] Audio covers the longest composition.
- [ ] Timeout and concurrency settings are appropriate.

### Before handoff

- [ ] Manifest inventory matches the requested deliverables.
- [ ] Dimensions, codecs, durations and audio checks pass.
- [ ] Actual export endings are inspected, not just source preview stills.
- [ ] Key frames and complete cuts are watched in each layout.
- [ ] Audio is heard, not merely detected.
- [ ] Gallery/download links work.
- [ ] Source files and license notices are included.
- [ ] No private data, fake traction or unsupported claims appear.
- [ ] Outputs are delivered without implying that they were published.

**Bottom line:** the quality comes from a clear story, genuine product evidence, consistent visual components and careful editing. The volume comes from reusing those ingredients through code—not generating every asset independently.

## 19. AI execution runbook: bring everything together

> This section specifies how another AI should organize and implement the complete workflow. The additional configuration/checkpoint files proposed below are **not already implemented in Caddie**. They are a recommended structure for a new application, not commands that can be run without creating the corresponding modules.

### 19.1 Establish the minimum context

Before writing a capture script, discover from the target repository or ask the owner for:

- Application type: web, Electron or other native.
- Working directory and safe launch command/local URL.
- Approved brand files and real CTA.
- A safe sample scenario and the final result it should demonstrate.
- Whether an isolated profile/test backend is available.
- Whether external services may be used, or must be staged.
- Needed output formats and whether narration is wanted.

Read the target repository's instructions and package metadata. Verify the actual entry screen and controls. Do not guess an IPC API such as `window.api`, a tool schema, login details or data-reset operation because Caddie happened to use one.

If brand assets are missing, ask for them or explicitly propose a temporary text-only identity. If credentials or permissions are missing, stop the affected stage and report the blocker; do not fabricate a successful capture.

### 19.2 Create a production contract

Write a short campaign plan before producing media. At minimum, record these decisions in a Markdown file or a machine-readable config:

```json
{
  "product": { "name": "Example App", "cta": "https://example.com" },
  "capture": {
    "kind": "web",
    "url": "http://127.0.0.1:3000",
    "width": 1680,
    "height": 1050,
    "disclosure": "Guided demo; sample data; timings edited"
  },
  "scenario": {
    "input": "Create a sample launch project",
    "choice": "Prioritize the first milestone",
    "result": "Editable project board"
  },
  "video": { "fps": 30, "cutsSeconds": [15, 30, 60, 90] },
  "audio": { "voiceover": false },
  "outputDirectory": "launch/media"
}
```

This is a **config design example**. It does not configure the current scripts automatically. A new implementation must explicitly read and use it. Enumerate each intended graphic, composition and derivative separately so verification can assert the exact inventory rather than inferring success from whatever files happen to exist.

Add an action-to-scene table: which real app action supplies input, progress, choice and result footage? This bridges marketing copy to observable product behavior.

### 19.3 Build modules with explicit interfaces

Implement or adapt the following modules. The function names are suggested interfaces, not assumed target-app APIs.

| Module | Receives | Produces | Must not do |
| --- | --- | --- | --- |
| `prepareAssets` | Brand paths, fonts, approved screenshot inputs | Stable local copies and asset metadata | Silently download unlicensed assets |
| `launchDemo` | App launch settings and isolation strategy | Controllable page/session plus cleanup function | Use/reset a normal user profile |
| `setupScenario` | Isolated session and approved fixture | Known starting state | Invent inaccessible target APIs |
| `runScenario` | Page/session, real locators and marker callback | Completed interaction with success checks | Substitute edited footage for failed actions |
| `recordSession` | Page/session, source dimensions and temporary frame path | Source MP4 | Run the app again for each edited cut |
| `saveCapture` | MP4, marker list and metadata | Matching footage/marker pair | Mix markers from an older recording |
| `buildGraphics` | Screenshots, brand, copy and target sizes | PNGs, source HTML/SVG and image manifest | Pretend screenshot UI is a drawing |
| `buildAudio` | Audio policy and longest cut duration | Saved bed/chime or declared silence | Require paid narration if not requested |
| `buildCompositions` | Source footage/markers, crops, copy, audio and jobs | Registered, previewable scenes and compositions | Assume all aspect ratios use identical crops |
| `renderExports` | Validated composition list and output paths | Videos, derivatives and completion manifest | Skip stale exports after source changes |
| `verifyExports` | Intended job list plus actual files | Checks, review frames and missing-file report | Verify only the files that happen to exist |
| `buildDelivery` | Verified manifests and review posters | Gallery and usage README | Publish to social accounts |

The **capture adapter** is the app-specific boundary. Everything after saved screenshots/footage should operate on ordinary media files and metadata, not on Caddie's travel model or the new app's database.

### 19.4 Preserve the artifact contracts

Every stage needs predictable file names and metadata:

**Screenshot contract**

- Each file has a stable semantic name, actual width/height and scenario identifier.
- A screenshot comes from the real app after a stated readiness check.
- Crop consumers use its measured dimensions, not a guessed desktop size.

**Recording contract**

- An MP4 and JSON sidecar refer to the same recording run.
- JSON records source dimensions, disclosure and event times in seconds from a common origin.
- Record whether input is typing, file import or another action. Do not require a prompt overlay for an app with no prompt.
- Marker names match those referenced by the editor; all required names exist, times are nonnegative and ordered as expected, and trims fit the actual duration.

**Scene contract**

- Each footage scene identifies a valid source start/end, edited frame count and crop for every requested orientation.
- Source end is greater than source start.
- Hook/outro scenes explicitly identify their graphics/copy rather than pretending they came from app capture.
- Scene frame counts total exactly the registered composition duration.

**Export contract**

- Intended jobs specify file path, composition ID, layout, dimensions, FPS, duration, codec and audio policy.
- Manifest entries refer to actual validated files.
- Source revisions are tracked, or a source change explicitly forces the dependent jobs.
- Derivatives depend on a successfully rendered primary video, not merely a matching file name.

Do not start video rendering with missing fonts, SVG, source footage or audio. Validate references first and list missing inputs in one actionable error report.

### 19.5 Execute the stages in this order

| Stage | Work | Gate before moving on |
| --- | --- | --- |
| 1. Inspect | Read app instructions, facts, brand and environment | Launch approach, permissions and scenario are known |
| 2. Plan | Define story, exact asset inventory and data policy | Every scene has a real action/result and supported claim |
| 3. Connect | Start the isolated app/session and capture one screen | Correct app, viewport, fonts and safe data are visible |
| 4. Rehearse | Run the scenario without recording | Every action reaches its expected state |
| 5. Capture | Save useful stills and record the full interaction with markers | Footage plays, event times align, result is visible |
| 6. Compose | Build brand/SVG, graphic templates, audio, timeline and crops | Assets resolve; copy fits; frame totals are valid |
| 7. Pilot | Render one hero and one 30s vertical video | Readability, timing, audio and ending pass review |
| 8. Expand | Render remaining graphics, cuts and derivatives | Every intended job completes or is explicitly reported failed |
| 9. Verify | Compare inventory, inspect properties and review actual frames | No missing files, invalid layouts or unsupported claims |
| 10. Deliver | Build gallery, include sources/licenses and usage instructions | Files open and links work; nothing is silently published |

For an autonomous task, an AI can perform the technical gates itself. If the owner asks to approve the design, stop after the pilot and request approval before the expensive batch. Never report later stages as completed while they are still running.

### 19.6 Orchestrate capture correctly

This is **pseudocode** showing lifecycle and dependency order, not a runnable function provided by this repository:

```text
session = launch isolated target application
try:
    establish safe scenario starting state
    wait for real application readiness
    save starting-state screenshot

    establish common recording clock origin
    recorder = start concurrent page-frame capture
    try:
        record marker "input-start"
        perform real input action
        record marker "input-complete"

        click real primary action
        record marker "submitted"
        wait for real working/result states
        record marker "result-ready"

        open relevant comparison or editing view
        perform real choice and verify it
        record marker "choice-complete"

        open final result; wait for readiness
        save final-result screenshot
        record marker "final-result"
        hold briefly for viewing time
        stop recorder and encode source MP4
    finally:
        stop capture loop if it is still active

    probe encoded MP4
    validate/alignment-check marker times
    publish matching source MP4 and marker JSON together
finally:
    close owned browser/app processes and local mock server
    clean only this run's temporary profile/frames
```

On failure, retain a diagnostic screenshot and logs; do not publish partial footage as a completed source. For a robust new adapter, write outputs to a per-run staging directory and promote the source pair only after success. Caddie's screenshot script already stages stills; its guided capture is less transactional, so this is an improvement to implement rather than assume.

### 19.7 Orchestrate editing and rendering correctly

Again, this is an implementation outline rather than an installed orchestration command:

```text
validate source screenshot/video/marker contracts
prepare local brand + fonts
build SVG illustration and image templates
build or validate audio
construct scenes from source marker ranges
construct layout-specific crops and composition jobs
validate all paths, marker names, crops and frame totals
render pilot → review → fix source if necessary
render remaining graphics and primary videos
derive silent/WebM/GIF from completed primary files
verify intended inventory and media properties
extract actual export review frames
build gallery from verified manifests
write delivery/readme/status report
```

Possible parallel work after setup: independent audio generation and graphic development; independent file inspection. Keep captures that mutate the same app session sequential. Do not render video while a graphics job is still creating or replacing the shared SVG it needs. Do not build the gallery before its referenced files and posters exist.

### 19.8 Keep a checkpoint for long or interrupted work

For a new implementation, write a small `production-status.json` or Markdown status file after each gate. Suggested content:

```json
{
  "stage": "rendering",
  "sourceRevision": "campaign-v1",
  "captureRun": "demo-run-001",
  "sourcesVerified": true,
  "pilotReviewed": true,
  "completedJobs": ["launch-horizontal"],
  "remainingJobs": ["launch-vertical", "walkthrough-horizontal"],
  "failedJobs": [],
  "nextAction": "Resume remaining exports; preserve source capture"
}
```

This file is proposed handoff metadata, not a replacement for checking the files. An AI resuming the task should:

1. Read the plan, checkpoint and logs.
2. Confirm source/marker pairs and source revision.
3. Probe completed files and identify stale or partial outputs.
4. Resume only the remaining/invalid/stale work.
5. Run final inventory verification and rebuild the gallery.

Use adequate job timeouts and wait for the harness's completion notification rather than repeatedly polling. Report real progress such as “source capture saved, pilot passed, six cuts remain,” not “everything is complete” while renders are pending.

### 19.9 Definition of complete

The task is complete only when:

- A safe real-app demonstration has been captured and can be replayed.
- Screenshot/video sources and markers are saved for future edits.
- All requested final files exist and match the intended job inventory.
- Each layout has been reviewed for crop, readability and actual ending.
- Audio policy is implemented and checked by listening when audio is present.
- Claims and sample-data/timing disclosures are accurate.
- Manifests, review evidence, editable source and license notices are included.
- The gallery and usage commands are usable from the stated directories.
- Unfinished or unavailable work is clearly identified rather than hidden.

**The AI's job is to connect contracts, not merely choose tools:** app actions create evidence; capture creates media sources; markers identify story moments; templates and compositions turn those sources into layouts; renderers create files; verification proves the expected files arrived; delivery makes them usable.
