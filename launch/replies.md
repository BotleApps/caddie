# Reply bank

Use these as starting points and answer the person's actual question.

## Is it free?
```text
Caddie is open source under Apache-2.0. Hosted AI providers can charge for API usage. You can also use a suitable local model or plan manually in Classic mode without connecting AI.
```

## Where do I download it?
```text
The current starting point is the GitHub repo: https://github.com/BotleApps/caddie

It has the demo and source setup instructions. Public installers haven't been published yet.
```

## Is my data private?
```text
The trip database is local SQLite. If you connect a hosted model, relevant conversation and trip context goes to that provider. Web research and map services also use the network. Local-first storage does not mean every feature is offline.
```

## Does it book flights or hotels?
```text
No. It helps you research, compare, organise and track your choices. You make bookings with the provider and can record their status in Caddie.
```

## Why not use a chatbot or spreadsheet?
```text
The useful difference is the editable trip structure. Options belong to a stay, activity or transport need, and the chosen options feed the budget and itinerary. You can keep using the same plan manually in Classic mode.
```

## Does it work with Ollama?
```text
It can connect to an OpenAI-compatible endpoint such as Ollama. The chosen model needs to support the tool-calling workflow; quality and hardware requirements depend on the model. Classic mode doesn't need one.
```

## What about Windows and Linux?
```text
The project has packaging targets for both. The build and interface checks for this launch were run on macOS. I would welcome platform-specific testing reports with your OS and the steps to reproduce any issue.
```

## Are the prices in the demo real?
```text
The launch demo uses illustrative data to show the interface. It isn't a live-price benchmark. For an actual trip, confirm prices, availability and booking terms on the provider's site.
```

## Bug report acknowledgement
```text
Thanks for the detail. Could you add your OS, whether you used Classic or AI mode, and the steps just before it happened? The issue tracker is https://github.com/BotleApps/caddie/issues. Please leave API keys and personal booking details out of the report.
```
