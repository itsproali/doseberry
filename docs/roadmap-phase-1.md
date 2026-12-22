# Doseberry roadmap — Phase 1 (private alpha, archived)

> Archived on 2026-12-20. Open items moved to the Phase 2 roadmap in `ROADMAP.md`.

Build order for the private alpha (PRD §17 Phase 1). **Android first**: every milestone is built,
run and checked on the Android emulator. iOS gets its own pass at the end (M13), so iOS-only polish
is left out until then. Native code must still compile for iOS — don't break it, just don't tune it.

Each milestone ships as working API + mobile UI + tests, then gets ticked off here.
Email stays off until the server has a Resend key (`DOSEBERRY_RESEND_API_KEY`, M12). Analytics and crash
reporting stay off until their keys are set.

Legend: `[x]` done · `[~]` in progress · `[ ]` not started

## M0 — Foundation `[x]`

- [x] pnpm monorepo: Expo app, Express API, shared package; lint, format, CI
- [x] Email/password sign-up, sign-in, refresh, sign-out (`/v1/auth/*`, `/v1/me`)
- [x] Brand kit: logo variations, app icon, Android adaptive icon, splash (`brand/`)
- [x] Outbound email module, disabled by default (Resend ready)

## M1 — Design system and app shell `[x]`

Calm, clean, futuristic: Night/Paper grounds, berry accent, large type, dark mode from day one.

- [x] Design tokens: colour (light/dark), type scale, spacing, radius (`src/constants/theme.ts`)
- [x] Sora for headings and numbers, loaded with `expo-font`
- [x] Core components: Button, TextField, Card, ListItem, StatusPill, EmptyState, Logo, Icon
- [x] Redesigned sign-in / sign-up with the brand
- [x] Tab bar and screen shell styled for Android (Material 3 feel, edge-to-edge)
- [x] Illustrations (dog, cat, bunny, care diary, care circle), brand gradient hero, progress ring, motion
- [x] Empty states for Today, Pets, History, Household; Today setup guide

## M2 — Household `[x]`

- [x] Every new account owns a household; `GET/POST /households`, `GET/PATCH /households/:id` (rename: owner only)
- [x] `requireMembership` check used by every household-scoped route; non-members get 404, never 403
- [x] `/me` returns memberships; app picks and remembers the active household (older accounts get one created)
- [x] Household screen: name (owner can rename), members with roles, invite teaser for M9

## M3 — Pets `[x]`

- [x] API: `GET/POST /households/:id/pets`, `GET/PATCH/DELETE /pets/:petId` (DELETE archives), `POST /pets/:petId/restore`; writes are owner-only
- [x] Pets list, add/edit pet (species picker, name, native birth-date dialog, notes)
- [x] Pet detail screen with age, notes and archive (with confirmation)
- [x] Illustrated avatar per species; photo upload deferred (needs private storage)

## M4 — Medications `[x]`

- [x] API: `GET/POST /pets/:petId/medications`, `GET/PATCH/DELETE /medications/:id` (DELETE archives), `POST /medications/:id/restore`; writes are owner-only
- [x] Add/edit medication: name, strength, form, vet instructions, dates, notes
- [x] "Follow your veterinarian's label" prompt; no dosing advice anywhere
- [x] Medications on the pet screen with schedule summary and next dose; medication detail screen

## M5 — Schedules `[x]`

- [x] Recurrence engine in `packages/shared` (`recurrence.ts`): daily, selected weekdays, every N days; multiple times a day
- [x] DST rules (gap → shifted forward by the gap, e.g. 02:30 → 03:30; repeated → first occurrence) with tests
- [x] API: `GET/POST /medications/:id/schedules`, `GET/PATCH/DELETE /schedules/:id` (PATCH saves version + 1 and retires the old row; DELETE turns it off)
- [x] Schedule editor with native time picker, live next-dose preview; timezone shown

## M6 — Today and dose logging `[x]`

- [x] Due occurrences computed from schedules (`GET /households/:id/doses?from&to`); overdue after a 60-minute grace period (`OVERDUE_GRACE_MINUTES`), inferred at read time and drawn with a dashed outline
- [x] `POST /dose-events` with `Idempotency-Key` (same key + same body → same event; different body → 409); one first report per dose, enforced by a unique column, so a second report gets `ALREADY_RECORDED`
- [x] `POST /dose-events/:id/corrections` (append-only, must target the latest event)
- [x] Today screen: next dose, due / overdue / given / skipped, one-tap Given / Skip
- [x] Dose screen (`/dose/<scheduleId>.<ms>`, `GET /doses/:key`) showing actor, recorded time and correction history

## M7 — Local notifications (Android) `[x]`

- [x] Ask for permission in context with an explanation; clear state when denied (Today card + Reminders screen, "Open phone settings" once Android stops asking)
- [x] Android notification channel; Given / Skip actions on the notification (they open the app, which records the dose in view, only if nobody has yet)
- [x] Rolling 7-day horizon (max 48); rebuilt on launch, resume, edits and logging, timezone and permission changes, hourly; Android re-arms alarms after reboot
- [x] Tap opens the dose screen; stale reminders show current status; reminders for logged doses are dismissed; sign-out clears them
- [x] Generic lock-screen wording option

