# Contributing to Caddie

Thanks for your interest in improving Caddie! It's a local-first trip-planning
desktop app with an AI assistant, and contributions of all sizes are welcome —
bug fixes, features, docs, and ideas.

This project is licensed under the [Apache License 2.0](LICENSE). By contributing,
you agree that your contributions are licensed under the same terms.

## Ground rules

- **Be kind.** Assume good faith, keep discussion focused on the work.
- **One concern per PR.** A focused change is easier to review and revert than a
  grab-bag. Bug fixes and refactors should be separate PRs.
- **Discuss big changes first.** For anything that adds a dependency, changes the
  data model, or reshapes the UI, open an issue before writing code so we can
  agree on the approach.

## Getting set up

See the [Developer Guide](docs/DEVELOPMENT.md) for the full walkthrough. The short
version:

```bash
git clone https://github.com/BotleApps/caddie.git
cd caddie
npm install        # runs postinstall: rebuilds better-sqlite3 for Electron
npm run dev
```

**Prerequisites:** Node.js (current LTS) + npm, and the toolchain to build the
native `better-sqlite3` module (Xcode command-line tools on macOS; build-essential
+ Python on Linux). An LLM endpoint (Ollama locally, or an Anthropic/OpenAI-compatible
key) is only needed to exercise the AI features — the Classic UI works without one.

## Before you open a pull request

Run these locally — they are the same checks a reviewer will expect to pass:

```bash
npm run typecheck     # must pass — both the Node and web TypeScript projects
npm run smoke         # builds the app, then runs the end-to-end smoke test
```

- **Types are non-negotiable.** `npm run typecheck` must be clean.
- **The smoke test** (`scripts/smoke.mjs`) drives the real app against a mock LLM and
  a local test site. If your change touches the UI or a flow it covers, make sure it
  still passes; if you add a user-facing flow, consider extending it.
- **AI behaviour** (prompt/tool changes) can't be fully tested by the mock LLM. If you
  change prompts or tools, say so in the PR and, if you can, verify with a real model
  (`scripts/live-check.mjs` — needs a key; see the Developer Guide).
- **UI changes:** include a screenshot or short clip in the PR. Verify in the running
  app, not just the type-checker.

## Coding conventions

The [Developer Guide](docs/DEVELOPMENT.md) has the detailed recipes. The essentials:

- **Shared logic lives in `src/shared/`** and must stay free of Electron/Node imports —
  it's imported by both the main process and the renderer. Pricing, scoring, routing,
  packaging and signatures are pure functions here; change them in one place.
- **Adding a field** to a trip/need/option: update `src/shared/types.ts`, give it a
  default in the normaliser in `src/main/db.ts` (so old databases still load), wire the
  UI, and — if the assistant should use it — add it to the plan snapshot and the tool
  schema in `src/main/assistant.ts`.
- **Adding an IPC channel:** implement in main, register in `src/main/ipc.ts`, add to the
  `Api` type in `src/shared/api.ts`, bridge it in `src/preload/index.ts`. If it changes
  trip data, emit the existing `data:changed` path so all windows refresh.
- **Adding an assistant tool:** declare it in `PLAN_TOOLS`/`BROWSER_TOOLS`, add a `case`
  in `runTool`, validate that any ID belongs to the current trip, and document it in the
  system prompt.
- **Styling:** Tailwind CSS v4 + Radix primitives. Reuse the UI primitives in
  `src/renderer/src/components` before adding new ones.
- **Keep diffs small and boring.** No speculative abstractions; prefer editing existing
  files over adding new ones.

## Commit and PR hygiene

- Write commit messages that explain the *why*, not just the *what*.
- Reference the issue a PR closes (e.g. "Fixes #42").
- Describe how you tested the change in the PR body.

## Reporting bugs and requesting features

Open a [GitHub issue](https://github.com/BotleApps/caddie/issues). For a
bug, include: what you did, what you expected, what happened, your OS, and the app/Node
versions. A screenshot or the terminal output from `npm run dev` helps a lot.

## Security

Please do **not** file public issues for security problems. Instead, report them
privately to the maintainer (see the repository's security policy or contact the owner
directly). The assistant treats web page content as untrusted and never books or pays —
if you find a way around either guarantee, that's a security report.
