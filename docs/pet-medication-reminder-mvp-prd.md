# Pet Medication Reminder — MVP Product Requirements

**Status:** Draft for validation. Updated 2026-12-20: Phase 1 (private alpha) is built. The plan now covers the full product, not only the MVP; build order is in `ROADMAP.md`. Sections 5–16 describe the MVP that was built; sections 4 and 17 describe what comes next.  
**Audience:** Product, design, engineering, and early test users

## 1. Product summary and positioning

A mobile app that helps pet households organize medication routines. Users create pet profiles, enter medication instructions and schedules, receive reminders, record dose outcomes, and share care responsibilities with invited caregivers.

**Working positioning:** A clear, dependable medication routine for every pet and every caregiver.

**Value proposition:** Keep each pet’s medication plan, reminders, and dose history in one shared place, including when a caregiver is responsible for the next dose.

The app supports organization and recordkeeping. It does not diagnose conditions, prescribe medications, or replace veterinary instructions.

## 2. Problem and target users

**Problem hypothesis:** Medication routines may involve multiple pets, schedules, and caregivers. When people rely on memory, notes, or separate messages, it can be unclear whether a dose was given. A shared, pet-centered schedule and dose history may reduce coordination friction. Validate this through interviews and prototype testing.

**Primary users:** Pet owners managing ongoing or short-term medication routines.  
**Secondary users:** Household members, family caregivers, and pet sitters who need instructions and a way to report doses. Veterinary practices and professional care providers are possible later segments, outside MVP.

Initial use cases include recurring medications, more than one pet, shared responsibility, and reviewing or sharing recent history.

## 3. Competitor landscape and differentiation hypotheses

Likely alternatives include general medication reminder apps, pet health record apps, calendar/reminder tools, and paper notes or spreadsheets. Competitor features, market shares, and prices have not been researched for this PRD.

| Alternative | Likely appeal | Gap to investigate |
|---|---|---|
| General medication reminders | Familiar reminders and tracking | May not model pets or shared caregiving |
| Pet health record apps | Pet-centered records | Reminder and dose accountability capabilities may vary |
| Calendar or phone reminders | Available and flexible | May lack shared dose history and pet-specific instructions |
| Paper notes or household chat | Familiar, low setup cost | Information can fragment; dose status may be unclear |

**Differentiation hypotheses to test:** Pet-first setup is easier than adapting a human medication app; a shared dose log reduces uncertainty; local alerts preserve a basic reminder loop without server push; a simple timeline is useful beyond reminders. These are hypotheses, not established market facts. Validate with user research and current competitor review.

## 4. Business model and proposed pricing

**Unvalidated assumptions only; not a commitment or market fact.** Begin free to reduce setup friction. Consider a paid household plan only after users demonstrate repeated use and value from sharing.

Possible experiment:
- Free: one household, up to two pets, core schedules, local reminders, recent dose history.
- Plus: more pets, expanded history/export, and additional caregiver seats.
- Test range: US$3.99–6.99 monthly or US$29.99–49.99 annually, localized by market.

These limits and prices are research starting points, tested before the paywall is built (ROADMAP M23).

**Decision (2026-12-20):** Paid features will ship as an optional in-app subscription (Plus), with RevenueCat as the entitlement layer and the plan shared by the whole household (ROADMAP M24). The app stays free to download and never becomes an upfront paid app: Google Play does not allow a free app to become paid, and existing users would lose access. Features users have before Plus launches stay free for them. Free limits are enforced by the API, not only hidden in the app.

## 5. Goals, non-goals, and measures

### MVP goals
- Create a pet and medication schedule.
- Receive a local reminder at the intended local time.
- Record a dose outcome without accidental duplicate records.
- Invite a caregiver with limited, revocable access.
- Review medication and dose history.

### Exclusions

These bounded the MVP. For the full product, the clinical exclusions (diagnosis, treatment or dosing advice, dose calculations, interaction checking, drug databases, AI medical advice, telehealth, prescription verification, pharmacy ordering) stay permanent. The rest are now planned in `ROADMAP.md`: server push and escalation (M26), stock and refill tracking without ordering (M27), as-needed, tapering and user-entered variable doses (M28), billing via in-app subscription (M24), and a web client (M33).

- Diagnosis, treatment recommendations, dosage calculations, or interaction checking.
- Prescription verification, refill ordering, pharmacy integrations, or automated clinical advice.
- SMS/email reminders, escalation chains, or server-generated push reminders.
- Complex tapering, as-needed rules, variable or weight-based doses, and stock tracking.
- Social feeds, AI medical advice, practice dashboards, billing, or telehealth.
- Microservices, Kubernetes, Redis, or a web client in the first release.

