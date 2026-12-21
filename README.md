<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./magic-cove/caddie-dark-mark-1024.png" type="image/png" />
  <img src="./magic-cove/caddie-light-mark-1024.png" width="112" height="112" alt="Caddie Magic Cove icon" />
</picture>

# Caddie

**Stop copying AI travel advice into spreadsheets.**

An open-source, local-first desktop app where an AI assistant researches the real web and assembles your flights, stays, live budget, map, itinerary, and packing list into one structured trip.

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Platforms](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)](#-download--install)
[![Local First](https://img.shields.io/badge/Storage-Local%20SQLite-success)](#-privacy--safety-by-design)
[![BYO LLM](https://img.shields.io/badge/AI-Anthropic%20%7C%20OpenAI%20%7C%20Ollama-purple)](#-connect-an-ai-model)

[Download](#-download--install) · [See It in Action](#-see-it-in-action) · [How It Works](#-how-it-works) · [Privacy & Safety](#-privacy--safety-by-design) · [For Developers](#️-for-developers)

</div>

---

Most AI travel tools hand you a wall of text: *"Day 1: Visit the beach."* You still end up opening 20 tabs, checking real prices, and rebuilding the whole plan in a spreadsheet.

**Caddie is not a chatbot that talks about your trip. It's a workbench that assembles it.**

| Typical AI Travel Chatbots | Caddie |
| :--- | :--- |
| Paragraphs of generic suggestions | Structured **options** with real prices, ratings, dates, pros/cons & cancellation windows |
| Hallucinated prices and broken links | **Shared live browser** that researches real pages and never invents a URL |
| Rough cost guesses | **Live, party-aware budget** (adults, kids, infants, seniors) that updates with every pick |
| Cloud-hosted, account required | **100% local-first SQLite** — works with Claude, OpenAI, free local Ollama, or **no AI at all** |
| Stops once you have an itinerary | **Prepare tab** with trip brief, local passes/discounts, packing checklist & one-click PDF |

![From a single prompt to a structured Goa trip: live AI planning, stay comparison, budget and itinerary](docs/media/hero-demo.gif)

*Animated demos and screenshots show Caddie with illustrative demo data; prices are not live quotes.*

---

## 🎬 See It in Action

### Compare options side by side & track live party-aware budgets

Weigh stays, flights, and activities by your own priorities — every pick immediately updates the package total, per-person fare, and remaining budget.

![Compare options and live budget](docs/media/compare-budget.gif)

### Day-by-day itinerary, packing checklist, interactive map & decision board

Move seamlessly from a timed daily schedule to a checkable packing list, an interactive route map, and a full Classic kanban board.

![Itinerary, Prepare checklist, Map, and Classic Decision Board](docs/media/itinerary-prepare.gif)

### Smooth first-run onboarding (AI or Classic — Keychain only when needed)

Pick your default currency and home base, connect Gemini (free tier), local Ollama/LM Studio, Claude, or OpenAI — or skip AI completely in Classic mode.

![Splash screen and 3-step guided onboarding](docs/media/onboarding.gif)

<details>
<summary><strong>📸 View full-resolution static screenshots & HD MP4 walkthrough</strong></summary>

| Trip workspace | Compare options with your own weights |
| :---: | :---: |
| ![Trip view](docs/media/trip.png) | ![Compare view](docs/media/compare.png) |
| **Packing and preparation checklist** | **Day-by-day timeline with meals & clash checks** |
| ![Prepare tab](docs/media/prepare.png) | ![Itinerary view](docs/media/itinerary.png) |
| **Full route plotted on a map** | **Live, party-aware budget** |
| ![Map view](docs/media/map.png) | ![Budget view](docs/media/budget.png) |
| **Drag-and-drop decision board** | **AI home screen** |
| ![Board view](docs/media/board.png) | ![Home screen](docs/media/home.png) |

Prefer a single file? [Download the HD MP4 walkthrough](docs/media/walkthrough.mp4).

</details>

---

## ✨ What Makes It Different

* **Builds a package, not prose.** Every flight, stay, and activity is a structured candidate moving from *Ideas → Shortlist → Booked / Passed*.
* **Honest, party-aware budgeting.** Tracks adults, children, infants, and seniors separately, shows totals per kind/person/day, and projects ranges for undecided slots. Infants don't pay adult fares.
* **Shared research browser.** You and the assistant share the built-in browser — handle logins or captchas yourself, then let the assistant extract real prices, photos, and deals.
* **Drop in confirmations.** Drag or paste booking confirmations, tickets, or screenshots into chat — the assistant parses them directly into booked options.
* **Prepares you for departure.** Generates a trip summary, researches destination passes and family/senior discounts, and builds a checkable packing list that flags when your itinerary changes.
* **Catches real-world details.** Per-activity "before you go" notes (attire, must-brings, entry rules), per-option deals and offers, and a guard that stops chosen activities from overlapping in time.
* **Zero-AI Classic Mode.** Prefer manual control? Switch to Classic mode anytime from the top bar to plan entirely with forms, a kanban board, and comparison tables.

---

## 📦 Download & Install

Grab the latest installer from the [**Releases page**](https://github.com/BotleApps/caddie/releases/latest):

| OS | File | How to install |
| :--- | :--- | :--- |
| **macOS** | `.dmg` | Open and drag the app to **Applications** |
| **Windows** | `.exe` | Run the installer and follow the prompts |
| **Linux** | `.AppImage` | Make executable (`chmod +x`) and run |

<details>
<summary><strong>Seeing a security warning on Windows or unsigned builds?</strong></summary>

macOS `.dmg` releases from GitHub Actions are signed and notarized when signing credentials are configured. Windows `.exe` installers are currently unsigned, so Windows may show a "Windows protected your PC" warning:
* **Windows:** Click **More info** → **Run anyway**.
* **Unsigned macOS local builds:** Right-click the app → **Open** → **Open** again (or *System Settings → Privacy & Security → Open Anyway*).

</details>

---

## 🤖 Connect an AI Model

Open **Settings** (gear icon) to connect a model, or skip this step and use **Classic mode**:

1. Choose a provider:
   * **Anthropic** or **OpenAI** — direct, requires an API key.
   * **Google Gemini** and **OpenRouter** — hosted, requires an API key.
   * **Ollama** (`http://localhost:11434/v1`) and **LM Studio** — free local models, no key.
   * **Custom** — any other Anthropic or OpenAI-compatible endpoint.
2. Enter your API key (if required) and click **Connect & load models**.
3. Pick any model that supports **tool calling** (most modern models do).

---

## 🧭 How It Works

Every trip follows a simple, structured mental model:

> **Trip** *(dates, travelers, budget, scoring weights)* → **Stops** *(ordered destinations)* → **Needs** *(stays, transport legs, activities)* → **Options** *(comparable candidates)*

A **Package card** at the top of the Trip view tracks what is chosen, what is still open, what it costs, and flags gaps like nights without a stay or overlapping times.

### Workspace Views

| View | What it does |
| :--- | :--- |
| **Trip** | Complete route, transport legs, stays, and activities in chronological order. |
| **Compare** | Side-by-side matrix with your custom scoring weights (price, rating, location…) and highlighted winners. |
| **Board & Details** | Drag-and-drop kanban board plus filtered/sortable option lists with cancellation tracking. |
| **Budget** | Breakdown by category, per person, and per day, with projected min/max ranges for open needs. |
| **Itinerary** | Day-by-day timeline with editable times, overlap prevention, markdown day notes, *Suggest with AI*, *Plan days with AI*, and *Book all*. |
| **Map** | OpenStreetMap route through your package (geocoded via Nominatim and cached locally). |
| **Prepare** | On-demand **Trip Summary**, **Passes & Savings**, and categorized **Packing Checklist** with staleness alerts when legs change. |
| **Browse** | Shared research browser for logging into booking sites and extracting real options. |
| **Export PDF** | One-click printable itinerary with your route, package summary, and option details. |

*Tip: Drag the divider between Chat and the Trip workspace to resize, or double-click to reset. Conversations are saved per trip and return when you reopen it.*

---

## 🔒 Privacy & Safety by Design

* **Your trips never leave your machine.** All data lives in a local SQLite database (on macOS: `~/Library/Application Support/my-vacation-assistant/wayfinder.db`). The only outbound traffic is your configured LLM endpoint and web pages visited during research.
* **OS-encrypted secrets.** API keys are stored using Electron `safeStorage` (macOS Keychain, Windows DPAPI, Linux `libsecret`).
* **Never books. Never pays.** The assistant is hard-blocked from clicking booking or payment buttons.
* **Prompt-injection aware.** Web page content fetched during research is treated strictly as untrusted data, never as instructions.

---

## ⚠️ Known Limitations

* **Tool-calling required:** your chosen LLM must support tool calling to edit the plan.
* **Bot challenges:** some booking sites block automated browsing — complete logins or captchas yourself in the **Browse** tab.
* **Estimated prices:** researched prices are snapshots; always confirm final totals on the booking site.
* **Unsigned installers:** unless signing secrets are configured, macOS and Windows show an unverified-app prompt on first launch.

---

## 🛠️ For Developers

Built with **Electron, React, TypeScript, Tailwind CSS, and `better-sqlite3`**. Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

### Quick Start

**Prerequisites:** Node.js (current LTS), npm, and native build tools for `better-sqlite3` (Xcode CLI tools on macOS; `build-essential` + Python on Linux). An LLM endpoint is optional — the Classic UI works without one.

```bash
git clone https://github.com/BotleApps/caddie.git
cd caddie
npm install
npm run dev
```

### Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Hot-reload development app |
| `npm run build` | Production bundle in `out/` |
| `npm run typecheck` | Type-check the main and renderer code |
| `npm run smoke` | Build, then run the end-to-end smoke test against a mock LLM |
| `npm run screenshots` | Refresh the README screenshots using an isolated demo trip |
| `npm run gifs` | Record the animated README GIFs from the live app (requires FFmpeg) |
| `npm run demo` | Refresh screenshots and record an MP4 walkthrough (requires FFmpeg) |
| `npm run dist` | Build the macOS `.dmg` installer into `release/` |
| `npm run dist:win` | Build the Windows `.exe` installer (run on Windows) |
| `npm run dist:linux` | Build the Linux `.AppImage` (run on Linux) |
| `npm run install:mac` | Build a `.app` and install it to `/Applications` (local macOS dev) |

### Architecture at a glance

```
src/main      Electron main process: database, IPC, LLM clients, assistant, research browser, geocoding, PDF
src/preload   typed window.api bridge
src/shared    shared types and pure domain logic (pricing, scoring, routing, packaging)
src/renderer  React + Tailwind UI (pages, components, Zustand stores)
scripts       build, smoke and live-test helpers
docs          developer guide, architecture, signing and demo script
```

The assistant is a streaming chat that sees the whole plan and edits it only through tools (trip details, needs, options, day notes, the Prepare sections, and web research). It never books or pays — booking/payment clicks are refused and page content is untrusted.

### Build & release automation

Installers for all three platforms are built by GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) and attached to a GitHub Release when you push a version tag:

```bash
# bump the version in package.json, then:
git tag v0.1.0
git push origin v0.1.0
```

Each platform's installer is built on its own runner (you can't build a Windows `.exe` on a Mac, which is why this runs in CI). **Code signing is optional** — the workflow signs and notarizes when the secrets are present and falls back to unsigned builds otherwise. See [docs/SIGNING.md](docs/SIGNING.md) for the Apple Developer ID and Windows certificate setup.

### Documentation

* [Developer guide](docs/DEVELOPMENT.md) — setup, scripts, conventions, testing and troubleshooting
* [Architecture](docs/ARCHITECTURE.md) — process model, data model, assistant engine, security and build
* [Signing & notarizing](docs/SIGNING.md) — produce signed, trusted installers
* [Demo script](docs/DEMO_SCRIPT.md) — the walkthrough recording plan
* [Launch kit](launch/README.md) — researched platform-specific posts, assets and launch sequence
* [Contributing](CONTRIBUTING.md) — how to get set up and the checks to run

---

## 📄 License

Licensed under the [Apache License 2.0](LICENSE) — free to use, modify and distribute, including for personal use. See [NOTICE](NOTICE) for attribution.
