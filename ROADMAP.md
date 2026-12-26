# Doseberry roadmap — full product

Phase 1 (private alpha, M0–M16) is done and archived in `docs/roadmap-phase-1.md`. This roadmap
covers the whole app from here, not only the MVP: the release, reliability, paid plans, and the
features the PRD left out of the first version (PRD §5 exclusions, §17 Phase 3).

Order of work: release what exists (A) → make it reliable and measurable (B) → paid plan (C) →
bigger features (D) → more platforms and markets (E). Each milestone ships as API (in
`../platform-server`) + mobile UI + tests, then gets ticked off here. Milestone numbers continue
from Phase 1.

**Pricing rule:** the app stays free to download. Paid features come as an in-app subscription
(Plus). Never turn it into an upfront paid app: Google Play does not allow a free app to become
paid, and existing users would lose access. Everything a user has before Plus launches stays free
for them.

**Still out of scope, for good:** diagnosis, treatment or dosing advice, dose calculations,
interaction checking, drug databases, AI medical advice, telehealth (PRD §5). Doseberry records
what the vet said; it never advises.

Legend: `[x]` done · `[~]` in progress · `[ ]` not started

## Status today

- Landing page live at `doseberry.mdali.dev` (Vercel; Google Analytics 4 with a consent banner once `PUBLIC_GA_MEASUREMENT_ID` is set)
- Platform server live at `https://api.mdali.dev/v1/doseberry` (Render + Neon), email via Resend
- iOS: 1.0.0 (build 13) is live on the App Store since December 24, 2026; TestFlight public beta still open
- Android: Play app live in closed testing (build 3, 10 of the 12 testers needed so far)
- First OTA update (dose blink, Android navigation, greeting) published to `preview` and `production` on December 26, 2026

---

## A. Release

### M17 — Carried over from Phase 1 `[~]`

Mostly accounts and consoles, not code. iOS goes first: both are submitted together, but a new Play
Console account needs a closed test (12 testers, 14 days) before production, so Android follows.

#### Website (was M12.5, M16)

- [~] SHA-256 fingerprints in `apps/web/public/.well-known/assetlinks.json`: EAS upload key in; add the Play app signing key once the Play app exists
- [x] Web Analytics on the website (Google Analytics 4 after cookie consent); `DOSEBERRY_WEB_URL` on the platform server
- [x] Search Console verified, sitemap submitted
- [ ] Bing Webmaster Tools (import from Search Console) and a Core Web Vitals check after ~28 days of traffic: `docs/android-release.md` §1

#### Android (was M13)

- [x] `eas init`, EAS-managed keystore, first production build (AAB) and preview build (APK)
- [x] Play Console account and app, internal testing track, first manual AAB upload
- [ ] Test on real devices across Android versions and timezones (`docs/alpha-test-plan.md`)

#### iOS (was M14)

- [x] App Store Connect app; `ascAppId` in `eas.json`
- [x] TestFlight build (1.0.0, build 13), internal group, external group “Public Beta” with its test information
- [x] Test account for Apple with demo data, Beta App Review (build 13 approved), public link → `SITE.appStoreUrl`
- [x] App Store Connect: App Privacy answers published (update them if the app starts collecting anything new)
- [x] App Store Connect: 147 countries (not the EU or China mainland), header image, US/UK/Australian listings and keywords (`docs/store-listing.md`)
- [x] App Store Connect: review contact, notes and test account
- [x] App Store Connect: Digital Services Act answered as “not a trader or not distributing in the EU”; the 27 EU countries are off
- [x] App Store Connect: identity check done, Free Apps Agreement active; China mainland questions answered “No”
- [ ] Before adding the EU: declare trader status (public address, phone and email, plus a document), since a paid plan is planned

#### Sign in with Apple and Google (was M14.5)

- [~] Google Cloud: consent screen + web and iOS OAuth clients, ids in EAS env and Render; Android client for the Play signing key waits for the Play app
- [~] Apple: relay-email sender registered, key created; confirm `DOSEBERRY_APPLE_KEY_ID` and `DOSEBERRY_APPLE_PRIVATE_KEY` are set on Render (revoke on account deletion)

#### Store listings (was M15)

- [x] Listing text (`apps/mobile/store.config.json`, `apps/mobile/store/play/`), keywords, screenshots and feature graphic (`brand/store/`); reasoning in `docs/store-listing.md`
- [ ] Track installs, conversion and ratings, and A/B test listings (needs the live listings)

### M18 — Public release `[~]`

- [~] Play Store: internal → closed → open testing → production (closed test running; needs 12 testers for 14 days)
- [x] App Store: TestFlight → App Review → release (1.0.0, build 13, released December 24, 2026)
- [~] Store links on the website: iPhone (App Store) done; `SITE.playStoreUrl` waits for Google Play
- [~] Release process: versioning, changelog page, EAS Update channel per build profile for JS-only fixes (`docs/release-process.md`; channels and update URL configured; first update published to `preview` and `production`)

---

## B. Reliability and measurement

### M19 — Metrics `[~]`

- [x] Funnel from the existing event allowlist: activation (pet + medication + schedule), notification permission, first dose logged, weekly logging, caregiver invite sent / accepted / first caregiver log (`role` on `dose_status_recorded`; funnels in `docs/analytics.md`)
- [~] PostHog dashboards: activation, week 1 / week 4 household retention, sync and notification errors, duplicate events, crash-free sessions (specified in `docs/analytics.md`; build in PostHog once events arrive)
- [x] Owner and retention period for analytics data written down (PRD §15): `docs/analytics.md`
- [ ] Numeric targets after the first two weeks of real users

