# Caddie Architecture

This document describes how Caddie is built: its processes, data model, IPC contract, AI assistant engine, research browser, shared domain logic and UI. For setup and day-to-day work, see the [developer guide](DEVELOPMENT.md).

Implementation reviewed: 1 December 2026. Versions below are the declared major versions in `package.json`, not a verification of installed binaries or the user's selected model.

Caddie is a **layered desktop monolith**: Electron's main process is the application backend, React is the interface, and SQLite is the local source of truth. AI chat and manual planning modify the same records. There is no separate production web server or cloud database required by the app.

### Technology stack

| Layer | Technologies | Role |
| --- | --- | --- |
| Desktop | Electron 45, Chromium, Node.js (project requires Node >=22) | App window, research browser, OS integration |
| Language | TypeScript 7 | Shared contracts, backend, frontend and domain logic |
| UI | React 19, Tailwind CSS 4, Radix UI | Components, styling and interaction primitives |
| Navigation and state | React Router 7 (`HashRouter`), Zustand 5 | Routes, trip state, UI state and settings |
| UI helpers | Lucide React, dnd-kit, CVA, clsx, tailwind-merge | Icons, drag and drop, component variants and class composition |
| Chat rendering | react-markdown, remark-gfm | Markdown assistant messages |
| Persistence | SQLite, better-sqlite3 13 | Local trips, options, messages, settings and geocache |
| AI transport | Native `fetch`, custom SSE parser | OpenAI-compatible and Anthropic streaming APIs |
| Maps | Leaflet 1, MapLibre GL 6, OpenFreeMap, Nominatim | Map interaction, vector basemap and geocoding |
| Documents | PDF.js (`pdfjs-dist`), Electron PDF printing | PDF import and itinerary export |
| Build and release | Vite 8, electron-vite 6, electron-builder 26, GitHub Actions | Bundles and desktop installers |
| Testing | Vitest 5, Playwright, custom smoke/live scripts | Domain unit tests and Electron integration tests |

## 1. Goals and constraints

- **Local-first persistence.** Trip data lives in a SQLite file on the user's machine. With a cloud LLM endpoint, assistant requests transmit trip context, conversation and relevant attachments/research results to that endpoint. Web research, remote photos, Nominatim geocoding and OpenFreeMap tiles also use the network. Local inference does not make these web features offline.
- **AI-assisted, human-controlled.** The assistant changes the plan through application tools. It is instructed never to book, pay or enter personal/payment details, and web content is marked untrusted. These are intended restrictions, not complete technical guarantees; see the browser and security sections for implementation gaps.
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
  subgraph R["Renderer (React, context-isolated, sandboxed)"]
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
  LLM -- "HTTP(S) / SSE" --> EXT[(LLM endpoint)]
  GEO -- "HTTPS" --> NOM[(Nominatim)]
```

| Context | Location | Responsibilities | Security settings |
| --- | --- | --- | --- |
| Main | `src/main/` | App lifecycle, SQLite, IPC handlers, LLM calls, assistant loop, research browser, geocoding, PDF export | Full Node access; API keys decrypted here only |
| Preload | `src/preload/index.ts` | Exposes a typed `window.api` bridge with `contextBridge` | Only the listed channels are reachable |
| Renderer | `src/renderer/` | React 19 UI, Tailwind 4, Zustand state, routing (HashRouter) | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; IPC handlers reject calls from any frame that is not the app's own UI; device/OS permission requests are denied |
| Research view | `WebContentsView` created in `browser.ts` | Real Chromium page for travel sites | `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, its own persistent session |

### Window and lifecycle (`src/main/index.ts`)

