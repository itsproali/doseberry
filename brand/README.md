# Doseberry brand kit

The mark is a berry whose body is cut by a paw print: medication (a dose) for pets.
Every file here is generated. Change `scripts/generate.mjs` and regenerate; don't edit outputs by hand.

```bash
cd brand/scripts
npm install --no-package-lock && npm run generate
```

The script writes `brand/svg`, `brand/png`, and the app assets in `apps/mobile/assets`
(app icon, Android adaptive layers, splash, favicon, iOS 26 Icon Composer bundle `expo.icon`).

`brand/store/android` holds the Play Store images: phone screenshots taken with
`adb exec-out screencap` on demo data, cropped to 1080 × 2100 (status and navigation bars cut),
and `feature-graphic.png` (1024 × 500) from `node feature-graphic.mjs ../..`.
`brand/store/ios` holds the App Store 6.9" set (1320 × 2868), taken on the iPhone 18 Pro Max
simulator with `xcrun simctl io <udid> screenshot` (status bar set to 9:41 with `simctl status_bar`).

## Files

| File                                 | Use                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `logo-horizontal(-white)`            | Default lockup: headers, website, docs. `-white` for dark backgrounds.     |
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
