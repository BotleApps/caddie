# Hashnode

Research: R15. This is a separate technical angle, not a duplicate of the DEV article. Review it as the maintainer before publishing. Suggested tags: Electron, React, SQLite, Open Source.

Cover: [launch hero](../media/images/launch-hero.png). Inline comparison: [comparison gallery frame](../media/images/product-hunt-compare.png). To illustrate Classic mode, use the [real board screenshot](../../docs/media/board.png); the guided video does not show a mode-switch sequence. Use [image alt text](../media/images.json) for exported graphics.

## Article
```text
Title: One trip, two interfaces: keeping manual planning useful in an AI app

An AI interface can be a convenient way to create a plan. It should not be the only way to repair one.

That distinction shaped Caddie, an open-source desktop travel-planning project. It has a conversational interface, but also a Classic mode with forms, comparison tables and a decision board. Both work with the same underlying records.

The shared model

A trip contains stops. Each stay, activity or transport leg is represented as a need. A need can have several competing options, each with its own price, dates, details and status.

For example, changing a hotel choice is a change to the chosen option for a stay need. It is not an instruction to regenerate a whole travel essay and hope that the rest of the plan remains consistent.

Why the main process owns persistence

Caddie uses SQLite through the Electron main process. The renderer works through a typed preload API rather than opening the database directly.

This keeps storage and assistant operations on the same side of the process boundary. React can focus on the views and user interactions. Data-change events let the interface refresh when the plan changes through either route.

The important boundary is not “AI versus UI”. It is “operations on the plan versus the different ways people request them”.

Shared calculations are part of the product

Travel budgeting needs more than adding every displayed price. Some prices cover a group; others are per person, per night, or both. A stay also has dates that determine how many nights it covers.

Caddie's shared TypeScript layer handles these calculations and derives package and itinerary views. That avoids giving the AI interface one set of totals and the manual interface another.

It also makes those rules easier to test without starting a browser or calling a model. The repository contains unit tests for the shared domain layer and end-to-end tests for the interfaces.

Keep state inspectable

The assistant can research in a shared browser and make structured tool calls. The resulting options remain visible in the workbench. A person can review a source, compare alternatives, change dates and decide what belongs in the package.

That is especially important for travel information, where prices, availability and cancellation rules can change. Caddie is a planning aid, not a booking agent or a guarantee that a researched quote is current.

What local-first means here

Trip storage lives in local SQLite. Hosted AI still sends relevant context to the configured provider. Research, maps and geocoding also need the network. Classic mode works without a model, and suitable local models can connect through an OpenAI-compatible endpoint.

The current trade-off

The project is source-first. Running it takes more effort than opening a hosted website, and public installers have not been published yet. The current launch has been tested on macOS.

For early contributors, the repository includes the source, architecture notes and a short demo. The licence is Apache-2.0.

https://github.com/BotleApps/caddie

The design question I'd like feedback on: when an assistant can edit a complex object, which parts should always remain directly editable in the UI?

Disclosure: drafted with AI assistance from the project's source and documentation.
```

Optional demo embed: [60s horizontal walkthrough](../media/videos/caddie-walkthrough-60s-horizontal.mp4), after upload to a supported host. Caption it as a guided demo with staged responses, illustrative prices and edited timings. Keep claims about shared calculations and manual editing grounded in the source; the video is not a model-performance test.
