# DEV Community

Research: R13–R14. Publish as a complete technical article, not a link-only announcement. Suggested tags: `opensource`, `typescript`, `electron`, `ai` (check current tag availability). Upload the [launch hero](../media/images/launch-hero.png) as the cover and the [workflow graphic](../media/images/linkedin-workflow.png) as an optional inline illustration. Use their alt text from [images.json](../media/images.json). AI-assistance disclosure is included.

## Article
```text
Title: A travel planner is more useful when the trip is data, not a chat transcript

A travel suggestion and a travel plan are different things.

“Stay near the beach” is useful advice. It does not tell an application which stay has been chosen, which dates it covers, how the price should be counted, or what should change when the traveller picks another option.

Caddie is an open-source desktop app built around that distinction. Its planning model is shared by an AI-assisted interface and a manual Classic interface.

1. Start with the records people need to edit

The core structure is Trip → Stops → Needs → Options.

A Trip holds dates, travellers, budget and preferences. A Stop is a base with check-in and check-out dates. A need, called Item in the code, is something to decide: a transport leg, a stay or an activity. Several TripOptions can compete for that need.

This is more useful than treating the entire itinerary as one generated document. A traveller can choose a hotel without rewriting every day note. A stay in the second destination has a stop ID rather than relying on its title to establish where it belongs.

The types are in src/shared/types.ts. The names are intentionally ordinary: they describe the decisions the person is making.

2. Calculate views from the same plan

The comparison page, package budget and itinerary read those records. Shared domain functions handle price units and party details. Route and itinerary modules derive the order and timing of the plan.

That matters because travel prices are not all the same kind of number. A total party price, a per-person fare and a nightly room price need different treatment. Putting this logic in the shared layer gives both interfaces the same calculation rules.

This is not a promise that an estimate matches a provider's final quote. It is a way to keep the app's own interpretation consistent and inspectable.

3. Make AI another way to edit, not the owner of the data

The assistant receives the plan and uses tools to add or update records. It can research through a shared Chromium view while the user sees the same desktop workspace.

Classic mode edits the same model through forms, comparisons and a board. Disconnecting the AI provider does not require converting the trip into a different format before it can be edited manually.

The implementation uses Electron's main process for SQLite and assistant work, a preload API bridge, and React for the renderer. Updates flow back to the interface through data-change events.

4. Be precise about local-first

The trip database is local SQLite. That is a storage choice, not a claim that all features are offline.

Hosted AI sends relevant conversation and plan context to the selected provider. Browser research, map tiles and geocoding make network requests. A suitable local model can be connected through an OpenAI-compatible endpoint, and Classic mode needs no model at all.

5. Keep the final decisions visible

Options can be compared, shortlisted, chosen and marked booked. Caddie helps organise these decisions; it does not complete bookings or payments. The preparation checklist and PDF export are downstream views of a plan the traveller can inspect.

Try the project

Caddie is Apache-2.0 open source. The repository has source setup instructions and a demo using illustrative data. This launch was tested on macOS; public installers have not been published yet.

Repository: https://github.com/BotleApps/caddie
Architecture: https://github.com/BotleApps/caddie/blob/main/docs/ARCHITECTURE.md
Shared model: https://github.com/BotleApps/caddie/blob/main/src/shared/types.ts

If you build optional-AI applications, how do you keep manual editing useful after the assistant has acted?

Disclosure: this article was drafted with AI assistance using the project source and documentation.
```

Optional video: the [60s horizontal walkthrough](../media/videos/caddie-walkthrough-60s-horizontal.mp4). Upload to a supported host before adding an embed; do not invent its URL. Caption: “Guided workflow demo with staged responses, illustrative data and edited timings, not a live-price search or model benchmark.” Do not claim the media demonstrates browser research, maps or PDF export; those features are discussed from source, not shown in this cut.