1. The user-data directory is `app.getPath('appData')/my-vacation-assistant` (`~/Library/Application Support/my-vacation-assistant` on macOS), which keeps existing trips working after the rename to Caddie. `WAYFINDER_USER_DATA` overrides it for tests or separate profiles. The database is `wayfinder.db` inside that directory.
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
| `src/shared/timing.ts`, `src/shared/meals.ts` | Timing dependencies, airport buffers and meal classification |
| `src/renderer/src/App.tsx` | Route table |
| `src/renderer/src/lib/store.ts` | `useTrip` (trip data) and `useUi` (UI state) Zustand stores |
| `src/renderer/src/lib/settings.ts` | Settings store |
| `src/renderer/src/lib/attachments.ts` | Local document extraction, image resizing and scanned-PDF rendering |
| `src/renderer/src/components/ui.tsx`, `src/renderer/src/index.css` | Reusable UI components, styling tokens and typography |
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
- **Option**: a candidate for a need. Price with unit (`total`, `per_person`, `per_night`, `per_person_per_night`), optional `pricedFor` (how many travellers a total covers), currency, rating (0–5), reviews, location, coordinates, `startAt`/`endAt`, pros, cons, notes, `scores` (location, comfort, flexibility, 0–10), `status` (including `rejected`), `selected` (the package choice), `recommendRank` and `recommendReason`. Also `prepare` (lines of what to bring or book in advance), `highlight` (a one-line "before you go" note for activities), `deals` (offers/discounts seen during research), and `cancellable` and `cancelBy` (booking cancellation terms, see 4.6). `source` distinguishes AI-created and manual options; `edited` tracks content fields the user changes on AI-created options, but does not itself prevent later AI updates.
- **Message**: a chat entry with role (`user`, `assistant`, `tool`), content, attachments, the `replies` offered after an assistant turn and, when the assistant is waiting on a decision, a `choice` (`ChoiceRequest`).

### 4.2 Storage schema

The database uses WAL journaling and enforces foreign keys. It is a hybrid schema: relational IDs and ownership links, with most entity fields stored as JSON. Item, option and message ownership is indexed; deleting a trip cascades to its related rows.

| Table | Columns | Notes |
| --- | --- | --- |
| `trips` | `id`, `data` (JSON) | Trip record. Stops are embedded in `data` |
| `items` | `id`, `trip_id`, `data` (JSON) | Need fields as JSON |
| `options` | `id`, `trip_id`, `item_id`, `data` (JSON) | Option fields as JSON |
| `messages` | Per-trip chat history, including attachment previews and extracted text | Survives reopening the trip |
| `settings` | `key`, `value` | LLM provider, base URL, model, output-token setting, UI mode, currency, home area and API key (normally encrypted; see section 11) |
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

This is a custom TypeScript tool-calling loop, not an external agent framework. One globally selected provider/model configuration serves the assistant across trips; cancellation is tracked per trip. There is no task-based model routing, multi-agent orchestration, LangChain/LangGraph, MCP tool runtime, embedding/vector database, RAG retrieval pipeline or fine-tuning pipeline in the current implementation.

The primary grounding mechanism is the current structured plan plus recent conversation and live browser-tool results. The LLM supplies judgement and proposed actions; shared domain functions calculate totals, weighted scores, package structure and planning warnings. The model does not receive direct SQL access or arbitrary code-execution tools.

### 6.1 Turn lifecycle

```mermaid
sequenceDiagram
  participant U as User (renderer)
  participant M as runAssistant
  participant L as LLM endpoint
  participant T as Tools (db / browser)
  U->>M: chat:send(tripId, text, attachments)
  M->>M: save user message, build history and system prompt
  loop up to MAX_STEPS (30)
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
    Note over M: ask_choice or a replies-only tool batch ends the turn
  end
  M-->>U: done (or error)
```

Key behaviours:

