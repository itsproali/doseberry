# Sign in with Apple and Google

The app gets an ID token from Apple or Google; the API (`POST /v1/doseberry/auth/oauth` on the platform server) checks its
signature, issuer and audience, then signs in to, links or creates the account by verified
email. Both are free. iOS must offer Apple whenever Google is offered (App Review 4.8).

## Apple (works as soon as the iOS build has the capability)

Nothing to configure for sign-in: `app.json` has `usesAppleSignIn` and EAS turns on the
capability for `com.doseberry.app` on the next build. The API checks the token against
`APPLE_BUNDLE_ID` under `[doseberry]` (default `com.doseberry.app`).

**Relay emails.** People who pick "Hide My Email" get a `@privaterelay.appleid.com` address.
Apple only forwards mail from registered senders: developer.apple.com → Certificates, IDs &
Profiles → Services → **Sign in with Apple for Email Communication** → add `doseberry@mdali.dev`
(and the domain `mdali.dev`). Resend's SPF record on `mdali.dev` makes it pass.

**Revoking on account deletion (recommended for App Review).** Keys → + → name it, tick
**Sign in with Apple**, configure → primary App ID `com.doseberry.app` → Register, download the
`.p8` once. On Render (the platform server) set:

| Variable                      | Value                                                     |
| ----------------------------- | --------------------------------------------------------- |
| `DOSEBERRY_APPLE_TEAM_ID`     | `P2BKBU3P5R`                                              |
| `DOSEBERRY_APPLE_KEY_ID`      | the key's 10-character id                                 |
| `DOSEBERRY_APPLE_PRIVATE_KEY` | the `.p8` contents (newlines as `\n` is fine on one line) |

Locally they go under `[doseberry]` in the platform server's `.env`, without the prefix.

Without them sign-in still works; deletion just doesn't tell Apple.

## Google (needs three OAuth client ids)

Google Cloud Console (free) → create project "Doseberry" → APIs & Services:

1. **OAuth consent screen** (Google Auth Platform → Branding): app name Doseberry, support email
   `doseberry@mdali.dev`, logo, home page `https://doseberry.mdali.dev`, privacy
   `…/privacy`, terms `…/terms`, authorized domain `mdali.dev`. Audience: External → **Publish**
   (only the default `openid email profile` scopes, so no review is needed).
2. **Clients → Create client**, three times:
   - **Web application** "Doseberry API": no URIs needed. Its id is the token audience.
   - **iOS**: bundle id `com.doseberry.app`, team id `P2BKBU3P5R`.
   - **Android**: package `com.doseberry.app` + the SHA-1 of each signing key. Add one Android
     client per key:
     - development builds (React Native debug key):
       `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
     - EAS builds (upload key, also shown by `eas credentials -p android`):
       `74:C0:63:C3:1D:A1:69:F9:38:E9:05:8F:62:97:24:91:86:04:93:88`
     - Play installs: Play Console → App integrity → App signing key → SHA-1

Then set the ids:

| Where                                     | Name                               | Value               |
| ----------------------------------------- | ---------------------------------- | ------------------- |
| EAS env (all environments) + `.env.local` | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | web client id       |
| EAS env (all environments) + `.env.local` | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | iOS client id       |
| Render (`[doseberry]` in local `.env`)    | `DOSEBERRY_GOOGLE_CLIENT_IDS`      | `<web id>,<iOS id>` |

The iOS id also adds the URL scheme Google needs (`app.config.ts`), so rebuild after setting it
(`pnpm ios` / a new EAS build). The Google button stays hidden until the ids are set.
