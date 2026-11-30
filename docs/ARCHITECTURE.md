# Caddie Architecture

This document describes how Caddie is built: its processes, data model, IPC contract, AI assistant engine, research browser, shared domain logic and UI. For setup and day-to-day work, see the [developer guide](DEVELOPMENT.md).

## 1. Goals and constraints

- **Local-first.** All trip data lives in a SQLite file on the user's Mac. The only network calls are to the user's chosen LLM endpoint, the web (research browser, Nominatim geocoding) and OpenStreetMap tiles.
- **AI-assisted, human-controlled.** The assistant can read and change the plan through typed tools. It cannot book, pay or enter payment details. Web page content is treated as untrusted data.
- **Provider-neutral AI.** The same tool loop works with any OpenAI-compatible endpoint (Ollama, LM Studio, proxies) and the native Anthropic Messages API.
- **Two UI modes on one data model.** An AI-first chat workspace and a classic form/board/table UI share the same trip, need and option records.

## 2. Process model

Caddie is an Electron app with four runtime contexts.

```mermaid
flowchart LR
  subgraph Main["Main process (Node)"]
    IDX[index.ts<br/>window + lifecycle]
    IPC[ipc.ts<br/>channel registry]
    DB[(db.ts<br/>SQLite repo)]
    ASST[assistant.ts<br/>tool loop]
    LLM[llm.ts<br/>provider clients]
    BR[browser.ts<br/>research browser]
    GEO[geo.ts<br/>Nominatim]
    PDF[pdf.ts<br/>export]
  end
  PRE["preload/index.ts<br/>window.api"]
  subgraph R["Renderer (React, sandboxed by context isolation)"]
    UI[React pages and components<br/>Zustand stores]
  end
  RB["Research WebContentsView<br/>partition persist:research"]

  UI -- "window.api.* (invoke)" --> PRE
  PRE -- "ipcRenderer.invoke" --> IPC
  IPC --> DB
  IPC --> ASST
  IPC --> GEO
  IPC --> PDF
  ASST --> LLM
  ASST --> BR
  ASST --> DB
  BR --> RB
  DB -- "dataEvents 'changed'" --> IPC
  IPC -- "data:changed / chat:event / browser:state" --> PRE
  PRE -- "callbacks" --> UI
  LLM -- "HTTPS / SSE" --> EXT[(LLM endpoint)]
  GEO -- "HTTPS" --> NOM[(Nominatim)]
```

| Context | Location | Responsibilities | Security settings |
| --- | --- | --- | --- |
| Main | `src/main/` | App lifecycle, SQLite, IPC handlers, LLM calls, assistant loop, research browser, geocoding, PDF export | Full Node access; API keys decrypted here only |
| Preload | `src/preload/index.ts` | Exposes a typed `window.api` bridge with `contextBridge` | Only the listed channels are reachable |
| Renderer | `src/renderer/` | React 19 UI, Tailwind 4, Zustand state, routing (HashRouter) | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: false` on the main window |
| Research view | `WebContentsView` created in `browser.ts` | Real Chromium page for travel sites | `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, its own persistent session |

### Window and lifecycle (`src/main/index.ts`)

1. The user-data directory is `~/Library/Application Support/my-vacation-assistant`, which keeps existing trips working after the rename to Caddie.
2. The database and IPC handlers are set up at startup, then the main window is created.
3. External links are opened in the system browser, and navigation is guarded.

## 3. Module map