- **Persistence as it goes.** Each assistant text segment and each tool note is written to `messages` immediately, so an interrupted turn keeps its progress.
- **Abort.** `running` keeps one `AbortController` per trip. Starting a new turn or calling `chat:stop` aborts the previous one.
- **Step budget.** `MAX_STEPS` is 30 model/tool-loop iterations, not 30 individual tool calls. Calls within a response execute sequentially. With 12 or fewer steps remaining, the prompt warns the model to save its findings and stop. If the limit is reached, the assistant posts a continue note with "Continue" and "That is enough for now" replies.
- **Research guidance versus enforcement.** After six successful `web_search` calls, a prompt warning demands that the model stop searching and save options; execution does not block further searches. The three-research-calls-per-option rule is also prompt guidance. The 30-iteration loop is the hard ceiling.
- **Context budget.** History keeps the last 40 stored messages. Attached document text is shared within `DOC_TEXT_BUDGET` (40,000 characters). At most `MAX_IMAGES` (8) images are sent, and only with the current turn. `compactPageResults` keeps only the most recent `KEEP_PAGE_RESULTS` (4) browser-tool results in full. These are character/count limits, not a tokenizer-based budget for the entire prompt; the structured plan is included without an explicit size cap.
- **Conversation reconstruction.** Persisted tool notes become assistant `[action]` entries in later turns, and shown choice options are re-included as text. Raw tool results and full attachment images are carried in the active run, not reconstructed from durable tool-call records.
- **Tool results** are JSON. Errors are returned as `{ "error": "..." }` so the model can recover.
- **Replies.** `suggest_replies` stores short reply options on the latest assistant message. The renderer shows them as tappable chips.
- **Choices.** `ask_choice` stores a `ChoiceRequest` (question, options, optional per-option amount such as nights) as an assistant message. The loop ends after processing the current batch of tool calls; subsequent calls in that same batch are not automatically skipped. The renderer shows it as `ChoiceCard` until the user answers; the answer is sent as a normal user message ("My choice: …"). The prompt primarily uses it for foundation decisions (budget split, places, nights) and timing dependencies.
- **Budget split.** Before any option is searched the assistant proposes three split variations through `ask_choice` and saves the pick with `set_budget_plan`. In the UI, `askAssistant` intercepts the "Find ..." button prompts (`isFindPrompt`) while the trip has no split and opens `BudgetPlanDialog` first; the user can skip it or let the assistant propose. `add_option` returns a `budgetWarning` when an option is far above its range (stays are judged per night), so the model can swap it. `BudgetSplit` on the trip page shows each range against what is already chosen.

### 6.2 System prompt

`systemPrompt(tripId)` is rebuilt for each step. It contains:

- today's date and a brief status (missing destination, dates, budget, preferences; placeholder trip names)
- structured plan context as JSON: trip basics, party and billable counts, preferences, budget split and chosen costs, stops, needs and options with IDs, prices, scores, notes, and plan-check warnings. Generated preparation sections are represented by counts/timestamps rather than their full content; the browser contributes its URL/title, not page text (page text arrives through tools)
- behaviour rules: planning, research, attachment extraction, recommendation rules and the no-booking rule

The prompt is the main place where product behaviour is defined. Changes there should be checked with `npm run smoke` and `scripts/live-scope.mjs`.

### 6.3 Tools

The 27 tool definitions are declared in `assistant.ts` (`PLAN_TOOLS`, `BROWSER_TOOLS`, `REPLY_TOOL`, `CHOICE_TOOL`). Each has a function name, description and JSON-schema parameter declaration sent to the model.

| Group | Tools | Effect |
| --- | --- | --- |
| Trip configuration | `update_trip`, `set_budget_plan`, `set_home_area` | Save trip basics, soft category ranges and global home area |
| Structure | `add_item`, `update_item`, `remove_item`, `add_stop`, `update_stop`, `remove_stop` | Create and change needs and bases |
| Options | `add_option`, `update_option`, `choose_option` | Persist candidates and select a package option |
| Planning outputs | `set_day_notes`, `set_prepare_checklist`, `set_trip_summary`, `set_trip_passes` | Save itinerary notes and generated preparation content |
| Research | `web_search`, `browser_open`, `browser_read`, `browser_click`, `browser_fill`, `browser_scroll`, `browser_open_photo` | Drive the research browser and return facts/photos |
| Chat | `suggest_replies` | Attach reply chips to the last assistant message |
| Chat | `ask_choice` | Show a choice card and end the turn until the user answers |

Write tools can add a short action note to the conversation. Data writes trigger `data:changed`, so the UI refreshes.

Handlers parse tool arguments as JSON, perform selective validation and call repository/browser functions. Several item/option actions check ownership against the current trip; budget ranges and choice cards have explicit checks. There is no comprehensive runtime schema validator covering all arguments. Invalid JSON, unknown tools and execution failures are returned to the model as error JSON.

