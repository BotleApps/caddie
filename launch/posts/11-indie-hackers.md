# Indie Hackers

Research refreshed **2 December 2026**: R21–R22 in [the source register](../research-2026-12-02.md). The official About page emphasizes independent founders, transparent experiences and feedback; the composer requires sign-in. Share a concrete product decision, not a generic directory advert or an invented profitable-business story. No revenue/business model is established for Caddie.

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

## Discussion follow-up · only after actual replies
```text
One boundary in Caddie that I want to keep clear: an assistant can propose and organize options, but the traveller owns the final choice.

The manual comparison view and AI tools edit the same planning records. That means switching providers, changing a hotel or working without AI should not turn the trip into a different kind of object.

The open question is onboarding: how do you explain that flexibility without making a source-installed desktop app feel complicated before the first useful plan?

If you have built a product with both conversational and conventional controls, what helped users understand when to use each?
```

## Publishing checklist

- Sign in through [new post](https://www.indiehackers.com/new-post); choose the actual available context/group if the editor offers one. No title/body/native-video limits were verified while logged out.
- Keep the main post as a founder discussion about a real design trade-off. Do not invent revenue, customer interviews, growth figures or a launch result to fit the audience.
- Include one useful visual or actual hosted demo, with the source link as the trial path. Do not paste the whole media kit into one post.
- Answer the discussion before considering a follow-up. No repeated promotional posting or requests to manufacture votes.
