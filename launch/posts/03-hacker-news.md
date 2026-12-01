# Hacker News / Show HN

Research: R6. Submit from a maker account when you can stay for technical discussion. The project must be runnable; the source setup and Classic mode are the trial path.

## Title
```text
Show HN: Caddie, an open-source desktop travel planner with optional AI
```

## URL
```text
https://github.com/BotleApps/caddie
```

## First comment
```text
I made Caddie to put the output of travel research into an editable plan rather than leave it as chat text.

The data model is Trip → Stops → Needs → Options. A need can be a transport leg, a stay or an activity. Options can be compared, shortlisted, chosen and marked booked. The budget and itinerary are derived from those records.

It is an Electron/React/TypeScript app with a local SQLite database. AI is optional: Classic mode uses forms, a comparison table and a decision board. With an AI provider configured, the assistant edits the plan through tools and can research in a shared Chromium view.

There is no Caddie cloud account. Hosted model requests still send relevant context to your selected provider; maps and web research also use the network. A suitable local model can be connected through an OpenAI-compatible endpoint.

The source is Apache-2.0. The repo has local setup instructions and a short demo. This launch has been tested on macOS, and there are no public installer releases yet.

The app helps organise decisions; it does not book or pay. Prices and recommendations still need checking with providers.

The accompanying workflow video uses staged local responses and sample options, with edited timings. It demonstrates the interface and structured updates, not live search quality or model performance.

I'd welcome feedback on the data model, the boundary between the assistant and manual editing, and setup friction for a source-first desktop app.
```

## If asked “why Electron?”
```text
The current implementation combines a React workbench, local SQLite and a Chromium research view in one desktop process model. That makes the shared-browser workflow straightforward. It also means accepting Electron's footprint. I haven't published a memory or battery benchmark, so I wouldn't claim it is lightweight by native-app standards.
```

Avoid coordinated upvotes, a marketing-only landing page, and calling a minor version bump a new Show HN. Do not repost solely because an earlier submission received little attention.

## Media placement

Keep the submission URL as the runnable repository. The [90s horizontal demo](../media/videos/caddie-extended-90s-horizontal.mp4) can support the README or a hosted demo page **after it is actually uploaded**. Use the [launch hero](../media/images/launch-hero.png) as an optional README visual. HN has no native attachment step here; do not replace the trial path with a local gallery link.
