# Store listings (M15: ASO)

Copy to paste into App Store Connect and Google Play Console. Every field is within its limit.
Keyword data from AppGazers, US stores, 19 Dec 2026 (popularity / difficulty, 0–100, higher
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

What the top results look like: small apps with a handful of ratings (median 2–33 ratings on
iOS for the medication terms), several rated under 4★. A steady stream of honest 5★ reviews
moves us up quickly, hence the review prompt in the app (7 Given doses in a row, at most every
120 days, never after a skip).

Our angle, which no top-10 app leads with: **shared household logging** (“did someone already
give the pill?”). Put it in the first line of every description and in screenshot 2.

## App Store (iOS)

| Field                       | Text                                                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name (30)                   | `Doseberry: Pet Medication`                                                                                                                              |
| Subtitle (30)               | `Dog & Cat Pill Reminder + Log`                                                                                                                          |
| Keywords (100)              | `tracker,medicine,meds,dose,schedule,vet,puppy,kitten,insulin,heartworm,family,caregiver,alarm,share`                                                    |
| Promotional text (170)      | `Never wonder “did someone give the pill?” again. Reminders for every pet, one-tap logging for the whole household, and a shared history you can trust.` |
| Category                    | Primary: Lifestyle · Secondary: Medical                                                                                                                  |
| Age rating                  | 4+                                                                                                                                                       |
| Support URL / Marketing URL | `https://doseberry.mdali.dev/support` / `https://doseberry.mdali.dev`                                                                                    |
| Privacy policy URL          | `https://doseberry.mdali.dev/privacy`                                                                                                                    |

Keywords rules: no spaces after commas, no words already in the name or subtitle (Apple
combines them), no competitor or brand names.

## Google Play

| Field                   | Text                                                                            |
| ----------------------- | ------------------------------------------------------------------------------- |
| App name (30)           | `Doseberry: Pet Meds Reminder`                                                  |
| Short description (80)  | `Pet medication reminder & tracker for dogs and cats. Share doses with family.` |
| Category                | Lifestyle                                                                       |
| Tags                    | Pets, Reminders, Family                                                         |
| Contact email / website | `doseberry@mdali.dev` / `https://doseberry.mdali.dev`                           |

## Full description (both stores, 4000 max; ~1,700 used)

```text
Doseberry is the pet medication reminder for households that share the care. Everyone gets the reminder, anyone can tap Given, and everyone sees it — so your dog or cat never gets a dose twice, or not at all.

WHY DOSEBERRY
• Reminders that just work: daily, on chosen weekdays, or every few days, several times a day. They follow your timezone and daylight saving and fire even when you’re offline.
• One tap from the notification: mark a dose Given or Skipped without opening the app.
• Shared with your household: invite your partner, kids, family or pet sitter with a link. Up to five caregivers per household, each on their own phone.
• No double doses: if two people log the same dose, only the first counts and the other sees who gave it.
• A history you can trust: every dose shows who logged it and when. Missed doses are marked, corrections are kept, and you can export it before a vet visit.
• Every pet in one place: dogs, cats and any other companion, each with their own medications and schedules.

PERFECT FOR
• Daily pills, heartworm and flea & tick prevention
• Insulin and other twice-a-day schedules
• Antibiotics and short courses after a vet visit
• Senior pets with several medications
• Pet sitters and dog walkers who help out

PRIVATE BY DESIGN
• No ads. No selling your data.
• Hide pet and medication names on the lock screen.
• Export or delete your account any time, right in the app.
• Sign in with Apple, Google or email.

NOT VETERINARY ADVICE
Doseberry never suggests doses. You copy the strength and instructions from your veterinarian’s label; Doseberry reminds you and keeps the log. Always follow your vet.

Questions or ideas? doseberry@mdali.dev — we read every email.
```

## Screenshots

Sizes: iPhone 6.9" (1320 × 2868) is the only one App Store Connect requires; Play phone
1080 × 1920 or larger (we can upload the same set). No tablet sets: `supportsTablet` is off on
iOS, and Play only needs tablet shots to feature the app on tablets.

Caption (top of the frame, 2–4 words, big) → screen:

1. **Never miss a dose** → Today with three doses (one given, two due), the progress ring.
2. **Share with your household** → Household tab with two caregivers.
3. **One tap from the notification** → Lock screen notification with Given / Skip.
4. **Know who gave it** → History with “Given by Sam · 8:02”.
5. **Every pet, every med** → Pet page with two medications.
6. **Any schedule** → Schedule form: every 12 hours / weekdays.

Use demo pets (“Biscuit” the dog, “Miso” the cat), never real user data. Play feature graphic:
1024 × 500, the hero gradient with the logo and “Pet medication reminders for the whole
household”.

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
