# Release process (M18)

Runs from `apps/mobile`. EAS CLI: `pnpm dlx eas-cli@latest <command>` (written `eas` below).

## Versions

| Number                                       | Where                                    | Who changes it                                 |
| -------------------------------------------- | ---------------------------------------- | ---------------------------------------------- |
| App version (`1.0.0`, shown in the store)    | `version` in `app.json`                  | You, by hand, for each store release (semver)  |
| Build number (`versionCode` / `buildNumber`) | EAS servers (`appVersionSource: remote`) | EAS, `autoIncrement` on every production build |
| Runtime version                              | `runtimeVersion.policy: appVersion`      | Follows the app version                        |

Bump `version` when a release adds native code (a new library, an `app.json` change, an Expo SDK
upgrade) or when you want a new store version. Patch (`1.0.1`) for fixes, minor (`1.1.0`) for
features. Because the runtime version follows it, an OTA update only reaches builds with the same
app version, so a JS bundle never lands on a binary it wasn't built for.

## Channels

Each build profile has its own EAS Update channel (`eas.json`): `development`, `preview`,
`production`. A build only receives updates published to its channel.

The update URL is already in `app.json` (`updates.url`).

## Shipping a store release

1. Bump `version` in `app.json` if needed; add a "What's new" entry in
   `apps/web/src/data/changelog.ts` with `version` set.
2. `pnpm format && pnpm lint && pnpm typecheck && pnpm test`, then commit and tag: `git tag v1.1.0`.
3. Build and submit:
   ```bash
   eas build --profile production --platform all --non-interactive --no-wait
   ```
   Don't add `--auto-submit` without credentials for it: in non-interactive mode it fails after
   the builds were already queued, and a retry queues a second pair (cancel the extras with
   `eas build:cancel`).
   - iOS: once the build finishes, send it to App Store Connect. `eas submit` takes the API key
     only from a submit profile (`ascApiKeyPath`, `ascApiKeyIssuerId`, `ascApiKeyId`), not from
     the `EXPO_ASC_*` values in `apps/mobile/.env.local`, so add a local profile with them for the
     run and don't commit it: `eas submit -p ios --id <build id> --profile <that profile>
--non-interactive`. `--what-to-test` needs an Enterprise plan; leave it out. Then submit the
     version for review in App Store Connect.
   - Android: there is no Google service account key for `eas submit`, so download the AAB from
     the build page and upload it in Play Console to the track the testers are on (closed
     testing, "Alpha", during the closed test).
4. Update the store text (`apps/mobile/store.config.json`, `apps/mobile/store/play/`) if a feature
   changed; see [`store-listing.md`](store-listing.md).
5. Push `main` so the website's changelog goes live.

## Shipping a JS-only fix (OTA)

Only for changes to JS/TS and assets, with no native change:

`eas update` does not read the `env` blocks in `eas.json`: the bundle gets its `EXPO_PUBLIC_*`
values from the EAS environment of the same name. `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_WEB_URL`
are set there for `preview` and `production` (since 1.0.0's first update); without them the app
would call `localhost`. Pass `--environment` to match the channel:

```bash
eas update --channel preview --environment preview --message "Fix: …"      # try it on preview builds first
eas update --channel production --environment production --message "Fix: …"
```

Roll back with `eas update:republish` (pick the previous update) or `eas update:roll-back-to-embedded`.
Store rules: OTA is for bug fixes and small changes, never to change what the app does in a way
that would need review.
