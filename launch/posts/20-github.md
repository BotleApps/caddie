# GitHub

Repository-native drafts. The public repo does not currently show a Discussions tab, so use the announcement text in a maintainer-approved channel or enable Discussions deliberately. Do not create an issue solely to simulate a discussion category.

Publishing prerequisite: the new launch media is currently local. Commit/push the selected files or upload them to an approved host before announcing their public availability. No repository or release publication is performed by these drafts.

Suggested announcement attachment: [60s horizontal walkthrough](../media/videos/caddie-walkthrough-60s-horizontal.mp4). README visual: [launch hero](../media/images/launch-hero.png). Optional small preview: [6s GIF](../media/videos/caddie-teaser-6s.gif). Keep large video hosting and repository size in mind; an uploaded attachment/hosted demo can be preferable to committing every export.

## Repository announcement
```text
Title: Caddie is ready for source-based feedback

Caddie is an Apache-2.0 desktop workbench for planning a trip. The source and setup instructions are available in this repository, with a guided workflow demo accompanying this announcement.

The app brings flights, stays and activities into an editable plan with comparisons, a package budget, itinerary, map and preparation checklist. Classic mode works without AI. An optional assistant can use a shared research browser and structured tools.

Start with the README for setup. This launch has been tested on macOS; public installer releases are not published yet.

Useful feedback includes:
• Setup problems with OS and reproduction steps.
• Confusing transitions between comparisons, choices and itinerary.
• Incorrect calculations with a minimal example.
• Accessibility issues or unclear labels.

Hosted model charges are separate. Local SQLite storage does not make network-backed features offline. The demo shows a typed brief, planning progress, a stay choice and the resulting budget, itinerary and checklist. Its local responses and travel data are staged, and timings are edited. Caddie does not book or pay.

Source and demo: https://github.com/BotleApps/caddie
Issues: https://github.com/BotleApps/caddie/issues
```

## Release-note draft · use only when publishing actual release assets
```text
Title: Caddie 0.2.0

Caddie is an open-source desktop travel planner with optional AI and local SQLite storage.

This version includes the Magic Cove identity, current product screenshots, launch artwork and guided workflow video cuts, alongside updated cross-platform icon assets.

The planning workspace supports flight/stay/activity comparisons, a package budget, itinerary, map, preparation checklist and PDF export. Classic mode remains available without connecting an AI provider.

Start with the README for setup and provider configuration. See the actual files attached to this release for the platforms distributed here. Hosted AI costs may apply; researched prices still need checking with providers.

Feedback and known issues: https://github.com/BotleApps/caddie/issues
```

The release-note block is prepared copy, not evidence that a tag or release exists. Add platform-specific installation instructions only for the binaries actually attached and tested.

Use the media sentence in release notes only if those files or links are actually included in the published release/repository. The [media production playbook](../MEDIA-PRODUCTION-PLAYBOOK.md) is documentation, not a new app feature or evidence of a public release.