### Validation metrics
Track activation (pet + medication + schedule created), notification setup success, weekly dose logging, caregiver invite acceptance and use, week 1/week 4 household retention, notification and sync errors, duplicate events, and crash-free sessions. Qualitatively assess setup comprehension and confidence about dose status. Treat logs as user reports, not proof a medication was ingested. Study willingness to pay directly; downloads alone do not establish it. Set numeric targets after baseline tests.

## 6. MVP scope

**Included:** Email account creation/sign-in; pet profiles (name, species, optional photo, birth date/age, notes); medication records (name, optional strength/form, veterinarian-provided instructions, dates, notes); daily, selected-weekday, and simple custom-interval schedules; local device notifications; given/skipped dose outcomes and visibly inferred overdue state; today view and recent history; household and caregiver invitation; owner/caregiver roles; online sync and basic offline dose queue; account deletion request and core data export; privacy-limited analytics.

**Not included:** Clinical guidance or drug database; dose calculation; stock/refill management; advanced variable schedules; multi-timezone travel automation; organization accounts; subscription gating; third-party reminder channels.

## 7. User journeys

### First reminder
1. User signs up and verifies email.
2. User creates a pet, adds medication details from the veterinarian’s instructions, and selects schedule times and dates.
3. App explains why notification permission is useful and requests it in context.
4. App shows the next dose and notification state.
5. At reminder time the user opens the relevant screen and selects Given or Skip, or dismisses it.
6. The app records the outcome and shows it in history.

### Invite caregiver
1. Owner enters an invitee email or shares a link.
2. App creates an expiring, single-use invitation.
3. Invitee signs in or creates an account and accepts.
4. Caregiver sees household pets, medication instructions, and history; can record or correct dose outcomes.
5. Caregiver cannot manage membership or transfer ownership.
6. Owner revokes access; later server requests are denied.

### Log while offline
1. User records an outcome offline.
2. App stores a pending event locally with a client-generated idempotency key.
3. UI shows saved on this device / awaiting sync.
4. On reconnection, the event syncs; server deduplication makes retries safe and returns the canonical event.

### Review history
User opens a pet timeline, sees recent outcomes and distinguishes user-confirmed reports from inferred overdue states. Core history export is a candidate MVP function, subject to validation.

## 8. Functional requirements

### Accounts and household
- Support sign-up, sign-in, sign-out, refresh, and deletion request.
- A household has an owner and invited caregivers. Pets, medications, schedules, and dose events are household-scoped.
- Every read and write checks household membership and role.

### Pets and medications
- Create, edit, archive, and delete pet profiles subject to retention policy.
- Medication instructions are user-entered; prompt users to follow the veterinarian’s label/instructions.
- A medication may have multiple schedules and an active date range.
- Editing schedules never rewrites historical dose events. Archive medications or preserve references so history remains readable.

### Schedules and reminders
- Keep schedule intent separate from dose events.
- Schedule local notifications for upcoming doses; reconcile after app launch, schedule edits, timezone changes, permission changes, and reboot where platform support allows.
- If notifications are denied, retain the schedule and show due items in-app.
- Do not claim a notification was delivered just because it was scheduled.

### Dose logging
- Dose event references medication and, where applicable, a scheduled occurrence.
- Record given or skipped, timestamp, actor, and optional note.
- After a configurable grace period, show an overdue/missed reminder state as an inference, never as user confirmation.
- Prevent duplicate events for an occurrence. Corrections are explicit and auditable.

### Caregiver permissions
- Owner has full household, pet, medication, schedule, invitation, and membership control.
- Caregiver can view household data and record/correct dose outcomes; cannot manage membership or transfer ownership.
- Invitations are random, single-use, expiring, and stored hashed. Revocation takes effect at the next server authorization check.
- MVP sharing is household-wide; disclose this when inviting.

## 9. Notification behavior

- Use Expo Notifications for local device scheduling.
- User selects local wall-clock time and timezone; store the IANA timezone identifier with schedule intent.
- Notification identifies pet and medication using user-entered names. Offer generic lock-screen wording to limit sensitive detail.
- Tapping opens the relevant dose screen. For stale reminders, show current status and allow correction; never silently log.
- Handle denied permission, OS-disabled notifications, reinstall, edits, and platform pending-notification limits.
- Schedule a rolling horizon and refresh at launch and after edits.
- Do not rely on background execution for exact timing. In-app due state remains the schedule source of truth.
- Each caregiver device opts in and schedules locally; cross-device alerts are not synchronized in MVP.

## 10. Data model and schema outline

Use PostgreSQL, UUID primary keys, tenant scoping by household, UTC event instants, and migrations managed through Prisma.

