# Store listings (M15: ASO)

The copy lives in files, so there is one place to edit it:

| Store       | Source                                                                                          | How it gets there                                                             |
| ----------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| App Store   | `apps/mobile/store.config.json`                                                                 | Saved as a draft for 1.0.0 on 20 Dec 2026. Later: `eas metadata:push` (below) |
| Google Play | `apps/mobile/store/play/*.txt` (title, short description, full description, release notes)      | Paste into Play Console → Grow → Store presence → Main store listing          |
| Graphics    | `brand/store/ios`, `brand/store/ios/6.3`, `brand/store/android` (made by `brand/scripts/*.mjs`) | Uploaded to App Store Connect; upload to Play Console by hand                 |

`eas metadata:push` needs an App Store Connect API key with the **App Manager** role. The key used
for builds has the Developer role and gets a 403, so either make a second key or paste by hand.
It doesn't cover screenshots, App Privacy or the newer age-rating questions.

Keyword data from AppGazers, US stores, 19–20 Dec 2026 (popularity / difficulty, 0–100, higher
popularity and lower difficulty are better).

## Keyword research

| Keyword                 | App Store pop / diff | Google Play pop / diff | Use                            |
| ----------------------- | -------------------- | ---------------------- | ------------------------------ |
| pet medication tracker  | 98 / 22              | 100 / 40               | Primary (iOS name + keywords)  |
| dog medication tracker  | 98 / 22              | —                      | iOS: name + subtitle + keyword |
| pet medication reminder | 61 / 30              | 100 / 38               | Primary (Play title + short)   |
| pet reminder            | 92 / 32              | 93 / 32                | Both                           |
| pet pill reminder       | 60 / 28              | 98 / 44                | Both (subtitle, description)   |
| pet health tracker      | 99 / 36              | 100 / 38               | Description                    |
| pet care tracker        | 99 / 40              | 94 / 40                | Description                    |
| dog care                | 90 / 41              | 100 / 38               | Description only (broad)       |
| cat medication          | 34 / 41              | 38 / 33                | Low demand: description only   |
| pet schedule            | 100 / 41             | 100 / 42               | iOS keyword, Play description  |
| vet records             | 99 / 34              | —                      | iOS keyword                    |
| puppy tracker           | 98 / 36              | —                      | iOS keyword                    |
| pet meds                | 84 / 47              | 87 / 30                | Play title, iOS keyword        |
| pet medicine            | 69 / 34              | 87 / 43 (reminder)     | iOS keyword, Play description  |
| dog medicine            | 36 / 41              | 86 / 29                | Play description               |
| flea reminder           | 37 / 16              | —                      | iOS keyword (easy, low demand) |
| heartworm reminder      | 26 / 20              | —                      | Description only               |
| pet vaccine tracker     | 71 / 30              | 100 / 39               | Not used: no vaccine feature   |
| pet sitter              | 98 / 55              | —                      | iOS keyword (sitters log too)  |

What the top results look like: small apps with a handful of ratings (median 2–33 ratings on
iOS for the medication terms), several rated under 4★. A steady stream of honest 5★ reviews
moves us up quickly, hence the review prompt in the app (7 Given doses in a row, at most every
120 days, never after a skip).

Our angle, which no top-10 app leads with: **shared household logging** (“did someone already
give the pill?”). Put it in the first line of every description and in screenshot 2.

## App Store (iOS)

| Field                       | Text                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name (30)                   | `Doseberry: Pet Medication`                                                                                                                                  |
| Subtitle (30)               | `Dog & Cat Reminder + Tracker`                                                                                                                               |
| Keywords (100), US          | `pill,log,diary,health,care,schedule,vet,records,medicine,meds,puppy,planner,insulin,flea,sitter,dose`                                                       |
| Keywords (100), UK          | `tablet,worming,flea,treatment,log,diary,health,care,records,schedule,vet,medicine,meds,puppy,insulin`                                                       |
| Keywords (100), Australia   | `pill,tick,worm,log,diary,health,care,planner,journal,history,medicine,meds,puppy,kitten,family,dose`                                                        |
| Countries                   | 147: everywhere except the EU (needs trader status under the Digital Services Act) and China mainland (needs a security assessment and an AI-content filing) |
| Accessibility label         | Dark Interface only. Add VoiceOver and Larger Text after testing them on a device                                                                            |
| Category                    | Primary: Lifestyle · Secondary: Productivity                                                                                                                 |
| Age rating                  | 4+                                                                                                                                                           |
| Support URL / Marketing URL | `https://doseberry.mdali.dev/support` / `https://doseberry.mdali.dev`                                                                                        |
| Privacy policy URL          | `https://doseberry.mdali.dev/privacy`                                                                                                                        |