| Path | Purpose |
| --- | --- |
| `src/main/index.ts` | Window creation, app paths, startup and shutdown |
| `src/main/ipc.ts` | Maps channel names to handlers and broadcasts change events |
| `src/main/db.ts` | SQLite schema, repository functions, settings, API-key storage, geocache |
| `src/main/assistant.ts` | System prompt, tool definitions, tool execution, the multi-step run loop |
| `src/main/llm.ts` | `listModels`, `streamChat`, OpenAI-compatible and Anthropic streaming clients |
| `src/main/browser.ts` | Research `WebContentsView`: navigation, page reading, click, fill, scroll, guards |
| `src/main/geo.ts` | Nominatim geocoding with a 1.1 s rate limit and a persistent cache |
| `src/main/pdf.ts` | Builds a printable HTML itinerary and saves it as a PDF |
| `src/preload/index.ts` | `window.api` implementation over `ipcRenderer` |
| `src/shared/types.ts` | Shared TypeScript types for main and renderer |
| `src/shared/api.ts` | The `Api` interface that `window.api` implements |
| `src/shared/domain.ts` | Pricing, nights, scoring, weights, money and date formatting, UI option lists |
| `src/shared/route.ts` | Stop ordering, transport classification (arrival, transfer, departure), plan issue detection |
| `src/shared/package.ts` | Package summary: legs, nights covered, activities, line status, chronological sorting |
| `src/shared/itinerary.ts` | Places package options onto calendar days |
| `src/shared/overlap.ts` | Time windows for options and the clash check used to block overlapping bookings |
| `src/shared/recommend.ts` | Turns the assistant's `recommendRank` into capped picks per need |
| `src/renderer/src/App.tsx` | Route table |
| `src/renderer/src/lib/store.ts` | `useTrip` (trip data) and `useUi` (UI state) Zustand stores |
| `src/renderer/src/lib/settings.ts` | Settings store |
| `src/renderer/src/pages/` | Screens: Home, Settings, Trip layout, Board, Compare, Need, Budget, Itinerary, Map, Prepare, Browse |
| `src/renderer/src/components/` | Chat panel, option and package cards, dialogs, top bar, UI primitives |
| `scripts/` | `smoke.mjs`, `live-check.mjs`, `live-scope.mjs`, `check-packaged.mjs`, `make-icon.cjs`, `brand-electron.mjs` |
| `dev-console/` | Local developer console (`npm run console`) for running and monitoring scripts |

## 4. Domain model

### 4.1 Entities

```mermaid
erDiagram
  TRIP ||--o{ STOP : "has bases (embedded)"
  TRIP ||--o{ ITEM : "has needs"
  ITEM ||--o{ OPTION : "has candidates"
  ITEM }o--o| STOP : "tied to (stopId)"
  OPTION }o--o| ITEM : "fills"
  TRIP ||--o{ MESSAGE : "conversation"
```

- **Trip**: basics (dates; travellers as adults, children, infants and seniors; destinations; budget; preferences), a `budgetPlan` (soft min-max ranges for travel, stays and activities; food and shopping are deliberately outside it), scoring `weights` per criterion, day notes, the embedded `stops` array, and the generated Prepare content: a `summary`, a `prepareChecklist`, and `passes` (each with its generated-at timestamp and a signature of the legs it was built from, used to flag "outdated"). Per-person pricing multiplies by the *billable* travellers (adults + children + seniors) — infants are excluded (lap/free); see `billableCount` in `domain.ts`.
- **Stop**: a base where travellers stay, stored inside the trip record.
- **Item (need)**: a slot in the package. `kind` is `transport`, `stay` or `activity`. Has a title, requirements, optional `stopId`, dates, and `from`/`to` for transport legs.
- **Option**: a candidate for a need. Price with unit (`total`, `per_person`, `per_night`, `per_person_per_night`), currency, rating (0–5), reviews, location, coordinates, `startAt`/`endAt`, pros, cons, notes, `scores` (location, comfort, flexibility, 0–10), `status` (including `rejected`), `selected` (the package choice), `recommendRank` and `recommendReason`. Also `prepare` (lines of what to bring or book in advance), `highlight` (a one-line "before you go" note for activities), `deals` (offers/discounts seen during research), and `cancellable` and `cancelBy` (booking cancellation terms, see 4.6).
- **Message**: a chat entry with role (`user`, `assistant`, `tool`), content, attachments, the `replies` offered after an assistant turn and, when the assistant is waiting on a decision, a `choice` (`ChoiceRequest`).

### 4.2 Storage schema

The database uses WAL journaling and enforces foreign keys.

| Table | Columns | Notes |
| --- | --- | --- |
| `trips` | `id`, `data` (JSON) | Trip record. Stops are embedded in `data` |
| `items` | `id`, `trip_id`, `data` (JSON) | Need fields as JSON |
| `options` | `id`, `trip_id`, `item_id`, `data` (JSON) | Option fields as JSON |
| `messages` | Per-trip chat history, including attachment previews and extracted text | Survives reopening the trip |
| `settings` | `key`, `value` | LLM provider, base URL, model, UI mode, currency, encrypted API key |
| `geocache` | `query`, `lat`, `lng` | Caches Nominatim results, including misses (null coordinates) |

Reads fill in defaults for missing fields in older rows, so new optional fields generally do not need a schema migration.

### 4.3 Money and scoring (`src/shared/domain.ts`)

