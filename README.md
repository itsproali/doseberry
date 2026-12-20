# Doseberry

Pet medication reminders shared across a household. Product scope: [`docs/pet-medication-reminder-mvp-prd.md`](docs/pet-medication-reminder-mvp-prd.md).

```
apps/
  mobile/     Expo SDK 58 app (Expo Router, dev client, local notifications)
  web/        Astro static website: landing, legal, help, /invite (doseberry.mdali.dev)
packages/
  shared/     Domain constants + zod schemas shared by the apps and the API
```

The API is not in this repo: it is the `doseberry` app of the platform server
(`../platform-server`, served under `/v1/doseberry`). See `docs/DOSEBERRY.md` there.

## Machine setup (macOS, Apple Silicon) — all free, no Android Studio

| Tool                           | Install                                            | Used for                    |
| ------------------------------ | -------------------------------------------------- | --------------------------- |
| Node 24 + pnpm 10              | nvm / corepack                                     | everything                  |
| Xcode + iOS Simulator runtime  | App Store, then `xcodebuild -downloadPlatform iOS` | iOS Simulator builds        |
| OpenJDK 17                     | `brew install openjdk@17`                          | Android (Gradle) builds     |
| Android SDK command-line tools | `brew install --cask android-commandlinetools`     | `sdkmanager` / `avdmanager` |

Android SDK packages live in `~/Library/Android/sdk` (where Expo CLI looks by default):

```bash
sdkmanager --sdk_root=$HOME/Library/Android/sdk \
  "cmdline-tools;latest" "platform-tools" "emulator" \
  "platforms;android-37.0" "build-tools;37.0.0" \
  "system-images;android-37.0;google_apis_playstore;arm64-v8a"

avdmanager create avd -n Pixel_API_37 -d pixel_9a \
  -k "system-images;android-37.0;google_apis_playstore;arm64-v8a"
```

`~/.zshrc` contains:

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$JAVA_HOME/bin:$PATH
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH
```

## First run

```bash
pnpm install
```

The API runs from the platform server, in its own terminal. Its `pnpm dev` starts a local
PostgreSQL (no Docker), applies the migrations and watches the code:

```bash
cd ../platform-server
pnpm install
cp .env.example .env    # already done on this machine; Doseberry settings go under [doseberry]
pnpm dev                # http://localhost:8080/v1/doseberry/health
```

In a second terminal:

```bash
emulator -avd Pixel_API_37 &   # or let the next command start it
pnpm android                   # first run builds the native dev client (a few minutes)
pnpm ios                       # same for the iOS Simulator
```

After the first native build, day-to-day you only need `pnpm mobile` (Metro) — rebuild with `pnpm android` / `pnpm ios` only after adding a package with native code or changing `app.json` plugins.

**Physical Android phone (free):** enable USB debugging, plug it in, `adb devices`, then `pnpm android`. Keep the phone on the same Wi-Fi as the Mac so it can reach the API.

**Cloud builds (optional):** `cd apps/mobile && pnpm dlx eas-cli@latest build --profile development --platform android` — the free Expo plan includes a monthly build quota.

**Website:** `pnpm --filter @doseberry/web dev` (http://localhost:4321). Releasing: [`docs/android-release.md`](docs/android-release.md); testing: [`docs/alpha-test-plan.md`](docs/alpha-test-plan.md).

## Everyday commands

| Command                                      |                              |
| -------------------------------------------- | ---------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | checks across all workspaces |
| `pnpm doctor`                                | `expo-doctor`                |

The app finds the API automatically in development (same host that serves Metro, port 8080, path `/v1/doseberry`). Override with `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local`; the website uses `PUBLIC_API_URL`.

**Changing `packages/shared`:** the platform server keeps a copy. After editing it here, run `pnpm sync:doseberry` in `../platform-server` (its `pnpm sync:doseberry --check` fails while the copy is out of date). Database migrations and API tests live there too.

## Known workarounds

- `patches/expo-dev-launcher@58.1.1.patch`: `expo-dev-launcher` 58.1.1 calls an iOS 27.1 API that Xcode 27.0 cannot compile. After updating Xcode to 27.1+, delete the patch and its `patchedDependencies` entry in `pnpm-workspace.yaml`, then run `pnpm install` and `cd apps/mobile && rm -rf ios && pnpm ios`.
