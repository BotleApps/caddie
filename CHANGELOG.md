# Changelog

## 0.4.0

A first-run and onboarding release. Your trips, options and settings carry over unchanged.

### Onboarding

- **Splash screen.** Caddie shows a short branded splash inside the window on launch, then moves on to your trips or to setup.
- **Guided setup in three steps.** Welcome, travel basics (default currency and home area), then planning mode: connect an AI provider, or start in Classic mode with no AI.
- **Replay anytime.** Open **Settings → Welcome guide & setup** to see the tour again.
- Existing profiles with trips or a configured model skip the setup automatically.

### Keychain

- **No Keychain prompt on launch.** Caddie touches the macOS Keychain only when you save an API key or when the assistant uses a saved key. Testing a connection uses the key in memory.

### Settings

- The AI Connection screen shows when a key will be stored in the Keychain.
- Choosing **AI** without a configured model opens the AI Connection section directly.

## 0.3.0

A security, speed and accessibility release. Your trips, options and conversations carry over unchanged.

### Safer research and keys

- **The assistant cannot submit bookings or payments.** It can still type into a booking page, for example dates or a search, but it will not press Enter in a form that books, pays or asks for card details. It never fills password or card fields, and booking buttons are refused before any click.
- **Your API key is sent only to the provider it was saved for.** In Settings, **Connect** now tries a provider without saving it. Nothing changes until you press **Save**.
- **API keys are never stored in plain text.** If your system has no keychain (some Linux setups), the key is kept only until you quit Caddie, and Settings tells you so.
- The app window now runs in Chromium's sandbox and denies camera, location and notification requests.

### Faster

- The app starts with about a fifth of the code it loaded before (913 KB instead of 4.3 MB). The map loads when you open the Map tab.
- Long chats no longer lag while the assistant is replying.
- Option cards load their photos as you need them.
- **Max reply tokens** in Settings now also applies to Gemini, OpenAI, OpenRouter, Ollama and LM Studio.

### Fixes

- Pressing Enter on a trip's delete button no longer opens the trip.
- A deleted trip shows "This trip no longer exists" instead of loading forever.
- Failed actions show an error instead of failing silently, and no button stays stuck.
- If you leave a trip while the assistant is working, the chat still shows it as busy when you come back.
- Double-clicking **Add option** adds it once. Closing the option dialog asks before discarding edits.
- Removing your API key asks first, and Settings asks before leaving with unsaved changes.
- Repeated notifications replace each other instead of stacking up.
- Compare shows dates as "20 Dec, 14:00".
- Quickly ticking checklist items no longer undoes earlier ticks.
- The map tells you when tiles cannot load.
- Typing Japanese, Chinese or other IME text no longer sends half-finished words.
- Hotel and flight names are no longer squeezed onto one word per line.

### Accessibility

- Text and buttons meet WCAG AA contrast. Muted text is slightly darker.
- Every card, button, slider and field has a name that screen readers announce.
- Cards can be opened from the keyboard through their title.
- The photo viewer works with Tab.
- Each screen has a page heading and labelled regions.

### For developers

- Node.js 22 or newer is required (`engines`).
- `package.json` `overrides` pin patched build-tool dependencies (`tar` 8, `node-gyp` 13, `semver` 7.8, `minimatch` 11) until electron-builder ships them.
- The smoke test covers the booking-form guards, and test selectors find the chat by its `Assistant` label.
- Full review notes: [docs/REVIEW-2026-12.md](docs/REVIEW-2026-12.md).