- `optionTotal` converts a price to a trip total using the option's own dates (falling back to the trip dates) and the traveller count. Nights are at least 1.
- `scoreOptions` gives each option a 0–10 score per criterion:
  - **Price**: the cheapest priced option scores 10; others score `minPrice / total * 10`.
  - **Rating**: `rating / 5 * 10`, capped at 10.
  - **Location, comfort, flexibility**: the judgement scores entered by the user or assistant.
- The overall score is the weighted average of the criteria that have a value and a weight above 0.

### 4.4 Routes and plan checks (`src/shared/route.ts`)

- `route.ts` classifies transport needs (arrival, transfers between stops, departure) and detects plan problems. A leg's ends come from its `from`/`to`, else from a title such as "Flight Bangalore → Greece"; a leg to or from the trip's destination as a whole counts as arrival or departure, and a leg without a date uses its options' dates. The Trip view surfaces these problems with a fix action.

### 4.5 Recommendations (`src/shared/recommend.ts`)

The assistant marks picks with `recommendRank` (1 = best). The cap depends on how many non-rejected options a need has:

| Options in need | Picks shown |
| --- | --- |
| 2–3 | 1 |
| 4–6 | 2 |
| 7 or more | 3 |

Needs with a single option show no recommendation.

### 4.6 Booking and overlaps (`src/shared/overlap.ts`, `BookingControl.tsx`)

- Booking sets `status: 'booked'` with `cancellable` (`true`, `false`, or `null` for unknown) and `cancelBy` (a date, only when cancellable). Moving an option to any other status clears both. Passing an option also clears `selected`.
- `windowOf` gives an option a time window only when `startAt` includes a time. A missing or invalid end defaults to one hour after the start. Date-only options have no window and never clash.
- `clashFor` returns the first other option that is chosen or booked and overlaps in time. Stays are ignored, since they span nights.
- The renderer checks this in the status control, the "Mark booked" action, the activity time inputs and the day **Book all** action. The day action skips clashing options and reports them. Assistant tool updates do not run this check, so the assistant can still create an overlap.

## 5. IPC contract

The renderer calls `window.api.<group>.<method>`. The preload forwards each call to `ipcMain.handle` on a channel with the same name. All handlers are registered in `src/main/ipc.ts`.

| Channel | Handler | Purpose |
| --- | --- | --- |
| `trips:list`, `trips:get`, `trips:create`, `trips:update`, `trips:remove` | `db.ts` | Trip CRUD |
| `items:list`, `items:create`, `items:update`, `items:remove` | `db.ts` | Need CRUD |
| `stops:create`, `stops:update`, `stops:remove` | `db.ts` | Stop CRUD |
| `options:list`, `options:create`, `options:update`, `options:choose`, `options:remove` | `db.ts` | Option CRUD and package choice. `options:update` records the content fields a user changes on an AI-suggested option in `edited`; assistant updates do not |
| `chat:page`, `chat:clear` | `db.ts` | Conversation history. `chat:page` returns the latest 30 messages, the page before a message (`before`), or everything from a message on (`since`); the chat panel loads older pages as you scroll up |
| `chat:send` | `runAssistant` | Starts an assistant turn for a trip |
| `chat:stop` | `stopAssistant` | Aborts the running turn |
| `settings:get`, `settings:set`, `settings:listModels` | `db.ts`, `llm.ts` | Configuration and model discovery |
| `browser:getState`, `browser:navigate`, `browser:back`, `browser:forward`, `browser:reload`, `browser:stop`, `browser:setBounds` | `browser.ts` | Research browser controls |
| `geo:lookup`, `geo:locateOptions` | `geo.ts` | Geocoding |
| `export:pdf` | `pdf.ts` | Save the itinerary PDF |

Events pushed from main to renderer:

| Channel | Payload | Emitted when |
| --- | --- | --- |
| `data:changed` | `tripId` | Any trip, item, stop or option write (through `dataEvents`) |
| `chat:event` | `ChatEvent`: `delta`, `segment`, `done`, `error` | During an assistant turn |
| `browser:state` | `BrowserState` (URL, title, loading, history, `agentActive`) | Navigation or loading changes, and when the agent starts or stops |

`broadcast` sends events to every open window.

## 6. AI assistant engine (`src/main/assistant.ts`)

### 6.1 Turn lifecycle

