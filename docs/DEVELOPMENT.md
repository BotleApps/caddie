# Caddie Developer Guide

This guide covers setting up, running, testing and extending Caddie. For how the system fits together, read the [architecture document](ARCHITECTURE.md).

## Prerequisites

- macOS (the packaging and key storage target macOS)
- Node.js (a current LTS release) with npm
- Xcode command-line tools (needed to build the native `better-sqlite3` module)
- Optional: an LLM endpoint for the AI features, such as [Ollama](https://ollama.com) on `http://localhost:11434/v1`, or an Anthropic API key

## Setup

```bash
git clone https://github.com/BotleApps/caddie.git
cd caddie
npm install
npm run dev
```

`npm install` runs `postinstall`, which:

1. rebuilds `better-sqlite3` against Electron (`electron-rebuild -f -w better-sqlite3`), and
2. runs `scripts/brand-electron.mjs` to apply the Caddie name and icon to the dev binary.

Re-run `npm install` after upgrading Electron or `better-sqlite3`, so the rebuild happens again.

### First run

1. Open **Settings** in the app.
2. Choose a provider (OpenAI-compatible or Anthropic), enter the base URL and API key if needed, and click **Connect & load models**.
3. Pick a default model. It must support tool calling, because the assistant acts through tools.

Keys are encrypted with `safeStorage` and stored in your macOS keychain. They are never written in plain text to the database.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Electron with the Vite dev server for the renderer (hot reload) |
| `npm run build` | Builds main, preload and renderer bundles into `out/` |
| `npm start` | Previews the production build (`electron-vite preview`) |
| `npm run typecheck` | Type-checks the Node side (`tsconfig.node.json`) and the web side (`tsconfig.web.json`) |
| `npm run smoke` | Builds, then runs `scripts/smoke.mjs` against the built app |
| `npm run screenshots` | Builds and recaptures all eight `docs/media/` screenshots using an isolated demo profile |
| `npm run demo` | Captures the screenshots plus a silent MP4 walkthrough (requires FFmpeg and access to OpenFreeMap tiles) |
| `npm run package` | Builds and produces `release/mac-arm64/Caddie.app` with electron-builder (`--mac --dir`) |
| `npm run install:mac` | Packages, ad-hoc signs the app, and copies it to `/Applications/Caddie.app` |
| `npm run icon` | Syncs the approved Magic Cove exports to all app assets; generates Windows ICO and Linux sizes |
| `npm run icon:generate` | Renders the Magic Cove SVGs and syncs app assets (macOS, Python 3, `rsvg-convert`, `iconutil`) |
| `npm run brand` | Re-applies the Caddie name and icon to the Electron dev binary |
| `npm run console` | Starts the local developer console (see below) |

### App icons

`magic-cove/` is the source of truth for Caddie's artwork. Midnight is used for the
desktop/Dock icon and favicon; Porcelain's transparent mark is used throughout the
light app interface. The dark developer console uses the Midnight transparent mark.

After updating the exported artwork, run `npm run icon`. It copies the approved
PNGs, SVGs and ICNS into `resources/`, `src/renderer/src/assets/` and `build/`, and
builds `build/icon.ico` plus `build/icons/linux/` from the supplied PNG sizes. It
requires only Node.js and works on every development platform.

To edit the artwork itself, update `magic-cove/caddie-dark.svg` and
`magic-cove/caddie-light.svg`, then run `npm run icon:generate` on macOS. Install
librsvg with `brew install librsvg` if needed. Run `npm run brand` afterward to
refresh the development Electron bundle, and restart the app. Packaged apps use
the new icons on the next package/build/install.

### Developer console

`npm run console` starts `dev-console/server.cjs` on `http://127.0.0.1:4590/`. If that port is busy it uses the next free port. Set `CONSOLE_PORT` to choose a port. The console also reports whether the Vite dev server (port 5173) and the LLM proxy (port 6655) are listening.

## Project layout

```
src/
  main/        Electron main process (Node): db, IPC, assistant, LLM, browser, geo, pdf
  preload/     contextBridge that exposes window.api
  shared/      Types and pure domain logic shared by main and renderer
  renderer/    React app (pages, components, Zustand stores)
scripts/       Build, smoke, live-check and packaging helpers
dev-console/   Local developer dashboard
docs/          This guide and the architecture document
build/, resources/   App icon and packaging assets
```

## Conventions

### Path aliases

The renderer (`electron.vite.config.ts`) resolves:

- `@` to `src/renderer/src`
- `@shared` to `src/shared`

Use `@shared/...` for code that both processes need (types, domain functions). Keep `src/shared` free of Node and Electron imports.

### Adding an IPC channel

1. Implement the function in the right main module (`db.ts`, `geo.ts`, and so on).
2. Add it to the `handlers` map in `src/main/ipc.ts` under a `group:action` name.
3. Add the method to the `Api` interface in `src/shared/api.ts`.
4. Wire the method in `src/preload/index.ts` so it calls `ipcRenderer.invoke` with the same channel name.
5. Call it from the renderer through `window.api`.

If the channel changes trip data, call the existing `dataEvents` emit path in `db.ts` so every window receives `data:changed`.

### Adding a field to a trip, need or option

1. Add the field to the type in `src/shared/types.ts`.
2. Give it a default in the normaliser for older rows (`normItem` or `normOption` in `db.ts`), so existing databases still load.
3. Update the form or card in the renderer and the `Api` types if needed.
4. If the assistant should use it, add it to the plan JSON in `systemPrompt()` and to the relevant tool schema in `assistant.ts`.

### Adding an assistant tool

1. Declare it with `fn(name, description, properties, required)` in `PLAN_TOOLS` (plan edits) or `BROWSER_TOOLS` (research) in `src/main/assistant.ts`.
2. Add a `case` for the name in `runTool`. Return a plain JSON-serialisable object. Throw an `Error` for bad input; the loop returns it to the model as `{ "error": ... }`.
3. Check that any ID the tool receives belongs to the current trip, the same way existing tools do.
4. Mention the tool and when to use it in `systemPrompt()` if the model needs guidance.
5. Run `npm run smoke`, and a live check if the change affects model behaviour.

Browser tools are listed in `BROWSER_TOOL_NAMES`, so the agent-active indicator and page-result compaction apply to them automatically.

### Changing domain logic

Pricing, scoring, route analysis, packaging and recommendations live in `src/shared/`. They are pure functions and can be reasoned about and tested in isolation. Update both the main process and the renderer by changing the shared module, not by copying logic.

### Styling

The renderer uses Tailwind CSS 4 and Radix UI primitives. Reuse the shared UI primitives in `src/renderer/src/components` before adding new ones.

## Testing

| Check | Command | Notes |
| --- | --- | --- |
| Types | `npm run typecheck` | Fast; run before every commit |
| Smoke | `npm run smoke` | Builds the app first, then runs `scripts/smoke.mjs` |
| Live model check | `WAYFINDER_TEST_KEY=... node scripts/live-check.mjs [shotsDir] [presetLabel] [modelName]` | Needs a real key and network access. Uses a temporary user-data folder |
| Live scope check | `WAYFINDER_TEST_KEY=... node scripts/live-scope.mjs [shotsDir] [presetLabel] [modelName]` | Same as above |
| Packaged app | `npm run package` then `node scripts/check-packaged.mjs` | Checks that the packaged app launches and creates its database |

Notes:

- Live scripts make real model calls, so they cost money and vary between runs. Run them one at a time.
- The live and smoke scripts use `WAYFINDER_USER_DATA` (a temporary folder), so they never touch your real trips.
- `scripts/smoke.mjs` sets `WAYFINDER_PDF_OUT` so PDF export can be checked.

### Isolating your data

Set `WAYFINDER_USER_DATA` to a folder path to run the app against a separate database:

```bash
WAYFINDER_USER_DATA=/tmp/wayfinder-test npm run dev
```

## Debugging tips

- **Main process logs** appear in the terminal running `npm run dev`.
- **Renderer logs** appear in the DevTools console of the app window.
- **Model traffic**: the assistant streams from `src/main/llm.ts`. Errors from the endpoint surface as `chat:event` errors in the chat panel.
- **Database inspection**: the SQLite file is `~/Library/Application Support/my-vacation-assistant/wayfinder.db` by default. Open it with any SQLite client. Keep the app closed while editing it by hand.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `NODE_MODULE_VERSION` mismatch for `better-sqlite3` | The native module was built for a different Electron or Node version. Run `npx electron-rebuild -f -w better-sqlite3`, or `npm install` again |
| Electron binary missing or fails to start after an interrupted install | Run `node node_modules/electron/install.js` |
| macOS asks for keychain access again | The keychain entry belongs to a different app name. Re-enter the API key in Settings |
| Developer console will not open on 4590 | Another process is using the port. Set `CONSOLE_PORT` |
| The assistant does not use tools | The selected model does not support tool calling. Pick a different model in Settings |
| Research browser shows a login or captcha | The site requires manual steps. Complete them in the research view, then ask the assistant to continue |

## Releasing

1. Run `npm run typecheck` and `npm run smoke`.
2. Run `npm run package`, then `node scripts/check-packaged.mjs`.
3. For a local install, run `npm run install:mac`.

The packaged app is ad-hoc signed. It is not notarised, so it is intended for local use.