| Entity | Important fields and constraints |
|---|---|
| User | id, normalized unique email, passwordHash or auth subject, emailVerifiedAt, createdAt, deletedAt |
| Session | id, userId, refreshTokenHash, expiresAt, revokedAt, device metadata |
| Household | id, name, ownerUserId, createdAt, updatedAt |
| HouseholdMember | householdId, userId, role (OWNER/CAREGIVER), status, joinedAt; unique householdId + userId |
| Invitation | id, householdId, invitedEmail, role, tokenHash, expiresAt, acceptedAt, revokedAt, createdByUserId |
| Pet | id, householdId, name, species, birthDate?, photoKey?, notes?, archivedAt, timestamps |
| Medication | id, householdId, petId, name, strength?, form?, instructions, startAt, endAt, archivedAt, timestamps |
| MedicationSchedule | id, householdId, medicationId, timezone, local time(s), recurrence rule, date range, active, version, timestamps |
| DoseOccurrence (optional materialization) | id, scheduleId, scheduledForUtc, localDate, timezone; unique scheduleId + scheduledForUtc |
| DoseEvent | id, householdId, medicationId, scheduleId?, occurrenceId?, status, scheduledForUtc, recordedAtUtc, recordedByUserId, note?, idempotencyKey, supersedesEventId?; unique householdId + idempotencyKey |

Integrity requirements: scope foreign keys by household where practical; ensure medication and schedule tenant/pet agreement; append corrections rather than overwriting history; index household/archival, pet/active, schedule/occurrence time, and household/event time. Define retention and deletion behavior before production. Analytics must not receive names, notes, emails, or medication details.

## 11. API outline

Version under /v1, JSON over HTTPS, bearer access tokens, rotating hashed refresh tokens, stable error codes, validation details, request IDs, and opaque pagination cursors.

| Method and path | Purpose |
|---|---|
| POST /auth/register, /auth/login, /auth/refresh, /auth/logout | Account/session lifecycle |
| GET /me | Current user and memberships |
| GET/POST /households | Read/create household |
| POST /households/:id/invitations | Invite caregiver |
| POST /invitations/:token/accept | Accept invitation |
| DELETE /households/:id/members/:userId | Revoke membership |
| GET/POST /pets; GET/PATCH/DELETE /pets/:petId | Pet CRUD/archive |
| GET/POST /pets/:petId/medications | List/create medication |
| GET/PATCH/DELETE /medications/:id | Medication read/edit/archive |
| GET/POST /medications/:id/schedules | List/create schedule |
| PATCH/DELETE /schedules/:id | Edit/deactivate schedule |
| GET /pets/:petId/doses | Dose history and due items |
| POST /dose-events | Record outcome; require Idempotency-Key |
| POST /dose-events/:id/corrections | Append auditable correction |
| GET /sync/changes?cursor=... | Incremental offline reconciliation |
| DELETE /me | Start account deletion |

Use HTTPS only. Authorization errors must not reveal whether another household’s resource exists. Enforce idempotency for retry-prone writes, backed by a database uniqueness constraint.

## 12. Architecture and technology

- Mobile: React Native + Expo + TypeScript.
- API: Node.js + Express.js + TypeScript.
- Data: PostgreSQL + Prisma migrations.
- Auth: JWT access token + rotating refresh token; Argon2id or bcrypt if password auth is handled directly.
- Notifications: Expo Notifications, local.
- Optional photos: private S3-compatible storage.
- Analytics: PostHog with a reviewed event allowlist.
- Later payments: RevenueCat only if paid tier is validated.
- Deployment direction: AWS; choose concrete services during implementation planning.

**Modular monolith:** One deployable API, organized into auth, users, households, pets, medications, schedules, dose-events, caregivers, and sync modules. Each module owns routing/controller, validation, service, and data access. Business rules live in services, not Express handlers. Shared areas cover config, database, auth, errors, validation, and logging. Add workers only for a demonstrated asynchronous need. Do not split into microservices for MVP.

## 13. Offline, idempotency, and timezone rules

- Cache only the data needed for the chosen household and recent history; use encrypted device storage where feasible.
- Queue offline dose events with client-generated UUID idempotency keys.
- Sync with at-least-once delivery; server uniqueness makes retries safe.
- Use server cursors or ordered change records for incremental sync.
- Resolve conflicts by appending correction events, not last-write-wins history replacement.
- Show sync state and persistent failures.
- Persist event instants in UTC and recurring intent as local wall time plus IANA timezone; never represent recurrence as fixed UTC.
- For daylight-saving gaps, move to the next valid local time and document this rule. For ambiguous repeated times, choose the first occurrence unless research supports another rule.
- Device travel does not silently change the configured timezone. Keep occurrence identity stable across recalculation to avoid duplicates.
- Same idempotency key + same request returns the original result; same key + different request returns conflict. Store key/request hash/result for a defined period.