### M20 — Onboarding `[x]`

- [x] First-run flow that ends with the first reminder scheduled: pet → medication → schedule → notification permission (asked after the first schedule, not at launch)
- [x] Shorter forms: only the fields a first schedule needs, the rest behind "Add more details"
- [x] Clear next step on Today until setup is complete; drop-off measured per step (activation funnel, M19)

### M21 — Notification reliability `[~]`

- [ ] Device matrix for missed alarms: OEM battery savers (Samsung, Xiaomi, OnePlus), Doze, exact-alarm permission on Android 14+ (needs phones)
- [x] Exact alarms on Android: alarm-clock delivery with `SCHEDULE_EXACT_ALARM`, and a fix-it card on Reminders when the phone doesn't allow it (checked on an Android 16 emulator, screen off: on the minute)
- [x] In-app check that reminders are actually scheduled, with a fix-it path when they are not ("Rebuild reminders")
- [x] Scheduling failures and permission loss reported to analytics (coarse reason only)
- [ ] Reinstall and restore-from-backup: reminders rebuilt, permission state correct (rebuilt at every launch; verify on devices)

### M22 — Caregiver and sync reliability `[~]`

- [x] Membership changes in `/sync/changes`: joins and removals report the household to other members; a removed caregiver's next sync returns 404 and the app moves on (was M10)
- [ ] Two people logging the same dose at once, offline on both phones (needs two phones)
- [x] Sync health shown to the user (last synced, items waiting) on the Sync screen
- [ ] Email invites tested end to end with the live website links (needs the TestFlight build)

---

## C. Paid plan (Plus)

Prices and limits below are the PRD §4 starting points, to be tested, not final.

### M23 — Plans and pricing research `[ ]`

- [ ] Pick the Free / Plus split. PRD starting point: Free = one household, up to two pets, core schedules, local reminders, recent history; Plus = more pets, full history and export, more caregiver seats, the D-section features
- [ ] Price test range: US$3.99–6.99 / month or US$29.99–49.99 / year, localized by market
- [ ] Willingness-to-pay questions to active users before building the paywall
- [ ] Grandfathering rule: what existing users keep for free

### M24 — Subscriptions `[ ]`

- [ ] Merchant setup: Google Play payments profile, Apple Paid Apps agreement, tax and banking
- [ ] Store products: Plus monthly and yearly, free trial, in Play Console and App Store Connect
- [ ] RevenueCat (PRD §4) as the entitlement layer; webhook to the platform server so entitlements live on the household, not the phone
- [ ] Server-side limits (pets, caregivers, history range) enforced by the API with a stable error `code`, not only hidden in the app
- [ ] Paywall screen, shown at the limit with what Plus adds; restore purchases; manage / cancel subscription links
- [ ] Plus shared with the whole household: caregivers get it from the owner's plan
- [ ] Pricing page on the website; privacy policy, terms and store data-safety answers updated for purchases
- [ ] Purchase events in the analytics allowlist (plan, period, result; no amounts tied to people)

---

## D. Bigger features

Each is a candidate for Plus; decide per feature in M23.

### M25 — Pet photos `[ ]`

- [ ] Private storage (signed URLs, household-scoped), upload and crop, shown on pet screens and Today (was M3; PRD §6)
- [ ] Photos included in export and removed on account deletion

### M26 — Server push and escalation `[ ]`

- [ ] Push notifications (Expo push) alongside local reminders
- [ ] "Dose not logged" alert to other caregivers after a set delay
- [ ] Optional email reminder as a backup channel
- [ ] Cross-device: a dose logged on one phone clears the reminder on the others

### M27 — Refills and stock `[ ]`

- [ ] Track quantity on hand per medication; count down on Given
- [ ] "Running low" reminder before it runs out; refill date logged
- [ ] No pharmacy ordering or prescription checks (out of scope)

### M28 — Richer schedules `[ ]`

- [ ] As-needed medications (logged without a schedule)
- [ ] Tapering: a schedule made of steps with end dates, as the vet wrote them
- [ ] Different amounts on different days, entered by the user (never calculated)
- [ ] Travel: keep home time or follow the phone's timezone, chosen per schedule

### M29 — History, reports and vet visits `[ ]`

- [ ] Full history range and filters (pet, medication, caregiver, status)
- [ ] Printable PDF report per pet for a vet visit; CSV export
- [ ] Adherence summary per medication (given / skipped / missed counts only)

### M30 — Care beyond medication `[ ]`

- [ ] Other recurring care on the same engine: flea and tick, worming, vaccinations, vet appointments
- [ ] Weight log per pet (recorded only, no dosing link)

---

## E. Platforms and markets

### M31 — Widgets and watch `[ ]`

- [ ] Home-screen widget: next dose, one-tap Given (Android and iOS)
- [ ] Lock-screen / Live Activity for a due dose (iOS)
- [ ] Wear OS and Apple Watch notifications with actions

### M32 — Localization `[ ]`

- [ ] App, website and emails translatable; first languages picked from install data
- [ ] Localized store listings (was M15)
- [ ] Dates, times and first day of week per locale

### M33 — Web app `[ ]`

- [ ] Signed-in web app in `apps/web` (or Expo web): Today, history, logging for caregivers without the app
- [ ] Same API and roles; no offline queue on web

### M34 — Professional and multi-household use `[ ]`

- [ ] Pet sitters and boarding: one person caring for pets across many households
- [ ] Read-only share link for a vet (time-limited, revocable)
- [ ] Decide separately whether clinics are a market (PRD §17 Phase 3); no practice software
