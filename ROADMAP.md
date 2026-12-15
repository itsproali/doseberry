# Doseberry roadmap

Build order for the private alpha (PRD §17 Phase 1). **Android first**: every milestone is built,
run and checked on the Android emulator. iOS gets its own pass at the end (M13), so iOS-only polish
is left out until then. Native code must still compile for iOS — don't break it, just don't tune it.

Each milestone ships as working API + mobile UI + tests, then gets ticked off here.
Email stays off (`EMAIL_PROVIDER=disabled`) until Resend is switched on in M12.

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

## M6 — Today and dose logging `[ ]` ← next

- [ ] Due occurrences computed from schedules; overdue after a grace period (inferred, styled differently)
- [ ] `POST /dose-events` with `Idempotency-Key` (same key + same body → same event; different body → 409)
- [ ] `POST /dose-events/:id/corrections` (append-only)
- [ ] Today screen: next dose, due / overdue / given / skipped, one-tap Given / Skip
- [ ] Dose screen (deep-link target) showing actor and recorded time

## M7 — Local notifications (Android) `[ ]`

- [ ] Ask for permission in context with an explanation; clear state when denied
- [ ] Android notification channel; Given / Skip actions on the notification
- [ ] Rolling scheduling horizon; reconcile on launch, edits, timezone and permission changes, reboot
- [ ] Tap opens the dose screen; stale reminders show current status
- [ ] Generic lock-screen wording option

## M8 — History `[ ]`

- [ ] `GET /pets/:petId/doses` with cursor pagination
- [ ] History tab and pet timeline; user-reported vs inferred clearly distinct

## M9 — Caregivers `[ ]`

- [ ] Invite by shareable link (email invites wait for M12): random, hashed, single-use, expiring
- [ ] Accept flow (sign in or sign up, then join); household-wide sharing disclosed
- [ ] Revoke membership; caregiver limits enforced server-side
- [ ] Android deep links for invite URLs

## M10 — Offline and sync `[ ]`

- [ ] Encrypted local cache of household data and recent history
- [ ] Offline dose queue with client idempotency keys; "saved on this device" state
- [ ] `GET /sync/changes?cursor=` incremental sync; visible sync errors

## M11 — Account, privacy, analytics `[ ]`

- [ ] Account deletion request (`DELETE /me`) and core data export
- [ ] PostHog with an event allowlist (no names, notes, emails, medication details)
- [ ] Crash reporting
- [ ] Settings screen: notifications, lock-screen privacy, sign out, delete account

## M12 — Email via Resend `[ ]`

- [ ] Turn on Resend (`EMAIL_PROVIDER=resend`), verified sending domain
- [ ] Email verification, password reset, caregiver invite emails

## M13 — Android alpha release `[ ]`

- [ ] EAS build profiles (development, preview, production); signing
- [ ] Play Console internal testing track; privacy policy and data-safety form
- [ ] Test on real devices across Android versions and timezones

## M14 — iOS pass `[ ]`

- [ ] Liquid Glass tab bar and sheets, Icon Composer icon check, SF Symbols review
- [ ] Notification behaviour and permission flow on iOS
- [ ] TestFlight build