## M8 — History `[x]`

- [x] `GET /households/:id/history` and `GET /pets/:petId/doses`, newest first, cursor pagination; unreported past doses inferred as missed (never stored)
- [x] History tab grouped by day with "Show older"; pet screen "Recent doses" plus a full pet timeline
- [x] Reported vs inferred distinct: who logged it vs a dashed "Missed" pill

## M9 — Caregivers `[x]`

- [x] Invite by shareable link (email invites wait for M12): 256-bit random, stored hashed, single-use, 7-day expiry, share sheet
- [x] Accept flow: preview works signed out; sign in, then the invite resumes; "see and log every pet" disclosed
- [x] Owner removes caregivers and revokes open invites; caregivers can leave; 5 caregivers / 5 open invites enforced server-side
- [x] `doseberry://invite/<token>` deep links, plus a paste-a-link Join screen; household switcher when in several
- Not yet: https App Links (need a hosted domain)

## M10 — Offline and sync `[x]`

- [x] SQLCipher-encrypted SQLite (key in the keystore) holding the persisted query cache (7 days) and the dose queue; wiped on sign-out
- [x] Every Given/Skip/correction goes through the queue with a client Idempotency-Key; "on this phone" pill; sends on reconnect, foreground and every 30 s; refusals shown with retry/discard
- [x] `GET /sync/changes?householdId&cursor=` polled every minute and on foreground; reset when the cursor is missing or the change set is large
- Not yet: membership changes don't appear in sync (a removed caregiver finds out on the next 404)

## M11 — Account, privacy, analytics `[x]`

- [x] `DELETE /me` (password again, rate-limited): deletes owned households with everything in them, leaves the rest (doses logged there stay, shown as "Deleted account"), ends every session, wipes email and password; the phone then wipes its cache, queue and reminders
- [x] `GET /me/export`: account + every household's pets, medications, schedules, dose events (archived too, other members not named) → JSON file via the share sheet
- [x] PostHog over its capture API (no SDK, no autocapture) with a shared event allowlist (`packages/shared/src/analytics.ts`): enum/boolean/count properties only, unknown events or keys dropped; pseudonymous account id, no GeoIP. Off until `EXPO_PUBLIC_POSTHOG_KEY` is set
- [x] Crash reporting through PostHog error tracking (same capture API, no SDK), release builds only: JS errors, scrubbed message, stack frames, pseudonymous id; fatal crashes saved to a file and sent on next launch. Off until `EXPO_PUBLIC_POSTHOG_KEY` is set
- [x] Settings screen (Household → Settings): email status, reminders, "Share usage data" switch (analytics + crashes), export, sign out, delete account

## M12 — Email via Resend `[~]` ← domain verified; goes live with the Render deploy

- [x] Email verification and password reset with 6-digit codes (HMAC-stored, 30/15 min, 5 tries, 1 a minute); reset signs out every device. Codes, not links, so no website is needed
- [x] Caregiver invite emails (Household → Email); link to `APP_WEB_URL/invite#<token>` once the website is up, `doseberry://` until then
- [x] Screens: Verify email, Forgot password; email features hidden while the server has no provider
- [x] Verify `mdali.dev` in Resend (DKIM `resend._domainkey`, SPF/MX on the `send` subdomain, DMARC); sender `Doseberry <doseberry@mdali.dev>` (now `[doseberry] EMAIL_FROM` / `DOSEBERRY_EMAIL_FROM` on the platform server)
- [x] Email switch removed: the platform server sends email as soon as `DOSEBERRY_RESEND_API_KEY` is set
- [x] Set `DOSEBERRY_RESEND_API_KEY` on the platform server's Render service; check each email in Gmail and Outlook

## M12.5 — Website essentials `[~]` (doseberry.mdali.dev; needed before M13) ← deployed on Vercel

The website lives in the monorepo as `apps/web`: Astro, static pages, so the blog and admin in M16
can be added to it later. Deploy steps: `docs/android-release.md`.

- [x] Simple, modern landing page: hero, three features, HTML phone mockups (real screenshots in M15), "Join the alpha" by email until `SITE.playStoreUrl` / `SITE.appStoreUrl` are set; Android and iPhone copy
- [x] One email for everything: `doseberry@mdali.dev` (support, legal pages, app sender)
- [x] Legal pages: `/privacy`, `/terms`, `/delete-account` (in-app and by-email deletion), written against what the code does
- [x] `/support`: contact and FAQ (FAQPage structured data)
- [x] `/invite` page: reads the token from the `#fragment`, "Open in Doseberry" (`intent://` on Android), install and paste fallbacks; `noindex`
- [x] Android App Links: `intentFilters` with `autoVerify` for `https://doseberry.mdali.dev/invite`, `+native-intent.tsx` rewrites `/invite#<token>` → `/invite/<token>`; shared links use the website when `EXPO_PUBLIC_WEB_URL` is set
- [x] SEO basics: titles/descriptions, Open Graph + Twitter cards (`og.png`), `sitemap-index.xml`, `robots.txt`, canonical URLs, `MobileApplication` + `Organization` JSON-LD
- [ ] Fill the two SHA-256 fingerprints in `public/.well-known/assetlinks.json` (EAS upload key, Play app signing key)
- [x] Website deployed at `doseberry.mdali.dev` (on Vercel, not Cloudflare Pages)
- [ ] Web Analytics; set `DOSEBERRY_WEB_URL` on the platform server
- [x] Make `doseberry@mdali.dev` receive mail (Cloudflare Email Routing); it is the one address for support, privacy and app emails

