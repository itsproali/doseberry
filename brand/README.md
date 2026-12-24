# Doseberry brand kit

The mark is a berry whose body is cut by a paw print: medication (a dose) for pets.
Every file here is generated. Change `scripts/generate.mjs` and regenerate; don't edit outputs by hand.

```bash
cd brand/scripts
npm install --no-package-lock && npm run generate
```

The script writes `brand/svg`, `brand/png`, and the app assets in `apps/mobile/assets`
(app icon, Android adaptive layers, splash, favicon, iOS 26 Icon Composer bundle `expo.icon`).

`brand/store/<platform>/raw` holds the plain screen captures on demo data:

- Android: `adb exec-out screencap` on a Pixel 7 emulator (API 36, dark mode), cropped to
  1080 × 2200 (status and gesture bars cut).
- iOS: `xcrun simctl io <udid> screenshot` on the iPhone 18 Pro Max simulator, 1320 × 2868, with
  `simctl status_bar` set to a time that matches the app's greeting.

`node store-screenshots.mjs ../..` turns them into the store images in `brand/store/<platform>`
(Play 1080 × 1920, App Store 1320 × 2868): a caption under 20% of the height, the screen as a
frameless tilted card, its key part lifted out larger, and a pet illustration. Captions and the
lifted part of each screen live in the script. Both stores reject PNGs with an alpha channel; the
scripts flatten their output. `node feature-graphic.mjs ../..` writes the Play feature graphic
(1024 × 500) and `node app-store-header.mjs ../..` the App Store header (3840 × 1646).

`node blog-images.mjs ../..` draws the blog covers and in-post pictures (1200 × 630) into
`apps/web/public/blog-images`. A new post needs a cover there named after its slug.

## Files

| File                                 | Use                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `logo-horizontal(-white)`            | Default lockup: headers, website, docs. `-white` for dark backgrounds.     |
| `logo-horizontal-white-solid`        | White name and a white paw (not a cut-out): the website header.            |
| `logo-tagline(-white)`               | Horizontal lockup + "Pet medication reminders": store listing, decks.      |
| `logo-stacked(-white)`               | Square spaces: splash art, social avatars, onboarding.                     |
| `logo-horizontal-ink`, `-mono-white` | One-colour print, embossing, faxes, places that can't do gradients.        |
| `mark`, `mark-ink`, `mark-white`     | Symbol alone, 24 px and up.                                                |
| `mark-solid`                         | Colour mark with a white paw (not a cut-out): the in-app logo, any ground. |
| `wordmark(-white)`                   | Name only, when the mark already appears nearby.                           |
| `app-icon` / `-dark` / `-light`      | Store icon (berry gradient), plus dark and light alternates.               |
| `favicon`                            | Rounded tile for browser tabs.                                             |

Text is outlined (Sora SemiBold, SIL Open Font License), so the SVGs render the same everywhere.

## Colour

| Token      | Hex       | Role                          |
| ---------- | --------- | ----------------------------- |
| Berry 400  | `#FF6A95` | Gradient start, highlights    |
| Berry 500  | `#E8346E` | Primary brand colour, buttons |
| Violet 500 | `#8E3CF5` | Gradient end, accents         |
| Leaf 500   | `#12B886` | Leaf; "given" status          |
| Leaf 300   | `#5CEBB8` | Leaf highlight                |
| Ink        | `#120E1A` | Text on light                 |
| Night      | `#0F0B16` | Dark background               |
| Paper      | `#FFF7FA` | Light background              |

## Rules

- Keep clear space of at least half the mark's width on every side.
- Minimum size: mark 24 px, horizontal lockup 120 px wide.
- Don't recolour the gradient, stretch the mark, add effects, or put the colour mark on busy photos (use `mark-white`).