### 6.4 From a UI action to a visible plan change

1. A workspace button calls `useUi.askAssistant(prompt)`, or the user types into `ChatPanel`. Finding options without a budget split can first open `BudgetPlanDialog`.
2. `ChatPanel` consumes the pending prompt/attachments and calls `window.api.chat.send(tripId, text, attachments)`.
3. The preload invokes `chat:send`; `ipc.ts` starts `runAssistant` and broadcasts its `ChatEvent` callbacks.
4. The main process saves the user message, builds context, and calls `streamChat`. Text deltas stream into the chat panel through `chat:event`.
5. A requested `add_option` checks the need's ownership, records party details, creates an option with `source: 'ai'`, and returns its ID and any budget warning to the model.
6. The database emits `changed`; IPC broadcasts `data:changed`. `TripLayout` debounces refreshes by 60 ms, then `useTrip` reloads trip/items/options through the bridge.
7. React rerenders the same records in Trip, Compare, Board, Budget and Itinerary. Background geocoding can subsequently add coordinates for Map.

"Find stays", "Plan the days", "Compare options" and "Generate checklist" use this same pipeline with different prompts, not separate AI services. The model returns structured data to predefined UI components; it does not generate arbitrary React code.

## 7. LLM clients (`src/main/llm.ts`)

- **OpenAI-compatible**: `POST {baseUrl}/chat/completions` with streaming. The default base URL is `http://localhost:11434/v1` (Ollama).
- **Anthropic**: `POST {root}/v1/messages`. The client strips a trailing `/v1` from the base URL before building the path.
- **Model discovery** (`listModels`): `GET /models` for OpenAI-compatible endpoints and `GET /v1/models` for Anthropic.

### Configuration and provider adapters

- `SettingsPage` presents a provider picker (`src/renderer/src/lib/providers.ts`) mapped onto the two wire protocols, then saves protocol (`llmProvider`), base URL, key and model through IPC. The selected provider is derived from the saved protocol + base URL and is not itself persisted. "Connect & load models" performs discovery; it does not verify tool-calling or vision capabilities. The default is the Ollama URL above, but the model ID defaults to empty, so inference requires configuration.
- Built-in presets include Anthropic, OpenAI, Google Gemini and OpenRouter (hosted), Ollama (`http://localhost:11434/v1`), LM Studio (`http://localhost:1234/v1`), and local Anthropic/OpenAI proxies on port 6655, plus a Custom option. Each maps to one protocol and a default endpoint; these are endpoints the user must run or hold a key for. Caddie does not start a model server or download model weights.
- `LlmMessage` and `ToolSpec` are provider-neutral internal contracts. The OpenAI adapter sends `tool_calls`/tool messages and base64 image data URLs. The Anthropic adapter extracts system text, converts calls/results into `tool_use`/`tool_result` blocks, converts images into base64 source blocks and merges consecutive same-role messages.
- Requests use native `fetch`, not an OpenAI/Anthropic SDK. A custom SSE parser streams text and assembles partial tool-call JSON. API keys are read in main and sent in provider headers; they are not placed in prompts.
- Model discovery has a 10-second timeout. Chat requests use the run's abort signal rather than a fixed request timeout. HTTP failures surface to the UI; there is no automatic retry/backoff or provider failover layer.
- `llmMaxTokens` defaults to 8,192 and is clamped to 256–64,000. It is sent as Anthropic `max_tokens`, as `max_completion_tokens` to `api.openai.com`, and as `max_tokens` to other OpenAI-compatible servers. A 400 that names the parameter triggers one retry without it. There is no application-level usage/cost accounting.
- Tool calling is required for plan edits. Image/scanned-PDF interpretation also requires a vision-capable model; discovery does not filter models by those capabilities.

## 8. Research browser (`src/main/browser.ts`)