Why not Medical as the second category: Doseberry gives no medical advice, and the category
invites medical-app review questions. It doesn't affect search, only browsing.

Why this subtitle: with the name it spells “pet medication tracker” (98 / 22) and “pet reminder”
(93 / 32), the two easiest terms with real demand. The freed keyword space went to `log` (“pet
log”, 100 / 25), `diary` (“pet diary”, 97 / 26) and `planner` (“pet planner”, 91 / 32). “Pet
feeding tracker” scores well too, but we have no feeding feature. The UK and Australian listings
are in English like the app, use local words (tablet, worming) and have their own keywords. Scores
are AppGazers popularity / difficulty, iOS US, December 2026.

Keywords rules: no spaces after commas, no words already in the name or subtitle (Apple
combines them), no competitor or brand names, no feature we don't have.

## Google Play

| Field                   | Text                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------- |
| App name (30)           | `Doseberry: Pet Meds Tracker`                                                      |
| Short description (80)  | `Pet medication reminder & dog and cat medicine tracker. Share doses with family.` |
| Category                | Lifestyle                                                                          |
| Tags                    | Calendar, House & home, Lifestyle, Productivity (Google's list has no pet tag)     |
| Contact email / website | `doseberry@mdali.dev` / `https://doseberry.mdali.dev`                              |

Play re-check, 25 Dec 2026 (AppGazers, Google Play US, popularity / difficulty):

| Keyword                                                                 | Play pop / diff        | Where                          |
| ----------------------------------------------------------------------- | ---------------------- | ------------------------------ |
| pet medication tracker / reminder                                       | 100 / 36 · 38          | Short description, description |
| pet medicine tracker · pet medicine app                                 | 100 / 32               | Short description, description |
| dog medicine tracker                                                    | 100 / 29               | Short description              |
| pet meds app · pet meds                                                 | 94 / 30 · 86/30        | Title                          |
| pet reminder · pet reminder app                                         | 93 / 32 · 100/38       | Description                    |
| pet care diary · pet records · cat medicine                             | 100/29 · 93/35 · 93/34 | Description                    |
| pet meds reminder (the old title tail)                                  | 23 / 47                | Dropped: little demand         |
| pet medication app, dog medication, family pet care, heartworm reminder | 38 / 28–34             | Low demand                     |

The title carries the words Google weighs most (pet, meds, tracker); "Pet Medicine Tracker" would
be 31 characters with the brand. The short description adds medication, reminder, medicine, dog
and cat, so the main phrases are covered across the two fields. Four other small apps already end
their names in "Pet Meds Reminder". "Pet tracker" (100 / 37) is mostly
GPS-collar searches, so it is not a target. Not used: "pet
feeding reminder" (86 / 32), because there is no feeding feature.

Google indexes the full description, so Play has its own longer text. Apple doesn't, so the App
Store text is shorter and written to convince.

Check every claim against the app before changing either text. Two were wrong in the first draft:
Given and Skip on a notification open the app, and the export is a data file, not a vet report.

## Screenshots

Six per store, in this order: Never miss a dose (Today) · Share the care (Household) · Know who
gave it (History) · Every pet, every med (pet page) · Any schedule (reminder times) · Follow your
vet’s plan (medication).

- App Store Connect: the 6.3" set (1206 × 2622) is required, the 6.9" set (1320 × 2868) is optional.
  Both are uploaded. No iPad set: `supportsTablet` is off.
- App Store header (top of the product page, iOS 27 and later): `brand/store/ios/header.png`, 3840 × 1646.
  No search-results image on purpose: it would replace the screenshots in search.
- Play: phone set 1080 × 1920, feature graphic 1024 × 500 (`brand/store/android/feature-graphic.png`),
  icon 512 × 512 (`brand/store/android/icon-512.png`). Tablet shots are only needed to be featured on tablets.

Use demo pets (“Biscuit” the dog, “Miso” the cat), never real user data. To redo them, replace the
captures in `raw/` and run the scripts in `brand/scripts`.

## After launch

- Week 1–4: watch impressions → page views → installs in App Store Connect (App Analytics) and
  Play Console (Store listing acquisition). A product page conversion under ~25% means the
  first two screenshots need work.
- Play: run a Store listing experiment on the short description and screenshot 1 once there
  are ~100 visitors a day. App Store: Product Page Optimization with three icon/screenshot
  variants.
- Reply to every review in the first months, and re-check keyword ranks monthly.
- Localise (Spanish, German, French, Portuguese-BR) once the English listing converts; the app
  UI is English-only for now, so a localised listing must say so.