## M13 — Android alpha release `[~]` ← config done, waiting on accounts and hosting

- [x] EAS build profiles in `apps/mobile/eas.json` (development / preview APK, production AAB with remote auto-incremented versionCode), pnpm + Node pinned; `EXPO_PUBLIC_WEB_URL` per profile
- [x] Unused permissions blocked (`SYSTEM_ALERT_WINDOW`, external storage)
- [x] API `TRUST_PROXY` so rate limits see client IPs behind a host's load balancer
- [x] Play Console answers written down: privacy and deletion URLs, data-safety table (`docs/android-release.md`)
- [x] Device test plan (`docs/alpha-test-plan.md`)
- [x] Free hosting picked and configured: Render web service (migrations on start; the API has since moved to `../platform-server`) + Neon Postgres; Sentry dropped for PostHog error tracking
- [x] Create the Neon project and the Render Blueprint (live at `https://api.mdali.dev`); `EXPO_PUBLIC_API_URL` set in `apps/mobile/eas.json` (preview, production)
- [ ] `eas init`, first production build (EAS-managed keystore), Play Console app + internal testing track, first manual AAB upload
- [ ] Test on real devices across Android versions and timezones

## M14 — iOS pass `[~]` ← code done, waiting on the Apple Developer account

- [x] Liquid Glass tab bar (`NativeTabs`), Icon Composer icon (`assets/expo.icon`), SF Symbols for every icon
- [x] Notifications on iOS: permission flow, 48-reminder cap (iOS limit 64), time-sensitive so doses break through Focus
- [x] Universal Links (`applinks:doseberry.mdali.dev` + `apple-app-site-association`), export compliance, privacy manifest
- [x] In-app Help, Privacy policy and Terms links (Settings → About), needed for App Review
- [x] Release guide with App Privacy answers (`docs/ios-release.md`)
- [x] Checked on the iOS Simulator
- [x] Apple Developer account; Team ID `P2BKBU3P5R` in `apple-app-site-association` and `eas.json`
- [ ] App Store Connect app (EAS Submit creates it on the first submit); `ascAppId` in `eas.json`
- [x] TestFlight build (`eas build -p ios --profile production --auto-submit`), external group + public link → `SITE.appStoreUrl`

## M14.5 — Sign in with Apple and Google `[~]` ← code done, waiting on Google Cloud client ids

- [x] `POST /v1/auth/oauth`: ID tokens checked against Apple's/Google's keys, issuer, audience (and Apple's nonce); links by verified email, creates the account and its household otherwise
- [x] Linking to an unverified email account removes its password and signs out its devices
- [x] Delete account with a fresh Apple/Google sign-in; Apple link revoked when the Apple key is set
- [x] "Continue with Apple" (iOS) and "Continue with Google" on the sign-in screen; Google hidden until configured
- [x] Privacy policy updated; setup steps in `docs/social-sign-in.md`
- [ ] Google Cloud: consent screen + web, iOS and Android OAuth clients; ids into EAS env and Render
- [ ] Apple: Sign in with Apple key on Render (revoke), relay-email sender registered

## M15 — App Store Optimization (ASO) `[~]` ← listing, keywords and review prompt done; screenshots and store work wait on the store accounts

- [x] Keyword research for Play Store and App Store (AppGazers, US): `docs/store-listing.md`
- [x] Store listing: title, short and full description (Play), subtitle, keywords and promotional text (App Store)
- [ ] Screenshots (phone) with captions, feature graphic: shot list and captions in `docs/store-listing.md`; capture from a build with demo data
- [ ] Localised listings (after the English listing converts)
- [x] In-app review prompt after 7 Given doses in a row from Today (`expo-store-review`), at most every 120 days, never after a skip
- [ ] Track installs, conversion and ratings, and A/B test listings (needs the live listings)

## M16 — Website growth: blog, SEO pages, admin `[x]` ← code done; Search Console needs your Google login

- [x] Blog with MDX posts, categories, RSS, author pages; posts in the sitemap (4 launch posts)
- [x] SEO landing pages: dog / cat medication reminder, shared pet care, pet medication tracker comparison. Care guides only, no dosing advice
- [x] Changelog / "What's new" page
- [x] Admin (`/admin`, API `/v1/admin` for verified `ADMIN_EMAILS` accounts): counts (no pet or medication details), website deletion/support requests, feature flags (`GET /v1/flags`). Posts stay as files in git (push → published)
- [x] Newsletter signup via Resend contacts (optional segment)
- [x] Website forms for deletion and support requests (stored, handled in /admin)
- [ ] Search Console + Bing verification, Core Web Vitals check: steps in `docs/android-release.md` §1
