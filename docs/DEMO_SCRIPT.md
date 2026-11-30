# Caddie demo video — recording script

## Current README walkthrough

[Watch the recorded app tour](media/walkthrough.mp4). This silent, approximately
40-second capture shows the current Magic Cove branding across the real app's
home, trip, comparison, preparation, itinerary, budget, map and Classic board views.
It uses the illustrative Goa fixture in `scripts/demo-trip.mjs`, with an isolated
temporary profile and a local mock assistant.

Regenerate the screenshots with `npm run screenshots`, or both the screenshots
and MP4 with `npm run demo` (FFmpeg required). OpenFreeMap tiles require internet
access. The capture checks rendered map pixels before saving, and waits for local
fonts and images. Outputs are written to `docs/media/` only after the run succeeds.

The shot list below describes a longer, live-research demo for a future recording.

## Live-research recording plan

A ~60-second walkthrough that shows Caddie going from an empty trip to a finished,
bookable package. Goal: prove in under a minute that this *builds a plan*, not just chats.

**Tools:** any screen recorder (QuickTime, ScreenStudio, OBS, or `screen.studio` for auto‑zoom).
ScreenStudio/Screen Studio is ideal because it does the zoom + cursor highlight automatically.
Export at 1080p (or the app's native retina), then speed the slow stretches to **2×** in editing.

**Setup before recording**
- Run the app at a clean window size (~1600×1000) with AI mode on and a model configured.
- Use a realistic trip (Goa works well: 2 adults + 1 child + 1 senior, 20–24 Dec, ₹1.8L budget).
- Hide desktop clutter; use a plain wallpaper; full-screen or a tight window crop.
- Pre-stage a second trip that is *already fully planned* (the Goa package) so you can cut to
  finished views without waiting for live research on camera.

---

## Shot list

Each shot lists: what's on screen · camera move · speed · the one point it must land.

### 1. The hook (0:00–0:06) — real speed
- **Screen:** Home → click **New trip** → type into the chat:
  *"4 days in Goa in December, 2 of us plus my daughter and my dad, relaxed beach trip, budget around 1.8 lakh."*
- **Move:** zoom in on the chat input as you type; cursor highlight on **Start planning**.
- **Point:** you talk to it like a person. End the shot the instant the assistant starts replying.

### 2. It builds the skeleton (0:06–0:14) — **2× speed**
- **Screen:** the assistant adds stops, the route, and the needs; the Trip board fills in on the right.
- **Move:** slow pan down the Trip view as cards appear; brief zoom on the **party pill**
  ("2 adults · 1 child · 1 senior") and the **package card** totting up.
- **Point:** it's assembling a *structured* plan — stops, legs, stays — not writing an essay.

### 3. Real research (0:14–0:24) — **2× speed**, then real speed on the payoff
- **Screen:** click a quick reply like **"Research real stays on the web"**; the canvas flips to the
  Browser and the assistant drives a real booking/review page; then cut to the stay cards it saved.
- **Move:** keep the live browser at 2×; **zoom + highlight** on a saved stay card showing rating,
  price and a **"1 offer"** deal badge.
- **Point:** it reads the real web and captures real prices, photos and deals.

### 4. Compare your way (0:24–0:32) — real speed
- **Screen:** the **Compare** tab. Drag a priority weight (e.g. raise **Price** or **Location**);
  the "Best match" highlight moves.
- **Move:** zoom on the weights panel as you drag, then on the row that lights up as best.
- **Point:** it ranks against *your* priorities, not a generic score.

### 5. The whole plan (0:32–0:44) — **2× speed** across tabs
- **Screen:** quickly tour **Itinerary** (day-by-day with times and a "before you go" note),
  then **Map** (route with pins), then the **live budget** on the package card.
- **Move:** smooth tab-to-tab; a quick zoom on one activity's **"Before you go"** callout
  (e.g. "Modest dress for the churches").
- **Point:** every angle of the trip is covered and consistent.

### 6. Get ready to go (0:44–0:54) — real speed
- **Screen:** the **Prepare** tab. Show the **Trip summary**, scroll to **Passes & savings**
  (zoom on the Goa Heritage Pass with its senior/child pricing), then the **checklist** —
  tick one item on camera.
- **Move:** zoom + highlight the "Worth it for your group — senior discount" line, then the tick.
- **Point:** this is the part other tools skip — it tells you what to buy and pack.

### 7. Close (0:54–1:00) — real speed
- **Screen:** click **Export PDF**; show the clean printable itinerary. End on the app logo /
  the Trip view with the full green package card.
- **Overlay text:** "Caddie — the AI planner that builds the whole trip. Free & open source."
- **Point:** a finished, shareable plan — done.

---

## Editing notes

- **Speed:** keep *typing, research, and multi-tab tours at 2×*; keep *the payoff beats*
  (deal badge, best-match highlight, ticking the checklist, the PDF) at **real speed** so they register.
- **Zoom/highlight:** zoom on the 6–7 "point" moments above; don't zoom constantly — it's nauseating.
- **Length:** aim for 45–75s. Shorter is better for a README autoplay loop.
- **No audio needed** — short on-screen captions for each beat read better on GitHub (which mutes autoplay).
- **Format:** `.mp4`, H.264. For a README that *autoplays muted*, a silent `.mp4` under ~10 MB is ideal.

## Publishing the video

GitHub README images/videos work best when hosted by GitHub itself:

1. Open a new issue or a Release draft, drag the `.mp4` in; GitHub gives you a
   `https://user-images.githubusercontent.com/...` (or `https://github.com/.../assets/...`) URL.
2. Paste that URL on its own line in the README's **VIDEO SLOT** (see the comment there).
   GitHub renders it as an inline player. (A raw `.mp4` committed to the repo also works but
   bloats the clone; prefer the asset URL.)
3. Optionally keep a GIF fallback (`docs/media/demo.gif`) for environments that don't play video.
