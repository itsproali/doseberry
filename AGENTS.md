Doseberry is a pet medication reminder (see `pet-medication-reminder-mvp-prd.md`). It is a pnpm-workspace monorepo:

| Path              | What                                                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile`     | Expo/React Native app (Expo Router, TypeScript). Prioritize mobile-first patterns, performance, and cross-platform compatibility. |
| `apps/api`        | Node.js + Express 5 + TypeScript API, PostgreSQL via Prisma 7. Modular monolith: one folder per feature in `src/modules/`.        |
| `packages/shared` | Domain constants and zod schemas used by both apps. Ships TypeScript source; no React Native or Node-only APIs.                   |

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `apps/mobile/package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

The same applies to Prisma: this repo is on Prisma ORM 7 (config in `apps/api/prisma7.config.ts`, `prisma-client` generator, `@prisma/adapter-pg`). Prisma 8 docs differ; use https://www.prisma.io/docs/orm/v7.

## Commands

This project uses **pnpm** (`pnpm-lock.yaml`). Use `pnpm expo …` / `pnpm dlx …` in place of `npx`.

From the repo root:

```bash
pnpm db:up          # start local PostgreSQL (Docker)
pnpm api            # API dev server on http://localhost:4000/v1
pnpm mobile         # Expo dev server
pnpm android        # build + run the dev build on the Android emulator
pnpm ios            # build + run the dev build on the iOS Simulator
pnpm lint           # lint all workspaces
pnpm typecheck      # typecheck all workspaces
pnpm test           # run all tests
pnpm format         # Prettier (format:check in CI)
pnpm doctor         # expo-doctor
```

Inside `apps/mobile`:

```bash
pnpm expo install <package>  # ALWAYS use instead of pnpm add for app deps — resolves SDK-compatible versions
pnpm expo install --fix      # fix incompatible package versions
```

Inside `apps/api`:

```bash
pnpm db:migrate     # create/apply a migration after editing prisma/schema.prisma
pnpm db:generate    # regenerate the Prisma client
pnpm test           # vitest
```

Run `pnpm format`, `pnpm lint`, `pnpm typecheck` and `pnpm test` before declaring any task done. CI (`.github/workflows/ci.yml`) runs the same checks on every PR.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `apps/mobile/src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code outside `src/app/`: `src/components`, `src/hooks`, `src/features/<feature>`, `src/lib`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Signed-in vs signed-out screens are gated with `Stack.Protected` in `src/app/_layout.tsx`.
- Docs: https://docs.expo.dev/router/introduction.md

## API conventions

- All routes are under `/v1`. Each module owns routes → validation (zod, preferably from `@doseberry/shared`) → service → data access. Business rules live in services, not Express handlers.
- Every read/write checks household membership and role. Errors use `AppError` (`src/lib/errors.ts`) with a stable `code`.
- Retry-prone writes (dose events) require an `Idempotency-Key` header backed by a DB unique constraint.
- Store event instants in UTC; store recurring schedules as local wall time + IANA timezone.

## Code style and conventions

- TypeScript `strict` everywhere. No `any`; prefer `unknown` + zod parsing at boundaries (HTTP bodies, env, storage, API responses).
- Formatting is Prettier's job (`.prettierrc.json`); don't hand-format. ESLint: `eslint-config-expo` for mobile, `typescript-eslint` for API/shared (root `eslint.config.mjs`).
- File names are `kebab-case` (`session-provider.tsx`, `auth.service.ts`). Components `PascalCase`, hooks `useCamelCase`, constants `UPPER_SNAKE_CASE`.
- Use `import type` for type-only imports. Mobile imports use the `@/` alias for `src/`.
- Validation schemas and enums that both apps need go in `packages/shared`; never duplicate them.
- Mobile: one folder per feature in `src/features/<feature>/` (hooks, API calls, components for that feature). Screens in `src/app` stay thin and compose features. Shared UI goes in `src/components`.
- API module layout: `src/modules/<feature>/<feature>.routes.ts` (HTTP only), `<feature>.service.ts` (business rules), plus helpers. Services receive dependencies (prisma, env) as arguments so they can be tested.
- Tests: API tests live in `apps/api/test/`, run against a real Postgres test database, and cover the PRD acceptance criteria they touch.
- Never log secrets, tokens, passwords, or PRD-sensitive data (pet names, medication details, notes, emails).
- Git: branch per feature (`feat/…`, `fix/…`, `chore/…`), small focused commits with imperative subjects, no direct commits to `main`.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`). Run EAS CLI as `pnpm dlx eas-cli@latest <command>` from `apps/mobile`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- `apps/mobile/ios` and `apps/mobile/android` are generated (Continuous Native Generation) and gitignored. Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- The app uses a **development build** (`expo-dev-client`), not Expo Go. After adding a library with native code, rebuild: `pnpm android` / `pnpm ios`, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Never send pet names, medication details, notes or emails to analytics or logs (PRD §14–15).