- A single `WebContentsView` hosts the research page. The renderer sets its position and size through `browser:setBounds`. While the assistant is working and no Browse tab is on screen, the view stays visible but parked off-screen, because a hidden view stops painting and stalls the agent.
- While the assistant works, the AI layout marks the canvas (tabs, controls and page content) `inert` and shows a Stop pill. When the run ends it navigates back to the route the request came from.
- It uses the persistent partition `persist:research`, so logins survive restarts, and it is sandboxed (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`).
- Agent tools:
  - `web_search` runs a DuckDuckGo HTML search and extracts up to ten titles, URLs and snippets; it falls back to page text when structured results are absent.
  - Page reads return up to 12,000 characters per call, URL/title, image URLs, and optionally up to 60 links. The model generally sees DOM-derived text and metadata, not browser screenshots.
  - `browser_click` clicks an element by its visible text or label.
  - `browser_fill` matches a field by label/placeholder/name and uses Chromium text input; it can press Enter to submit, except in booking or payment forms (see the guard below). Field matching falls back to the first visible input if no label matches.
  - `browser_open_photo` opens a previously collected photo to find a larger image URL. Browser reads list up to 12 images; option tool schemas allow ten, but the repository stores at most six unique HTTP(S) photo URLs.
  - `browser_scroll` moves the page up or down to load more results.
- **Automation implementation.** Browser tools use `webContents.executeJavaScript` and Chromium input events, not Playwright or a hosted scraping API. The persistent session lets the user handle login/captcha barriers and then ask the assistant to continue.
- **Safety guard.** `BLOCKED_CLICK` (pay, checkout, purchase, book now, reserve now, buy now and similar) is checked three times, all in code:
  - against the requested click text, before anything runs;
  - inside the page, against the matched element's label, before it is clicked. A submit button in a form that has password or card fields is also refused;
  - for `browser_fill`: password, `cc-*`, one-time-code, card-number, CVV and expiry fields are never filled. Enter is not pressed when the field's form, or with no `<form>` its nearest ancestor holding a button, has a `BLOCKED_CLICK` button or a secret field. The text is typed and the result says `submitted: false`.

  These are label heuristics, not a complete transaction boundary: a site that labels a payment button with unrelated words can still get past them, so the prompt rule and the user's own review still apply.
- `agentActive` is set while an agent browser tool runs, so the UI can show that the agent is driving.

## 9. Geocoding and export

- **Geocoding** (`geo.ts`): Nominatim search with `Accept-Language: en` and an identifying User-Agent. Requests are spaced at least 1.1 seconds apart. Results are cached in `geocache`. `locateOptions` geocodes the options of a need. `watchOptionLocations` listens for data changes and geocodes new or relocated options in the background, preferring the need's stop as the place hint, so the Map tab fills in as the assistant works; changing an option's location clears its old coordinates.
- **PDF export** (`pdf.ts`): builds an HTML itinerary and prints it to PDF through a hidden Electron window with JavaScript disabled.

## 10. Renderer

### 10.1 UI frameworks and component layer

Caddie uses **React + Tailwind + selected Radix primitives**, with its own component layer rather than a comprehensive Material UI/Ant Design theme. The dependencies resemble common shadcn-style building blocks, but the project does not declare a shadcn dependency.

| Technology | How it is used |
| --- | --- |
| React 19 | Pages, hooks and reusable components |
| Tailwind CSS 4 | Layout, spacing, colors and interaction styles; theme tokens live in `index.css` |
| Radix UI | Dialog, slider and tooltip primitives wrapped in `components/ui.tsx`; dropdown-menu and tabs packages are also declared |
| CVA (`class-variance-authority`) | Named component variants, such as button sizes and visual treatments |
| clsx + tailwind-merge | `cn` helper for conditional classes and conflicting Tailwind utilities |
| Lucide React | Icons throughout the workspace |
| dnd-kit | Drag-and-drop board interactions |
| react-markdown + remark-gfm | Markdown assistant-message rendering |
| Bricolage Grotesque + Instrument Sans | Locally bundled typography through Fontsource packages |

`components/ui.tsx` contains reusable controls such as Button, Card, Field, Input, Textarea, Select and Segmented. Some are styled native HTML controls (for example, Select), while interaction-heavy controls wrap Radix. Domain components such as `OptionCard`, `PackageCard`, `BudgetSplit` and `PrepareChecklist` build on that layer.

### 10.2 Routing, state and native surfaces

- **Routing** uses a `HashRouter`, with the route table in `App.tsx`.
- **State.** The `useTrip` and `useUi` Zustand stores live in `lib/store.ts`; settings have a separate store. SQLite is the durable source of truth, while these stores hold current snapshots and transient UI state. Trip data is reloaded when a `data:changed` event arrives.
- **Modes.** The `UiMode` type has three values: `auto`, `ai` and `classic`. The UI switches between the AI-first chat workspace and the classic views based on this setting.
- **Shared components** render the same domain objects (options, package, route) in each view.
- **AI-created interactions.** `ask_choice` populates `ChoiceCard`; `suggest_replies` populates reply chips. Option and preparation tools populate existing cards/checklists, not generated UI code.
- **Maps.** `MapPage` uses Leaflet for controls, markers and route polylines, and `@maplibre/maplibre-gl-leaflet` for a MapLibre vector basemap with the OpenFreeMap Liberty style (`https://tiles.openfreemap.org/styles/liberty`). Transport polylines connect geocoded endpoints; they are not calculated driving routes. The packaged `file://` page loads MapLibre's worker from a blob URL.
- **Research browser.** Browse positions a native Electron `WebContentsView`; it is not an iframe or a React web-browser implementation. Native view bounds and modal visibility must be coordinated with the React layout.

### 10.3 Attachments and document understanding

`lib/attachments.ts` preprocesses files locally before sending text/images through IPC to the assistant:

- Up to six attachments, at most 25 MB each. Supported inputs include images, PDFs and text-based formats such as Markdown, CSV, email, calendar, HTML and JSON.
- Images become JPEGs with a maximum dimension of 1,568 pixels plus a 240-pixel thumbnail.
- PDF.js extracts text from up to 40 PDF pages, capped at 60,000 characters. PDFs with little real text are treated as scanned; up to six pages are rendered as JPEGs for model vision.
- Main persists metadata, thumbnails and up to 60,000 characters of extracted text per attachment, but discards full image payloads from storage. Only the current turn sends full images, capped at eight across attachments; later history reuses extracted text within the 40,000-character document budget.
- There is no separate OCR service. Scanned-document extraction relies on the selected model's vision support. Full original files are not archived by this pipeline.
- The prompt asks the assistant to turn confirmations into structured booked/selected options and report unclear details or conflicts. Marking an option `booked` records an existing booking; it does not purchase anything on a travel site.

## 11. Security model

| Concern | Mitigation |
| --- | --- |
| Renderer access to Node | Chromium sandbox on, context isolation on, Node integration off. Only the typed `window.api` surface is exposed, and every IPC handler checks that the sender frame is the app's own page (`file://` or the dev server URL) |
| External navigation | Main window and research view guard `will-navigate`; new windows are handled by `setWindowOpenHandler` |
| API keys | Stored through Electron `safeStorage` as `enc:` values when a real keychain is available. Without one (including Linux's `basic_text` backend), the key is held in memory only until the app quits and is never written to disk; Settings shows this (`apiKeyPersistent: false`). Legacy `plain:` values are encrypted on first read, or moved to memory and wiped. Stored keys are not returned to the renderer; settings expose `apiKeySet`. Settings → Connect tries a draft endpoint without saving it, and only sends the saved key to the endpoint it was saved for |
| Prompt injection from web pages | System prompt marks page text as untrusted. This is instruction-based mitigation, not a separate action-approval/policy engine |
| Payments and bookings | Prompt forbids transactions. In code: booking/payment clicks are refused before clicking, secret fields are never filled, and Enter is not pressed in booking or payment forms; see section 8 |
| Tool arguments and trip scope | Handlers check that ids belong to the current trip. `update_trip` only accepts the fields its schema declares, and `add_option`/`update_option` drop ownership fields (`itemId`, `tripId`, `id`, `source`, `edited`, timestamps). Other values are not fully validated at runtime |
| Data sharing | Persistence is local, but a cloud endpoint receives included plan/conversation/attachment/research context. Location queries, remote images and map/research requests also leave the machine |

The main renderer is sandboxed and context-isolated with Node integration off; its preload only requires `electron`, so it runs under the sandbox. The separate research view is sandboxed, denies permissions other than fullscreen, and prevents downloads. No independent backend action-approval layer or undo transaction spanning an entire AI turn is implemented.

## 12. Testing

| Script | What it checks | Requirements |
| --- | --- | --- |
| `npm run typecheck` | TypeScript for main and renderer | None |
| `npm test` | Vitest unit tests for pure shared domain logic | Node environment; no running Electron app |
| `npm run test:e2e` | Playwright/Electron tests for classic and AI planning, tabs, browser photos and layout | Builds the app before running the harness |
| `npm run smoke` | Smoke test against a mock LLM | Builds the app before running the script |
| `scripts/live-check.mjs` | Live model check of trip planning against the web | `WAYFINDER_TEST_KEY` |
| `scripts/live-scope.mjs` | Live model check of planning scope | `WAYFINDER_TEST_KEY` |
| `scripts/check-packaged.mjs` | The packaged `Caddie.app` launches, stays running and creates its database | `npm run package` first |

Live scripts use a real model and need network access. Run them one at a time.

## 13. Build and packaging

- `electron-vite` builds the main, preload and renderer bundles into `out/`. The renderer uses React and Tailwind 4 plugins, with the `@` and `@shared` path aliases.
- `electron-builder` packages `out/**` and resources; native `.node` modules are unpacked from ASAR. Targets are macOS DMG (arm64/x64), Windows NSIS (x64), and Linux AppImage (x64), exposed through `dist`, `dist:win` and `dist:linux`.
- `electron-builder --mac --dir` produces `release/mac-arm64/Caddie.app`. `install:mac` re-signs it ad hoc and copies it to `/Applications`.
- The renderer is minified, and the Map tab (MapLibre and Leaflet) is a separate chunk loaded on demand.
- `package.json` `overrides` pin patched versions of build-tool dependencies (`tar` 8, `node-gyp` 13, `semver` 7.8, `minimatch` 11) until electron-builder ships them; tar 8 needs Node 22 or newer (CI uses 24). Remove them when upstream catches up. See `docs/REVIEW-2026-12.md` (S8).
- `postinstall` rebuilds `better-sqlite3` for Electron and runs `scripts/brand-electron.mjs`, which gives the dev binary the Caddie name and icon.
- `magic-cove/` holds the approved SVG sources and exports. `npm run icon` syncs Midnight desktop icons and the Porcelain interface mark, including Windows ICO and Linux PNGs (`scripts/make-icon.cjs`). `npm run icon:generate` re-renders the SVGs before syncing.
- `.github/workflows/release.yml` runs on version tags or manual dispatch, builds each platform on its own runner and publishes installers to GitHub Releases. Signing/notarization credentials are optional; builds can be unsigned. See `SIGNING.md` for setup.

## 14. Known limitations

- Packaging targets macOS, Windows and Linux, but declaring/building targets does not establish feature parity on every platform. Some UI copy and developer helpers remain Mac-oriented. OS keychain availability varies; without one the API key must be re-entered after each restart.
- Recommendation quality and tool use depend on the chosen model. Tool calling is required for edits; vision is required for screenshots/scanned PDFs. Discovery does not verify those capabilities.
- Browser transaction guards are label heuristics; prompt-injection mitigation and full runtime input validation still need hardening (sections 8 and 11). AI tool updates can bypass renderer overlap checks.
- Search/per-option limits are prompt guidance; only the 30-iteration loop is a hard execution cap. Context uses count/character limits rather than a complete token budget.
- There is one shared research browser/session. Per-trip cancellation does not isolate concurrent trips' browser state, and stopping an LLM request does not automatically cancel every in-progress browser operation.
- Booking sites change often. Research may fail on login walls or captchas, and the assistant is designed to hand control back to the user.
- Prices from web research are estimates unless the user verifies them.
- `better-sqlite3` must match the Electron version. After upgrading Electron, run `npm install` again so the postinstall rebuild runs.
- Nominatim is a shared public service. The 1.1-second spacing and cache keep usage within its policy, but heavy use should move to a dedicated geocoder.
