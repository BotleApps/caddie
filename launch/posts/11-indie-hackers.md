# Indie Hackers

Research: R17. The observed audience discusses product decisions and practical trade-offs. This draft uses the project's actual design choices rather than invented growth or revenue.

## Title
```text
Building a travel planner where AI is optional, but the structured plan isn't
```

## Post
```text
I'm sharing Caddie, an open-source desktop trip planner, and I'd like feedback on a product decision: making the manual workflow a first-class part of an AI-assisted app.

The underlying model is a trip with stops, needs and competing options. A flight or hotel choice should still make sense when you reopen the app tomorrow, change your mind, or stop using the model provider.

That led to two interfaces over the same data:

• AI mode: describe the trip, research in a shared browser and update the plan through tools.
• Classic mode: use forms, a comparison table and a decision board.

Both feed the budget, itinerary, map and preparation checklist. Trip storage is local SQLite. Hosted AI still sends relevant context to the selected provider, and the user handles bookings.

The trade-off is onboarding. A source-first Electron app has more setup friction than a hosted website, especially when a user also wants to configure a model. The current launch is tested on macOS; public installers are not published yet.

The accompanying guided demo shows planning progress, a stay choice and the connected result. Responses and prices are staged examples, and timings are edited, not a model benchmark.

Repo and setup: https://github.com/BotleApps/caddie

For this stage, which would you prioritise: easier installation, better first-trip guidance, or richer comparison tools? I'm interested in the reasoning, especially if you've shipped an optional-AI product.
```

## Media

Use the [60s horizontal walkthrough](../media/videos/caddie-walkthrough-60s-horizontal.mp4) if native video is supported; otherwise use the [workflow graphic](../media/images/linkedin-workflow.png) and remove “accompanying guided demo” unless an actual hosted demo is included. Keep the discussion focused on product trade-offs, not media production volume.
