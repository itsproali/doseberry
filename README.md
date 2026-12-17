# Doseberry

Pet medication reminders shared across a household. Product scope: [`pet-medication-reminder-mvp-prd.md`](pet-medication-reminder-mvp-prd.md).

```
apps/
  mobile/     Expo SDK 58 app (Expo Router, dev client, local notifications)
  api/        Express 5 + Prisma 7 + PostgreSQL API (modular monolith)
  web/        Astro static website: landing, legal, help, /invite (doseberry.mdali.dev)
packages/
  shared/     Domain constants + zod schemas shared by both apps
docker-compose.yml   Local PostgreSQL
```

## Machine setup (macOS, Apple Silicon) — all free, no Android Studio

| Tool                           | Install                                            | Used for                    |
| ------------------------------ | -------------------------------------------------- | --------------------------- |
| Node 24 + pnpm 10              | nvm / corepack                                     | everything                  |
| Docker Desktop                 | already installed                                  | local PostgreSQL            |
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
cp apps/api/.env.example apps/api/.env   # already done on this machine
pnpm db:up                               # PostgreSQL in Docker
pnpm db:migrate                          # apply Prisma migrations
pnpm api                                 # http://localhost:4000/v1/health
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

| Command                                          |                                                    |
| ------------------------------------------------ | -------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm test`     | checks across all workspaces                       |
| `pnpm db:studio`                                 | browse the database                                |
| `pnpm doctor`                                    | `expo-doctor`                                      |
| `cd apps/api && pnpm db:migrate --name <change>` | new migration after editing `prisma/schema.prisma` |

The app finds the API automatically in development (same host that serves Metro, port 4000). Override with `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local`.

## Known workarounds

- `patches/expo-dev-launcher@58.1.1.patch`: `expo-dev-launcher` 58.1.1 calls an iOS 27.1 API that Xcode 27.0 cannot compile. After updating Xcode to 27.1+, delete the patch and its `patchedDependencies` entry in `pnpm-workspace.yaml`, then run `pnpm install` and `cd apps/mobile && rm -rf ios && pnpm ios`.
