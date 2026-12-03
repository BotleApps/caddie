# Product facts and approved claims

Checked against the repository and public release page on 30 November 2026.

Release-page recheck **2 December 2026**: the public GitHub Releases page still showed no published releases. Other source/feature evidence below retains its original review date; this recheck does not claim fresh cross-platform testing.

## Core positioning

**One line:** An open-source desktop workbench for turning travel research into an organised trip.

**Main contrast:** Instead of leaving an itinerary as chat text, Caddie keeps flights, stays, activities, choices and costs in an editable plan.

**Primary audience now:** technically comfortable travellers, open-source enthusiasts and early testers who can run a desktop project from source.

**Secondary audience after installer publication:** people planning multi-stop or family holidays who want their research, options and itinerary together.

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
| Current source version | `package.json` | “Current development version: 0.2.0”, not “release 0.2.0 is live” |
| macOS verified in this work | Local build, packaging and UI checks | “Tested on macOS” |
| Windows/Linux configuration exists | Electron Builder config and release workflow | “Packaging targets exist”; do not claim tested downloadable installers |

## Availability and cost

- Repository: https://github.com/BotleApps/caddie
- Demo and setup: https://github.com/BotleApps/caddie#readme
- Feedback: https://github.com/BotleApps/caddie/issues
- Releases: https://github.com/BotleApps/caddie/releases
- Public release page showed **no published releases** when checked. Local `release/` output is not a public release.
- The app's source is free to use under its licence. Hosted model providers may charge for API usage. “Free AI forever” is not supported.
- No Caddie cloud account is required by the current local app. Provider accounts/keys may be needed for hosted AI.

## Privacy wording

Use: “Local-first storage, with your choice of AI provider.”

Do not say “nothing ever leaves your computer.” Hosted AI requests send relevant conversation/plan context to the configured provider. Browser research, maps and geocoding use network services. A local model reduces provider-bound traffic; it does not make every feature offline.

## Claims not established

No user counts, revenue, time-saved percentages, cheapest-price guarantees, model benchmarks, mobile app, team collaboration, cloud sync, published installer availability or automatic booking claims.

The screenshots and walkthrough use **illustrative demo data**. They show the interface and workflow, not verified travel prices or a live model-performance benchmark.