```mermaid
sequenceDiagram
  participant U as User (renderer)
  participant M as runAssistant
  participant L as LLM endpoint
  participant T as Tools (db / browser)
  U->>M: chat:send(tripId, text, attachments)
  M->>M: save user message, build history and system prompt
  loop up to MAX_STEPS (40)
    M->>L: streamChat(messages, tools)
    L-->>M: text deltas (chat:event delta)
    M->>M: save assistant text, emit segment
    alt no tool calls
      M-->>U: done
    else tool calls
      M->>T: run each tool, save a "tool" note
      T-->>M: result JSON
      M->>M: compact older page dumps, add a step-limit warning near the end
    end
    Note over M: suggest_replies as the last call ends the turn
  end
  M-->>U: done (or error)
```

Key behaviours:

- **Persistence as it goes.** Each assistant text segment and each tool note is written to `messages` immediately, so an interrupted turn keeps its progress.
- **Abort.** `running` keeps one `AbortController` per trip. Starting a new turn or calling `chat:stop` aborts the previous one.
- **Step budget.** `MAX_STEPS` is 40. Near the limit, the system prompt warns the model to save its findings and stop. If the limit is reached, the assistant posts a continue note with "Continue" and "That is enough for now" replies.
- **Context budget.** History keeps the last 40 stored messages. Attached document text is shared within `DOC_TEXT_BUDGET` (40,000 characters). At most `MAX_IMAGES` (8) images are sent, and only with the current turn. `compactPageResults` keeps only the most recent `KEEP_PAGE_RESULTS` (4) page reads in full.
- **Tool results** are JSON. Errors are returned as `{ "error": "..." }` so the model can recover.
- **Replies.** `suggest_replies` stores short reply options on the latest assistant message. The renderer shows them as tappable chips.
- **Choices.** `ask_choice` stores a `ChoiceRequest` (question, options, optional per-option amount such as nights) as an assistant message and ends the turn. The renderer shows it as `ChoiceCard` until the user answers; the answer is sent as a normal user message ("My choice: …"). The system prompt reserves it for foundation decisions (the budget split, which places, how long in each) and keeps hotel, flight and activity picks autonomous.
- **Budget split.** Before any option is searched the assistant proposes three split variations through `ask_choice` and saves the pick with `set_budget_plan`. In the UI, `askAssistant` intercepts the "Find ..." button prompts (`isFindPrompt`) while the trip has no split and opens `BudgetPlanDialog` first; the user can skip it or let the assistant propose. `add_option` returns a `budgetWarning` when an option is far above its range (stays are judged per night), so the model can swap it. `BudgetSplit` on the trip page shows each range against what is already chosen.

### 6.2 System prompt

`systemPrompt(tripId)` is rebuilt for each step. It contains:

- today's date and a brief status (missing destination, dates, budget, preferences; placeholder trip names)
- the full plan as JSON: stops, needs and options with IDs, prices, scores, and the research browser's current page
- behaviour rules: planning, research, attachment extraction, recommendation rules and the no-booking rule

The prompt is the main place where product behaviour is defined. Changes there should be checked with `npm run smoke` and `scripts/live-scope.mjs`.

### 6.3 Tools

The tool definitions are declared in `assistant.ts` (`PLAN_TOOLS`, `BROWSER_TOOLS`).

| Group | Tools | Effect |
| --- | --- | --- |
| Plan | `update_trip`, `set_budget_plan`, `remove_item`, `remove_stop`, `choose_option`, and the add and update tools for needs, stops and options | Write to the database through `db.ts` |
| Research | `web_search`, `browser_open`, `browser_click`, `browser_scroll`, and the page-reading and form tools | Drive the research browser |
| Chat | `suggest_replies` | Attach reply chips to the last assistant message |
| Chat | `ask_choice` | Show a choice card and end the turn until the user answers |

Write tools can add a short action note to the conversation. Data writes trigger `data:changed`, so the UI refreshes.

## 7. LLM clients (`src/main/llm.ts`)

- **OpenAI-compatible**: `POST {baseUrl}/chat/completions` with streaming. The default base URL is `http://localhost:11434/v1` (Ollama).
- **Anthropic**: `POST {root}/v1/messages`. The client strips a trailing `/v1` from the base URL before building the path.
- **Model discovery** (`listModels`): `GET /models` for OpenAI-compatible endpoints and `GET /v1/models` for Anthropic.

## 8. Research browser (`src/main/browser.ts`)

