# Asset map

## Completed launch media kit

The expanded kit is in [`media/`](media/README.md), with a visual gallery at [`media/index.html`](media/index.html): 23 graphics, eight 15–90 second video cuts, silent versions, WebM exports and a GIF teaser. Horizontal, vertical and square layouts are included. Editable source and the saved guided recording are in [`media-studio/`](media-studio/README.md).

These new videos include prompt typing, visible staged planning progress, comparison and selection, connected planning views and a Magic Cove ending. They are labeled as guided demos with illustrative data and edited timings; they are not live-price searches.

## Channel-by-channel pairings

Paths refer to finished local files. Upload them in the publishing flow; do not paste a filesystem path as a public link. Follow each [draft's](README.md) detailed instructions. Image descriptions are in [images.json](media/images.json).

| Channel | Primary attachment | Secondary / follow-up |
| --- | --- | --- |
| Product Hunt | `media/images/product-hunt-{trip,compare,itinerary,prepare}.png`, in order | 60s horizontal walkthrough, if supported |
| DevHunt | Launch hero, only after fit confirmation | Comparison gallery frame and 60s walkthrough |
| Show HN | Repository URL; no native attachment | 90s horizontal demo in README/hosted page after upload |
| Reddit | 30s horizontal launch for SideProject if allowed | Hero for opensource; actual Classic board or explicitly staged demo for LocalLLaMA |
| LinkedIn | `media/videos/caddie-launch-30s-horizontal.mp4` | `media/images/linkedin-{compare,budget,workflow}.png`; square video alternative |
| Instagram | `media/videos/caddie-launch-30s-vertical.mp4` + `media/images/reel-cover-prompt.png` | Six numbered carousel cards; three numbered Stories |
| X | 30s horizontal launch on standalone/thread post 1 | Comparison gallery frame; 15s horizontal promo or 6s GIF |
| Threads | 30s vertical launch | Comparison gallery frame |
| Bluesky | Launch hero | LinkedIn workflow graphic |
| Mastodon | Launch hero with alt text | `docs/media/board.png` for Classic follow-up; check instance limits |
| Indie Hackers | 60s horizontal walkthrough if supported | Workflow graphic for image-only publication |
| DEV | Launch hero cover | Workflow graphic; 60s demo after supported hosting |
| Hashnode | Launch hero cover | Comparison gallery frame and actual Classic board |
| YouTube | 90s horizontal demo + `media/images/youtube-prompt.png` | Separate 30s vertical Short; `youtube-choice.png` alternative thumbnail |
| TikTok | 30s vertical launch + reel cover | 15s promo or 60s vertical walkthrough |
| Facebook | 30s square launch on Page | Launch hero for a relevant group |
| Peerlist | Up to four project covers: hero, Compare, Itinerary, Prepare | Actual hosted URL for 60s horizontal demo; check form requirements |
| Uneed | Launch hero and Trip gallery frame | 30s horizontal launch if supported |
| BetaList | Opaque icon and landscape gallery, after homepage/access readiness | Roughly 4:3 framing recommended; optional video must be a real YouTube URL |
| GitHub | Upload/host 60s horizontal demo before announcement | Launch hero or 6s GIF; avoid committing every large video blindly |
| Email | Resized hero linked to a real public demo | Optional GIF with static fallback; no assumed embedded MP4 playback |
| Communities | 30s horizontal for Discord/Slack; vertical for WhatsApp/Telegram | Hero if video is unsuitable; check group/file limits |
| Fazier | Icon, hero and gallery frames | 30s or 60s horizontal demo if supported; confirm source-only eligibility |
| MicroLaunch | Icon, hero and feature gallery frames | 60s horizontal demo or 30s preview; confirm submission/hosting requirements |

Use the [gallery](media/index.html) to locate/download these files. The 15s promo is abbreviated; 60s/90s cuts give the workflow more viewing time. YouTube chapters and short-video sequences match their specified cut, not every version.

### Caption disclosure

Use: “Guided demo with staged responses, illustrative data and edited timings. Not a live-price search.” Keep the embedded disclosure visible even on short-character platforms. Default videos have ambient music and a logo chime, with promotional text but no voiceover. They do not show map navigation, browser research, PDF export or the Classic board; those features exist in the application and separate screenshots.

## Existing approved files

| Asset | File | Use |
| --- | --- | --- |
| Midnight icon | [`caddie-dark-1024.png`](../magic-cove/caddie-dark-1024.png) | Listing logo, dark profile surface |
| Porcelain icon | [`caddie-light-1024.png`](../magic-cove/caddie-light-1024.png) | Light profile surface |
| Transparent mark | [`caddie-light-mark-1024.png`](../magic-cove/caddie-light-mark-1024.png) | Light title cards |
| Original desktop walkthrough | [`walkthrough.mp4`](../docs/media/walkthrough.mp4) | Existing repository demo; older source, not the new default launch attachment |
| Main trip view | [`trip.png`](../docs/media/trip.png) | Hero/gallery opening |
| Compare view | [`compare.png`](../docs/media/compare.png) | Decision-making feature |
| Budget | [`budget.png`](../docs/media/budget.png) | Costs and party-aware totals |
| Itinerary | [`itinerary.png`](../docs/media/itinerary.png) | Day-by-day planning |
| Map | [`map.png`](../docs/media/map.png) | Spatial overview |
| Prepare | [`prepare.png`](../docs/media/prepare.png) | Packing and arrangements |
| Board | [`board.png`](../docs/media/board.png) | Classic mode and decision status |
| Home | [`home.png`](../docs/media/home.png) | Entry point and trip brief |

The video is approximately 40 seconds, 1680×1050, H.264, silent. Screenshots are 1680×1050. All use illustrative data.

## Production instructions

- Product Hunt: resize the logo to the researched 240×240 recommendation if the current form requires it. Four framed 1270×760 exports are ready: Trip → Compare → Itinerary → Prepare. The separate LinkedIn budget graphic is not a fifth gallery-sized export.
- LinkedIn: upload the new 30s horizontal or square launch natively. The default export is not silent; use the explicitly named silent alternative if needed. Caption the staged data and edited timings.
- Instagram/TikTok/Shorts: use the new 1080×1920 launch or walkthrough edit in `media/videos/`, with panel close-ups. The original walkthrough below remains a horizontal source asset.
- Instagram feed: six 1080×1350 cards are ready in numbered order. Use card 01 for a single-image launch, or the full sequence as a carousel; add alt text from the manifest.
- Keep the Magic Cove identity and actual product UI. Do not add fake customer counts, ratings or testimonials to the visuals.

## Reusable alt text

**Trip:** “Caddie desktop app showing a sample four-night Goa trip, with an assistant conversation beside flights, stays, activity counts and the package budget.”

**Compare:** “Three sample Candolim stays compared by total cost, rating, location, comfort and flexibility, with one selected for the trip.”

**Budget:** “Caddie's sample trip budget showing package total, remaining budget, per-person costs and a breakdown of selected options.”

**Prepare:** “A grouped preparation checklist for a sample Goa trip, with documents, clothing, health items and pre-departure arrangements.”

## Public links

- Repository and demo: https://github.com/BotleApps/caddie
- Video file: https://github.com/BotleApps/caddie/blob/main/docs/media/walkthrough.mp4
- Issues: https://github.com/BotleApps/caddie/issues

Use native uploads where supported. No Product Hunt, DevHunt, YouTube, Instagram or TikTok publication URL exists in this kit.

The new `launch/media/` assets are local exports, not confirmed public repository files. Do not invent raw GitHub or video-host URLs for them. After publication, record actual URLs using the [launch tracking instructions](schedule.md) and add only those real destinations to posts/embeds.
