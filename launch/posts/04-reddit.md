# Reddit

Research: R7. Site-wide spam guidance was readable; individual subreddit rules were not. These are **community-specific drafts to use only after checking the current rules**, not confirmation that any subreddit permits a launch post. Disclose your connection. Choose the best-fit community first.

## r/SideProject

### Title
```text
I built a desktop travel planner where the itinerary stays editable after the AI replies
```

### Body
```text
I'm the maker of Caddie, an open-source desktop app for putting a trip together.

The idea is to keep travel suggestions connected to actual decisions. A trip has stops, each stop has things to plan, and each flight/stay/activity can have several options. Choose an option and it becomes part of the package budget and itinerary.

It has a comparison view, day-by-day plan, map, packing checklist and PDF export. There's a shared browser for AI-assisted research, plus a Classic mode that works without an AI provider.

Trip data is stored locally in SQLite. If you connect hosted AI, relevant context goes to that provider. The app doesn't make bookings.

This is a source-first project, currently tested on macOS. There aren't public installers yet. The attached guided demo shows a brief being typed, the plan taking shape, a stay being chosen and the connected budget and itinerary. Responses and prices are staged examples, and timings are edited, not a live search benchmark. Source setup and the repository demo:
https://github.com/BotleApps/caddie

I'd appreciate feedback on one thing: is the comparison-to-itinerary flow clear enough, or would you still reach for a spreadsheet at that stage?
```

## r/opensource

### Title
```text
Caddie: Apache-2.0 desktop trip planning with local SQLite and optional AI
```

### Body
```text
Disclosure: I maintain this project.

Caddie is a desktop travel-planning workbench, built with Electron, React and TypeScript. The source is licensed Apache-2.0.

The planning data is structured as trips, stops, needs and competing options. The same records power comparisons, budget totals, the day-by-day itinerary and a decision board. Classic mode works without AI; an optional tool-calling assistant can research and update the plan.

It stores trip data in local SQLite and supports Anthropic or OpenAI-compatible model endpoints. Local storage does not make hosted AI or web research private/offline by default: those requests still leave the device.

Source, architecture notes and demo:
https://github.com/BotleApps/caddie

There are no public installer releases yet, and this launch was tested on macOS. Feedback on installation, accessibility and the separation of domain logic from the assistant would be useful. Reproducible issues and contributions are welcome.
```

## r/LocalLLaMA · workflow-feedback angle

### Title
```text
Open-source desktop trip planner with an OpenAI-compatible endpoint: looking for local tool-calling feedback
```

### Body
```text
I'm working on Caddie, a desktop travel planner that keeps flights, stays, activities and budget choices in a local SQLite database.

The assistant can connect to an OpenAI-compatible endpoint, so a suitable local model can drive the structured planning tools. Classic mode works without a model.

I'm interested in feedback on this kind of local tool-calling workload: maintaining dates and party details, adding competing options to the right need, and making targeted edits without rewriting the whole plan.

I haven't published local-model benchmarks or claimed that every model works equally well. Web research, maps and geocoding still need network access.

The source and demo are here:
https://github.com/BotleApps/caddie

If you try it, an issue with the model name, endpoint, OS and a small reproducible prompt would be much more useful than a general “works/doesn't work”. No public installers are available yet; setup is from source.
```

## Moderator enquiry when the rules are unclear
```text
Hi mods, I maintain an Apache-2.0 desktop travel planner called Caddie. I'd like to share a short demo and ask for specific feedback, with my involvement clearly disclosed. Is that appropriate here, and is there a designated thread or flair I should use?

For context: https://github.com/BotleApps/caddie
```

Do not present Caddie as a self-hosted web server in r/selfhosted. General travel communities may also be a poor fit for source-install software; check their relevance and rules rather than copying the SideProject post into them.

## Media by community

- **SideProject:** attach the [30s horizontal launch](../media/videos/caddie-launch-30s-horizontal.mp4) if native video is allowed. If posting text-only, replace “attached guided demo” with “guided workflow demo” only after hosting it; otherwise keep the existing repository-demo wording.
- **opensource:** use [launch hero](../media/images/launch-hero.png), or the [60s walkthrough](../media/videos/caddie-walkthrough-60s-horizontal.mp4) where permitted. Keep the source link and contribution angle.
- **LocalLLaMA:** prefer the [raw board screenshot](../../docs/media/board.png) or a permitted [60s walkthrough](../media/videos/caddie-walkthrough-60s-horizontal.mp4). If attaching the guided video, explicitly say it uses a scripted local endpoint, not the output or speed of a particular local model.
- For every attachment, retain the sample-data label. Do not post the same media/copy to multiple communities without checking their rules and relevance.
