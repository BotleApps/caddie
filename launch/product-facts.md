# Product facts and approved claims

Checked against the repository and public release page on 30 November 2026.

Release-page recheck **25 December 2026**: GitHub Releases has published installers since **v0.2.1 (1 December 2026)**. The latest is **v0.4.0 (21 December 2026)**: macOS `.dmg` for Apple Silicon and Intel (signed with a Developer ID and notarized by Apple, see `mac-verification.txt`), Windows `.exe` (unsigned) and Linux `.AppImage`. The earlier "no published releases" note (2 December) was wrong by then and put a false "no installers yet" claim into launch copy.

> **Do not hand-maintain availability here.** Launchboard reads https://github.com/BotleApps/caddie/releases itself (daily and before every publish), tells the writing agents what is published, and blocks posts that contradict it. If this file and the Releases page disagree, the Releases page wins.

## Core positioning

**One line:** An open-source desktop workbench for turning travel research into an organised trip.

**Main contrast:** Instead of leaving an itinerary as chat text, Caddie keeps flights, stays, activities, choices and costs in an editable plan.

**Primary audience now:** travellers planning multi-stop or family trips, open-source enthusiasts and early testers. macOS users can install a signed build; Windows and Linux builds are early.

**Secondary audience:** developers interested in the Electron/React/SQLite architecture and the shared AI/Classic data model.

## Evidence-backed facts

| Claim | Evidence | Wording to use |
| --- | --- | --- |
| Apache-2.0 open source | [`LICENSE`](../LICENSE), [`package.json`](../package.json) | “Open source under Apache-2.0” |
| Desktop application | Electron main process, React renderer | “Desktop app” |
| Local trip storage | [`src/main/db.ts`](../src/main/db.ts), SQLite tables | “Trip data is stored locally in SQLite” |
| AI is optional | Classic mode and `useMode` in [`settings.ts`](../src/renderer/src/lib/settings.ts) | “Use Classic mode without an AI provider” |
| BYO provider | [`src/main/llm.ts`](../src/main/llm.ts), settings UI | “Connect Anthropic or an OpenAI-compatible endpoint, including a suitable local model” |
| Structured planning | `Trip`, `Stop`, `Item`, `TripOption` in [`types.ts`](../src/shared/types.ts) | “Compare and choose flights, stays and activities” |
| Party-aware costs | [`src/shared/domain.ts`](../src/shared/domain.ts) | “See package totals and per-person costs” |
| Shared research browser | [`src/main/browser.ts`](../src/main/browser.ts), Browse page | “A built-in browser for research alongside the plan” |
| Preparation and export | Prepare, Summary, Offers pages and PDF main module | “Packing checklist, trip summary and PDF export” |
| Human booking | Browser click restrictions and manual booking status | “You make the bookings; Caddie helps organise the decisions” |
| Current release | GitHub Releases | “Version 0.4.0 is on GitHub Releases” (check the Releases page for the latest) |
| macOS verified in this work | Local build, packaging and UI checks | “Tested on macOS” |
| Installers | GitHub Releases v0.4.0 assets | “Signed and notarized macOS installers; early, less-tested Windows and Linux builds” |

## Availability and cost

- Repository: https://github.com/BotleApps/caddie
- Demo and setup: https://github.com/BotleApps/caddie#readme
- Feedback: https://github.com/BotleApps/caddie/issues
- Releases: https://github.com/BotleApps/caddie/releases
- Published releases with installers: v0.2.1, v0.3.0, v0.4.0 (latest, 21 December 2026). macOS builds are signed and notarized; the Windows installer is unsigned.
- The app's source is free to use under its licence. Hosted model providers may charge for API usage. “Free AI forever” is not supported.
- No Caddie cloud account is required by the current local app. Provider accounts/keys may be needed for hosted AI.

## Privacy wording

Use: “Local-first storage, with your choice of AI provider.”

Do not say “nothing ever leaves your computer.” Hosted AI requests send relevant conversation/plan context to the configured provider. Browser research, maps and geocoding use network services. A local model reduces provider-bound traffic; it does not make every feature offline.

## Claims not established

No user counts, revenue, time-saved percentages, cheapest-price guarantees, model benchmarks, mobile app, team collaboration, cloud sync, tested Windows/Linux support or automatic booking claims.

The screenshots and walkthrough use **illustrative demo data**. They show the interface and workflow, not verified travel prices or a live model-performance benchmark.
