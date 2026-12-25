# Android alpha release (M12.5 + M13)

Everything here runs from `apps/mobile` unless noted. EAS CLI: `pnpm dlx eas-cli@latest <command>`
(written `eas` below).

Every service below is on a free plan. The only costs are Google Play's one-time $25 (and, for
iOS later, Apple's $99/year).

| Piece                         | Service (free plan)                            |
| ----------------------------- | ---------------------------------------------- |
| API                           | Render web service (platform server)           |
| PostgreSQL                    | Neon                                           |
| Website + web analytics       | Vercel + Google Analytics 4 (after consent)    |
| Support inbox                 | Cloudflare Email Routing → your own inbox      |
| App analytics + crash reports | PostHog (US cloud)                             |
| Email (M12)                   | Resend                                         |
| Builds and submissions        | EAS (free plan's monthly builds, or `--local`) |

## 0. Database and API

The API is the `doseberry` app of the platform server (`../platform-server`): one Render service
runs every app. Full steps are in that repo's `README.md` and `docs/DOSEBERRY.md`; in short:

1. **Neon**: create a database for Doseberry (and one for auth, shared by all apps). Copy the
   **direct** connection strings (not the `-pooler` ones; migrations need a direct connection).
   They end in `?sslmode=require`.
2. **Render**: New → Blueprint → pick the platform-server repo. It reads its `render.yaml`, asks
   for `DB_URL_AUTH` and `DOSEBERRY_DB_URL` and generates `JWT_SECRET`. Doseberry's settings are
   `DOSEBERRY_*` variables (`DOSEBERRY_WEB_URL`, `DOSEBERRY_RESEND_API_KEY`, …; email turns on once the key is set). Each deploy runs
   the migrations on start.
3. Check `https://<service>.onrender.com/v1/doseberry/health`. Your API URL is
   `https://<service>.onrender.com/v1/doseberry`.

**Keep it awake (no cold starts, still free).** A free Render instance sleeps after ~15 idle
minutes and then takes up to a minute to answer: new users would leave before the sign-up
finishes. One service running all month (~744 h) fits in Render's 750 free hours, so keep it awake:

1. Sign up at [cron-job.org](https://cron-job.org) (free).
2. Create cronjob → URL `https://<service>.onrender.com/health`, every **10 minutes**,
   request method GET. Save.

The platform's `/health` (like `/v1/doseberry/health/live`) doesn't touch the database, so Neon
still sleeps when nobody uses the app. Don't ping `/v1/doseberry/health`: that wakes Neon each
time and uses up its free compute hours.

If Render ever stops this, the next free step is Google Cloud Run (needs a card on file, wakes
in 1–3 s); always-on paid hosting starts at about $5–7/month.

## 1. Website (doseberry.mdali.dev)

```bash
pnpm --filter @doseberry/web build      # → apps/web/dist
```

The site is deployed on Vercel from this repo (custom domain `doseberry.mdali.dev`, output
`apps/web/dist`). Every push to `main` redeploys.

**Web analytics (Google Analytics 4).** analytics.google.com → Admin → Create property
"Doseberry website" → Web data stream for `https://doseberry.mdali.dev` → copy the **Measurement
ID** (`G-…`). In the property: Data collection → turn **Google signals off**; Data retention →
2 months or 14 months, your call (the privacy policy doesn't promise one). Vercel → project →
Settings → Environment Variables → `PUBLIC_GA_MEASUREMENT_ID=G-…` (Production) → redeploy. The
site then shows a consent banner and loads GA only after "Accept"; it never loads on noindex
pages (invite, admin, 404).

**API domain for the website's forms and `/admin`.** The site calls
`https://api.mdali.dev/v1/doseberry`. One domain serves every app on the platform server
(`api.mdali.dev/v1/<app>`), so this is set up once, not per app. Render → the platform-server
service → Settings → Custom Domains → add `api.mdali.dev` (free plan included). In Cloudflare DNS
add the `CNAME api → <service>.onrender.com` it shows, **DNS only** (grey cloud) so Render can
issue the certificate. Until then, set `PUBLIC_API_URL=https://<service>.onrender.com/v1/doseberry`
in the Vercel project's environment variables and redeploy. Point the app at the same URL
(`EXPO_PUBLIC_API_URL=https://api.mdali.dev/v1/doseberry`). API docs: `https://api.mdali.dev/docs/doseberry`.

**Admin.** Doseberry's admins are the platform server's admins. Put your address in `ADMIN_EMAILS`
on Render, sign up in the app with it using a password and verify the email, then sign in at
`https://doseberry.mdali.dev/admin`.

**Newsletter.** Signups go to Resend contacts (free up to 1,000). Optional: Resend → Audience →
Segments → create "Newsletter", put its id in `DOSEBERRY_RESEND_SEGMENT_ID`. Send issues as Broadcasts;
Resend adds the unsubscribe link.

**Search Console (free).** search.google.com/search-console → Add property → Domain
`doseberry.mdali.dev` → copy the TXT record into Cloudflare DNS → Verify → Sitemaps → submit
`sitemap-index.xml`. Do the same in Bing Webmaster Tools (it can import from Search Console).
Core Web Vitals show up there after ~28 days of traffic; until then check pages with PageSpeed
Insights. The site is static, with fonts self-hosted, sized images and no third-party scripts
besides Google Analytics (after consent), so it should stay in the green.

**Inbox:** one address for everything, `doseberry@mdali.dev` (support, privacy, deletion
requests, and the sender of app emails). Cloudflare → `mdali.dev` → Email → Email Routing: add a
custom address `doseberry` → your own inbox (Cloudflare adds the MX/SPF records). If `mdali.dev`
already receives mail elsewhere, add the forward there instead.

Check after deploy: `/`, `/privacy`, `/terms`, `/delete-account`, `/support`,
`/invite#<43 chars>`, `/sitemap-index.xml`, `/robots.txt`, `/.well-known/assetlinks.json`
(must be `application/json`, no redirect).

## 1b. PostHog (analytics + crash reports)

Sign up at PostHog's US cloud, create a project, copy its **project API key** (`phc_…`, public).
Turn on Error tracking in the project. One key covers both: analytics events and crash reports
(release builds only). Free plan: 1M events and 100k exceptions a month.

Stack traces are minified. To read one, symbolicate it locally against the build's source map
(`pnpm dlx metro-symbolicate <map> < trace.txt`); upload maps to PostHog later if that gets tedious.

## 2. EAS environment variables

Run `eas login` and `eas init` first (§3).

`eas.json` sets `EXPO_PUBLIC_API_URL` (`https://api.mdali.dev/v1/doseberry`) and
`EXPO_PUBLIC_WEB_URL` per profile. Put the rest in EAS (`eas env:set`) for the `preview` and
`production` environments. Both are already set, along with the Google client ids:

| Name                       | Value                                                        | Visibility |
| -------------------------- | ------------------------------------------------------------ | ---------- |
| `EXPO_PUBLIC_POSTHOG_KEY`  | PostHog project key (optional; off when unset)               | plain text |
| `EXPO_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` (the app defaults to the EU host) | plain text |

On Render, set `DOSEBERRY_WEB_URL` to the website (`https://doseberry.mdali.dev`).

## 3. Expo account and builds

```bash
eas login
eas init        # adds extra.eas.projectId + owner to app.json: commit that
```

Google Play Console: one-time $25 developer account; create the app "Doseberry", package
`com.doseberry.app`.

```bash
eas build --profile preview --platform android      # APK for direct install / quick checks
eas build --profile production --platform android   # AAB for Play; versionCode auto-increments
```

The keystore was created on 20 Dec 2026 and is managed by EAS. Google can reset a lost upload key,
but download a backup anyway: `eas credentials -p android` → production → Keystore → Download. Keep
it in a password manager, never in the repo.

## 4. App Links fingerprints

`apps/web/public/.well-known/assetlinks.json` lists the SHA-256 of every key that signs the app:

- **EAS upload key** (signs preview APKs): in place.
- **Play app signing key** (signs what Play installs): in place since 25 Dec 2026
  (`B2:37:3A:…:61:2D`). Find it in Play Console → Test and release → App integrity → App signing
  → SHA-256.

Google sign-in needs one Android OAuth client per signing key, matched by SHA-1, in the
`doseberry` Google Cloud project (Google Auth Platform → Clients):

- **Doseberry Android (debug)**: development builds.
- **Doseberry Android (EAS)**: the EAS upload key (SHA-1 `74:C0:63:…:93:88`), for preview APKs.
- **Doseberry Android (Play)**: the Play app signing key's hybrid certificate (SHA-1
  `6E:62:2A:…:D7:B7`, the one Play Console shows), used by Play installs on Android 17+.
- **Doseberry Android (Play, legacy)**: the same key's classic v3.0 certificate (SHA-1
  `3E:4A:40:…:42:0B`; its SHA-256 `B2:37:3A:…` is the one Play Console shows), used by Play
  installs on Android 16 and earlier. Play Console doesn't list this SHA-1: read it from an
  installed APK with `apksigner verify --print-certs` (the "V3.0 Signer" line).

Without the matching client, Google sign-in fails with "Sign-in didn't work" and logcat shows
"This android application is not registered to use OAuth2.0".

Verify on a device: `adb shell pm get-app-links com.doseberry.app` should show
`doseberry.mdali.dev: verified`. Re-verify: `adb shell pm verify-app-links --re-verify com.doseberry.app`.

## 5. Play Console: internal testing

The listing text is in `apps/mobile/store/play/`, the graphics in `brand/store/android/`, and the
reasoning in [`store-listing.md`](store-listing.md). A new personal developer account needs a closed
test with 12 testers for 14 days before production access, so start recruiting early.

1. Upload the first AAB by hand (Play requires one manual upload before the API can submit):
   Test and release → Testing → Internal testing → Create release.
2. Afterwards: `eas submit --profile production --platform android` (needs a Google service
   account key uploaded to EAS: https://expo.fyi/creating-google-service-account).
3. Testers: add their Google account emails (or a Google Group) to the internal testing list and
   share the opt-in link. Put that link in `SITE.playStoreUrl` (`apps/web/src/site.ts`) to swap the
   website's "Join the alpha" email button for a store button.

### App content forms

- **Privacy policy:** `https://doseberry.mdali.dev/privacy`
- **Account deletion:** `https://doseberry.mdali.dev/delete-account` (in-app path: Household → Settings → Delete account)
- **Ads:** No ads. **Target audience:** 18+ (not designed for children). **Health apps:** not a medical/health app for humans; pet care reminders.
- **Exact alarms:** the app declares `SCHEDULE_EXACT_ALARM` (the person allows it in phone settings), not
  `USE_EXACT_ALARM`, which Google keeps for alarm-clock and calendar apps. If Play asks why: “Pet
  medication reminders the user schedules for an exact time.”
- **App access:** sign-in is required, so give Google a test account (email + password) with a pet and a
  medication set up.
- **Content rating:** questionnaire → Utility/productivity, no sensitive content.

### Data safety answers (matches the code and the privacy policy)

Encrypted in transit: **yes**. Users can request deletion: **yes** (in-app and web).
Data is not sold and not used for advertising.

| Data type (Play category)                                         | Collected | Shared¹ | Required?                  | Purpose                               |
| ----------------------------------------------------------------- | --------- | ------- | -------------------------- | ------------------------------------- |
| Email address (Personal info)                                     | Yes       | No      | Required                   | Account management, app functionality |
| Other user-generated content (pets, medications, notes, dose log) | Yes       | No      | Required                   | App functionality                     |
| App interactions (Activity)                                       | Yes       | No      | Optional (Settings switch) | Analytics                             |
| Crash logs, Diagnostics (App info and performance)                | Yes       | No      | Optional (same switch)     | App functionality / analytics         |
| User IDs (pseudonymous account id)                                | Yes       | No      | Required                   | Account management, analytics         |

¹ Processors acting on our behalf (Render, Neon, Resend, PostHog, Vercel, Cloudflare) don't count as "sharing" under Play's definition.

Not collected: name, phone, location, contacts, photos, files, payment info, device IDs.

## 6. Device test matrix

Use the test plan in [`alpha-test-plan.md`](alpha-test-plan.md). Cover at least:

- Android 10 or 11 (no notification permission prompt), 13 (runtime permission), 14+ (Reminders screen shows “Reminders may come late” until “Alarms & reminders” is allowed), latest.
- One Samsung or Xiaomi phone (aggressive battery savers).
- Two timezones (change the phone's zone mid-test) and a DST change if one is near.
