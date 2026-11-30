# Caddie / Magic Cove

Two coordinated versions of the selected Caddie icon, with identical geometry.

- **Midnight / dark:** violet → pink → peach C on a midnight tile; pale-gold sun and sparkle; subtle glow.
- **Porcelain / light:** deeper violet → rose → orange C on a warm ivory/lilac tile; amber sun and sparkle; reduced glow for clarity.

## Assets

- `caddie-dark.svg`, `caddie-light.svg`: editable vector app icons, with transparent rounded corners.
- `caddie-{theme}-{size}.png`: app icons at 16, 32, 64, 128, 256, 512 and 1024 pixels.
- `caddie-{theme}.icns`: macOS icons with standard 1× and 2× representations.
- `caddie-{theme}-mark.svg`, `caddie-{theme}-mark-1024.png`: symbols on transparent backgrounds. Dark is tuned for dark surfaces; light for light surfaces.
- `magic-cove-preview.png`: side-by-side comparison, including actual-size previews.

The C, sun, waves and sparkle use vector shapes, without font dependencies.

## Regenerate

Edit either source SVG, then run `python3 export.py` in this folder. Requires `rsvg-convert` (librsvg) and macOS `iconutil`.

The two `.icns` files are separate assets; automatic appearance switching requires integration into the Caddie application.

## Project integration

Caddie uses **Midnight** for desktop/Dock icons and favicons, and the **Porcelain
transparent mark** in its light interface. The developer console uses the
Midnight transparent mark on its dark surface.

From the project root:

- `npm run icon` syncs these exports to app assets and creates Windows ICO and Linux PNG icon sets.
- `npm run icon:generate` runs this folder's SVG exporter, then syncs the outputs (macOS).
- `npm run brand` refreshes the development Electron bundle's name and icon.

The app uses a fixed Midnight desktop icon; the two colour variants are selected
by surface, rather than switching the desktop icon with the system appearance.