- A single `WebContentsView` hosts the research page. The renderer sets its position and size through `browser:setBounds`. While the assistant is working and no Browse tab is on screen, the view stays visible but parked off-screen, because a hidden view stops painting and stalls the agent.
- While the assistant works, the AI layout marks the canvas (tabs, controls and page content) `inert` and shows a Stop pill. When the run ends it navigates back to the route the request came from.
- It uses the persistent partition `persist:research`, so logins survive restarts, and it is sandboxed (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`).
- Agent tools:
  - `web_search` runs a DuckDuckGo HTML search.
  - Page reads return up to 12,000 characters per call.
  - `browser_click` clicks an element by its visible text or label.
  - `browser_scroll` moves the page up or down to load more results.
- **Safety guard.** `BLOCKED_CLICK` refuses any click or submit whose label matches pay, checkout, purchase, book now, reserve now, buy now and similar. The check runs on both the requested text and the matched element.
- `agentActive` is set while an agent browser tool runs, so the UI can show that the agent is driving.

## 9. Geocoding and export

- **Geocoding** (`geo.ts`): Nominatim search with `Accept-Language: en` and an identifying User-Agent. Requests are spaced at least 1.1 seconds apart. Results are cached in `geocache`. `locateOptions` geocodes the options of a need. `watchOptionLocations` listens for data changes and geocodes new or relocated options in the background, preferring the need's stop as the place hint, so the Map tab fills in as the assistant works; changing an option's location clears its old coordinates.
- **PDF export** (`pdf.ts`): builds an HTML itinerary and prints it to PDF through a hidden Electron window with JavaScript disabled.

## 10. Renderer

- **Routing** uses a `HashRouter`, with the route table in `App.tsx`.
- **State.** The `useTrip` and `useUi` Zustand stores live in `lib/store.ts`. Trip data is reloaded when a `data:changed` event arrives.
- **Modes.** The `UiMode` type has three values: `auto`, `ai` and `classic`. The UI switches between the AI-first chat workspace and the classic views based on this setting.
- **Attachments** are read in the renderer. PDFs are parsed with `pdfjs-dist`.
- **Shared components** render the same domain objects (options, package, route) in each view.

## 11. Security model

| Concern | Mitigation |
| --- | --- |
| Renderer access to Node | Context isolation on, Node integration off. Only the typed `window.api` surface is exposed |
| External navigation | Main window and research view guard `will-navigate`; new windows are handled by `setWindowOpenHandler` |
| API keys | Stored through `safeStorage` (macOS keychain) as `enc:` values. Plain values are only read for legacy entries. Keys are never sent to the renderer except as a `apiKeySet` boolean |
| Prompt injection from web pages | System prompt marks page text as untrusted. Only the user's messages are instructions |
| Payments and bookings | Blocked by the `BLOCKED_CLICK` guard and by the prompt rule. The agent never enters payment details |

## 12. Testing

| Script | What it checks | Requirements |
| --- | --- | --- |
| `npm run typecheck` | TypeScript for main and renderer | None |
| `npm run smoke` | Smoke test of the built app | A build (`npm run build`) first |
| `scripts/live-check.mjs` | Live model check of trip planning against the web | `WAYFINDER_TEST_KEY` |
| `scripts/live-scope.mjs` | Live model check of planning scope | `WAYFINDER_TEST_KEY` |
| `scripts/check-packaged.mjs` | The packaged `Caddie.app` launches, stays running and creates its database | `npm run package` first |

Live scripts use a real model and need network access. Run them one at a time.

## 13. Build and packaging

- `electron-vite` builds the main, preload and renderer bundles into `out/`. The renderer uses React and Tailwind 4 plugins, with the `@` and `@shared` path aliases.
- `electron-builder --mac --dir` produces `release/mac-arm64/Caddie.app`. `install:mac` re-signs it ad hoc and copies it to `/Applications`.
- `postinstall` rebuilds `better-sqlite3` for Electron and runs `scripts/brand-electron.mjs`, which gives the dev binary the Caddie name and icon.
- `magic-cove/` holds the approved SVG sources and exports. `npm run icon` syncs Midnight desktop icons and the Porcelain interface mark, including Windows ICO and Linux PNGs (`scripts/make-icon.cjs`). `npm run icon:generate` re-renders the SVGs before syncing.

## 14. Known limitations

- macOS only. The packaging target is `--mac`, and the keychain-based key storage is macOS-specific.
- Recommendation quality and tool use depend on the chosen model. The model must support tool calling.
- Booking sites change often. Research may fail on login walls or captchas, and the assistant is designed to hand control back to the user.
- Prices from web research are estimates unless the user verifies them.
- `better-sqlite3` must match the Electron version. After upgrading Electron, run `npm install` again so the postinstall rebuild runs.
- Nominatim is a shared public service. The 1.1-second spacing and cache keep usage within its policy, but heavy use should move to a dedicated geocoder.