## 14. Auth, security, and privacy

- TLS everywhere; encrypt backups and object storage.
- Hash passwords; never log credentials or tokens. Hash, rotate, and revoke refresh tokens; support session revocation.
- Apply least privilege and household scoping on every route/query.
- Validate and rate-limit authentication, reset, and invitation endpoints.
- Hash short-lived invitation tokens and keep sensitive data out of URLs/logs.
- Minimize analytics and diagnostics; never send medication names, free text, emails, or pet details to analytics.
- Private-by-default pet photos with signed URLs; offer generic lock-screen notification text.
- Document privacy, consent, retention, export, and deletion before public release.
- Do not claim regulatory compliance without jurisdiction-specific assessment.

## 15. Analytics events

Use pseudonymous IDs and no medical free text. Candidate events: account_created, pet_created, medication_created, schedule_created, notification_permission_result, dose_reminder_opened, dose_status_recorded (category only), dose_event_sync_failed/succeeded, caregiver_invite_sent/accepted, history_viewed, account_deletion_requested. Include app version, platform, and coarse failure reason only where useful. Define ownership and retention.

## 16. Acceptance criteria

1. Owner creates household, pet, medication, and supported schedule; every record is correctly household-scoped.
2. Next dose and timezone are visible in the app.
3. With permission, next supported local alert is scheduled; edits replace affected notifications.
4. With permission denied, schedule remains usable and notification state is clear.
5. User can mark an occurrence given/skipped and see actor and recorded time.
6. Replaying a dose request with the same idempotency key returns one event; conflicting payload is rejected.
7. Caregiver can accept an unexpired invite, view shared data, and log doses, but cannot manage membership or transfer ownership.
8. Revocation blocks later API access.
9. Offline events show pending and sync without duplicates.
10. Schedule edits do not mutate historical events.
11. Inferred overdue state is visibly distinct from user-confirmed status.
12. Validation errors are actionable; cross-household object access is denied.
13. Account deletion request and core data export flows are documented and usable.
14. Analytics capture the agreed funnel without medication names or free-text notes.

## 17. Release phases

**Phase 0 — Discovery/prototype:** Interview owners and caregivers; review alternatives; test setup, schedule, logging, and sharing; examine free/paid boundaries and price range as hypotheses.

**Phase 1 — Private alpha:** Build account/household, pet, medication, schedule, local alerts, dose log, role authorization, idempotency, offline queue, telemetry, and basic export/deletion paths. Test across iOS/Android and timezones.

**Phase 1 status:** Built (ROADMAP M0–M16); store release in progress (M17–M18).

**Phase 2 — Public release and reliability:** Release on Play Store and App Store; improve onboarding and notification reliability; expand caregiver and sync reliability; measure activation, repeat logging, retention, and coordination feedback (ROADMAP A–B, M17–M22).

**Phase 3 — Plus subscription:** Test plan limits and prices with active users, then ship the optional in-app subscription (ROADMAP C, M23–M24).

**Phase 4 — Full product:** Pet photos, server push and caregiver escalation, refill and stock tracking, richer schedules, vet-visit reports, other recurring care, widgets and watch, localization, a web app, and sitter / vet sharing (ROADMAP D–E, M25–M34). Clinic or practice software stays a separate decision.

## 18. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Reminder interpreted as medical advice | Scope language; user-entered instructions only; no dosage recommendations |
| Local notification unreliable or denied | Permission education, in-app due view, rolling scheduling, device testing |
| Log creates false confidence | Label as user-reported; distinguish inferred overdue state |
| Caregiver conflict/accidental edits | Least privilege, audit trail, owner controls, revocation |
| Timezone/DST error | Store local time + IANA zone; test DST and travel behavior |
| Offline conflicts duplicate/lose events | Server idempotency, append corrections, visible sync status |
| Sensitive health detail leaks | Data minimization, generic alert option, analytics allowlist, private storage |
| Scope expands into clinical/practice software | Keep exclusions; validate adjacent needs separately |
| Price assumptions wrong | Research and test only after value evidence |

## 19. Open implementation decisions

- Exact initial recurrence rules (daily, selected weekdays, multiple times).
- Email, link, or both for alpha caregiver invitations.
- Grace period and whether overdue is computed at read time or materialized.
- Offline cache encryption approach.
- Retention/deletion treatment for audit events.
- AWS services, monitoring, backups, and deployment environment.
- Initial language and launch markets.
- Whether export belongs in MVP or the first follow-on increment.

**Decision discipline:** Stack and architecture decisions above reflect the referenced conversation. Positioning, competitor gaps, differentiation, pricing, and market assumptions remain hypotheses until validated.

