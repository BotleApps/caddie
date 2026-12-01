# Caddie launch media studio

Editable social graphics and Remotion videos using the Magic Cove identity and real app footage.

For the full production process, design rationale and instructions to adapt this system to another app, read the [media production playbook](../MEDIA-PRODUCTION-PLAYBOOK.md).

## Commands

Run from this directory after `npm ci`:

```sh
npm run dev                       # Remotion preview and editing
npm run lint                      # ESLint and TypeScript
node scripts/build-images.mjs     # 23 HTML/CSS graphics; no image-generation API
node scripts/render-videos.mjs    # 8 MP4 cuts, silent variants, WebM and GIF
node scripts/verify-media.mjs     # Dimensions, duration, codecs, audio, ending frames
node scripts/build-gallery.mjs    # Browse and download exports from a local HTML page
```

Render just one cut:

```sh
node scripts/render-videos.mjs Caddie-launch-vertical
```

Single-cut rendering does not produce the extra formats. The complete render command does. Completed MP4s are validated and reused on subsequent runs, so an interrupted batch can be resumed with the same command. Pass `--force` after changing source code to regenerate existing cuts.

## Saved sources

- `public/capture/guided-demo.mp4`: 49-second recording of the real Electron app, including typing, streamed planning progress, comparison, a choice, follow-up typing, budget, itinerary and checklist.
- `public/capture/timeline.json`: recorded event markers.
- `src/timeline.ts`: edit lengths and promotional copy; lengths must match the composition duration.
- `src/CaddieVideo.tsx`: responsive horizontal, vertical and square layouts, crops and animations.
- `scripts/build-images.mjs`: screenshot framing and original vector artwork.
- `public/audio/`: original synthetic ambient bed and logo chime; no voiceover.
- `public/fonts/`: bundled fonts and licenses.

Outputs are in [`../media/`](../media/README.md). FFmpeg must be available on PATH. Do not rerun app capture or asset preparation merely to render existing sources.

To deliberately re-record, run `npm run build` and `node scripts/capture-launch.mjs` from the repository root. It uses a temporary app profile and staged local model responses, not a live travel-price search.

## Disclosure

All prices and options are illustrative. The videos retain a guided-demo disclosure and edit playback speed. They do not claim live quotes, automatic bookings, customer counts or testimonials.

Remotion licensing: https://www.remotion.dev/license
