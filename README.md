# Wayfinder

A local-first macOS app for planning trips with an AI assistant. Plan a whole package (travel, stays and activities) or a single piece, such as a hotel. Add options by hand or let the assistant find them, shortlist, compare, and build the final package.

## Highlights

- **AI-first chat** that reads and edits your plan through tools. It never books or pays.
- **Package card** showing what is chosen, what is still missing, and the total cost.
- **Compare, budget, itinerary, map and PDF export** for the finished plan.
- **Booking record** with cancellation terms, and a guard that stops chosen or booked activities from overlapping in time.
- **Research browser** shared with the assistant. Logins persist between sessions.
- **Attachments**: PDFs and screenshots of confirmations are read and turned into booked options.
- **Classic mode** with forms, a board and tables, for planning without AI.
- **Local data**: everything is stored in SQLite on your Mac.

## Quick start

```bash
npm install
npm run dev
```

Then open **Settings** (gear icon):

1. Choose a provider: **Anthropic API**, or **OpenAI-compatible** (Ollama, LM Studio, or a proxy).
2. Enter the API key if the provider needs one, then click **Connect & load models**.
3. Pick a default model. It must support tool calling, because the assistant works through tools.

Default OpenAI-compatible base URL: `http://localhost:11434/v1` (Ollama). Proxy examples: `http://localhost:6655/anthropic` and `http://localhost:6655/openai/v1`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Hot-reload development app |
| `npm run build` | Production bundle in `out/` |
| `npm run typecheck` | Type-check the main and renderer code |
| `npm run smoke` | Build, then run the end-to-end smoke test against a mock LLM |
| `npm run package` | Build `release/mac-arm64/Wayfinder.app` |
| `npm run install:mac` | Package, sign and install to `/Applications` |

See the [developer guide](docs/DEVELOPMENT.md) for every script, testing options and troubleshooting.

### Installing as an app

`npm run install:mac` builds a standalone `Wayfinder.app` with its own icon and copies it to `/Applications`. Run it again to update.

The first launch under the Wayfinder name may ask for macOS keychain access again, so you might need to re-enter your API key once in Settings. Trips are unaffected.

## How it works

- **Trip**: destinations, dates, travellers, budget, preferences and scoring weights.
- **Stops**: the places you stay, in order, with check-in and check-out dates.
- **Needs**: the slots in the package, such as a stay per stop, the transport legs, and activities.
- **Options**: candidates for a need, with price, rating, location, pros and cons. Each option moves from Ideas to Shortlist to Booked or Passed. The chosen option counts towards the package total. Booking records whether the option can be cancelled and until when. Chosen or booked activities and transport cannot overlap in time; if they would, change the start or end time.
- **Package card**: at the top of the Trip view. It shows which parts are chosen, which are open, and what the package costs. Gaps show Plan and Add buttons, and plan checks flag problems such as nights without a stay.

### Views

- **Trip**: route, travel, stays and activities, in date order.
- **Details**: all options for one need, with filters, sorting and per-option actions.
- **Board**: drag-and-drop kanban of options.
- **Compare**: side-by-side table with weighted scoring. The best value in each row is highlighted.
- **Budget**: totals per kind, per person and per day, with a projected range for undecided needs.
- **Itinerary**: day-by-day timeline. Activities show a category icon, their notes, editable start and end times, a "What to prepare" list and a comparison link. Each day has **Add activity** (title, times, place and prep list; saved as a chosen package item) and **Suggest with AI** (plans that day's activities). **Plan days with AI** plans the whole trip. The AI actions need a model configured in Settings. Each day has a **Book all** action that books the chosen items and skips any that overlap. Day notes hold the day's summary, show three lines by default and support `#` headings, `-` bullets and `**bold**`.
- **Map**: OpenStreetMap with a route through the package. Places are geocoded with Nominatim and cached.
- **Browse**: the research browser, which you and the assistant share. Log in yourself, then save or extract options from any page.
- **Export PDF**: a printable itinerary with the route, package and option details.

### Assistant

The assistant is a streaming chat that can see the whole plan. It changes the plan through tools for editing trip details, needs, options and day notes, suggesting replies, and researching on the web. It never books or pays: clicks on booking or payment buttons are refused, and web page content is treated as untrusted.

## Attachments and layout

- **Attachments**: drop in or paste booking confirmations, tickets, itineraries and screenshots. The assistant reads them and records confirmation details as booked options.
- **Conversations** are saved per trip and come back when you reopen it. "Clear conversation" deletes them.
- **Layout**: drag the divider between the chat and the trip view to resize it. Double-click to reset. You can switch between AI-first and Classic modes at any time from the top bar.

## Your data and privacy

- All trip data is stored in SQLite at `~/Library/Application Support/my-vacation-assistant/wayfinder.db`.
- API keys are encrypted with macOS `safeStorage` (the keychain).
- Web content is untrusted. The assistant is instructed to treat it as information, not commands.

## Known limitations

- macOS only.
- The selected model must support tool calling.
- Some booking sites block or challenge automated browsing. Complete the login or captcha yourself in the Browse view.
- Prices from research are estimates. Confirm them on the booking site.
- The packaged app is ad-hoc signed and intended for local use.

## Documentation

- [Developer guide](docs/DEVELOPMENT.md): setup, scripts, conventions, testing and troubleshooting.
- [Architecture](docs/ARCHITECTURE.md): process model, data model, assistant engine, security and build.

## Project layout

```
src/main      Electron main process: database, IPC, LLM clients, assistant, research browser, geocoding, PDF
src/preload   typed window.api bridge
src/shared    shared types and domain logic
src/renderer  React and Tailwind UI
scripts       build, smoke and live test helpers
docs          developer guide and architecture
```