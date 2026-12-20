# iOS release (M14): TestFlight

Runs from `apps/mobile`. EAS CLI: `pnpm dlx eas-cli@latest <command>` (written `eas` below). Do the
Android guide's §0–§2 first (API, website, PostHog, EAS env vars); iOS uses the same ones.

## 0. What's already set up

| Piece              | Where                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Bundle id          | `com.doseberry.app` (`app.json`)                                                              |
| Icon               | Icon Composer file `assets/expo.icon` (Liquid Glass, light/dark/tinted)                       |
| Tab bar            | `NativeTabs`: Liquid Glass on iOS 26+, SF Symbols                                             |
| Universal Links    | `associatedDomains: applinks:doseberry.mdali.dev` + `/.well-known/apple-app-site-association` |
| Export compliance  | `usesNonExemptEncryption: false` (HTTPS only), so TestFlight doesn't ask each build           |
| Privacy manifest   | `ios.privacyManifests`: no tracking; required-reason APIs declared                            |
| Reminders          | Local notifications, max 48 pending (iOS cap 64), time-sensitive (entitlement in `app.json`)  |
| In-app legal links | Household → Settings → About: help, privacy policy, terms                                     |

## 1. Apple Developer account ($99/year)

1. Enroll at developer.apple.com (individual is fine). Note your **Team ID** (10 characters,
   Membership details).
2. Team ID `P2BKBU3P5R` is already in `apple-app-site-association` and in `eas.json`
   (`submit.production.ios.appleTeamId`). Redeploy the site after changing it. Check:
   `curl -sI https://doseberry.mdali.dev/.well-known/apple-app-site-association` → `200`,
   `content-type: application/json`, no redirect.

## 2. App Store Connect

My Apps → + → New App: platform iOS, name **Doseberry**, language English (U.S.), bundle id
`com.doseberry.app` (EAS registers it on the first build; or create it under Identifiers first),
SKU `doseberry`. Copy the app's **Apple ID** (a number, App Information) into `eas.json`:

```json
"submit": { "production": { "ios": { "ascAppId": "1234567890" } } }
```

## 3. Build and upload to TestFlight

```bash
eas build --profile production --platform ios --auto-submit
```

The first run asks to sign in with your Apple ID and lets EAS create the distribution certificate,
provisioning profile and push key (let it). It turns on the Associated Domains and Time Sensitive
Notifications capabilities from `app.json`. The build lands in TestFlight after Apple's processing
(about 10–30 min).

## 4. TestFlight testers

- **Internal** (up to 100 people on your team in App Store Connect): available right away.
- **External** (anyone, up to 10,000): add a group, submit the build for Beta App Review (usually
  under a day), then turn on **Public link**. Put that link in `SITE.appStoreUrl`
  (`apps/web/src/site.ts`) so the website shows an iPhone button.

Beta App Review needs: a test account (email + password, with a pet and a medication set up), the
review contact (name, email and phone), and "What to test". App Store Connect saves none of the
review details, on this page or on the version page, until the phone number is filled in.

## 5. App Store Connect answers

- **Privacy policy URL:** `https://doseberry.mdali.dev/privacy` · **Support URL:**
  `https://doseberry.mdali.dev/support`
- **Account deletion:** in app (Household → Settings → Delete account), required by Apple.
- **Age rating:** 4+, no objectionable content. **Category:** Lifestyle (secondary: Productivity; see `store-listing.md`).
- **Encryption:** already answered in the build (exempt).

### App Privacy ("nutrition label")

Tracking: **No**. Data linked to the user, none used for tracking or ads:

| Apple data type                   | Linked to user | Purpose                      |
| --------------------------------- | -------------- | ---------------------------- |
| Contact Info → Email Address      | Yes            | App Functionality            |
| User Content → Other User Content | Yes            | App Functionality            |
| Identifiers → User ID             | Yes            | App Functionality, Analytics |
| Usage Data → Product Interaction  | Yes            | Analytics (optional)         |
| Diagnostics → Crash Data          | Yes            | App Functionality (optional) |

Not collected: name, phone, location, contacts, photos, health data, payment info, device ID.

## 6. Device checks (beyond `alpha-test-plan.md`)

- Permission prompt appears on the first reminder setup; denying shows the "Open Settings" path.
- A reminder arrives with the phone locked, with a Focus on (time-sensitive), and with "Hide names".
- Given/Skip from a notification opens the dose screen.
- Tapping an `https://doseberry.mdali.dev/invite#…` link in Messages or Mail opens the app.
- Dark mode, Dynamic Type at the largest size, VoiceOver on Today.
