# Honora backend

Strict-TypeScript NestJS modular monolith using `@nestjs/platform-fastify`. PostgreSQL, accessed through Prisma 7's `PrismaPg` runtime adapter, is authoritative for application records. Redis is used only for expiring authentication/token state, rate limits and BullMQ queues. There is no fixed user, in-memory application repository, generated activity or authentication bypass.

## Requirements and setup

Use Node.js 22.12 or newer, PostgreSQL with permission to create the `citext` and `pgcrypto` extensions, and Redis. Copy `.env.example` to `.env` and replace its placeholders. `JWT_SECRET` is always required and must have at least 32 characters; there is no fallback secret.

Production validation additionally requires:

- `NODE_ENV=production`, an explicit `DATABASE_URL` and `REDIS_URL`.
- `APP_URL` and comma-separated `CORS_ORIGINS`; wildcard CORS is rejected.
- `COOKIE_SECURE=true` (the production default and enforced value).
- `EMAIL_MODE=smtp`, `SMTP_HOST` and `EMAIL_FROM`. Configure SMTP port/security and credentials as required by the provider. Console email delivery is rejected in production.
- `TRUST_PROXY=true` only when the deployment's trusted reverse proxy supplies client addresses.

Email verification is required by default in production (`REQUIRE_EMAIL_VERIFICATION=true`). It can be explicitly disabled for a controlled environment; registration then creates verified account state and returns auth cookies. Outside production, `EMAIL_MODE=console` prints actionable verification/reset links for local development. It does not send email.

Install dependencies from the workspace when the dependency installation task permits it, then run:

```sh
npm run prisma:generate -w backend
npm run prisma:migrate -w backend
npm run prisma:seed -w backend
npm run typecheck -w backend
npm test -w backend
npm run build -w backend
npm run dev -w backend
```

The API listens on `3001` by default under `/v1`. `npm run dev:worker -w backend` starts the separate development worker. A compiled production start that applies migrations, seeds reference data and starts the API is:

```sh
npm run start:production -w backend
npm run worker -w backend
```

Run the worker as a separate process for deadline sweeps and scheduled weekly/annual finalization. Migrations and seeding are idempotent. Seed data is limited to categories, ten placement-badge definitions, policy/app settings and optional curated challenges with zero members. An administrator is created only when both `ADMIN_EMAIL` and a 12-72-byte `ADMIN_PASSWORD` are explicitly supplied. There is no default credential and an existing non-admin is never silently promoted.

## Authentication and request security

- Registration creates a bcrypt-hashed password, profile, settings and zeroed streak in PostgreSQL. Passwords are limited to bcrypt's 72-byte input boundary.
- Access tokens are short-lived HS256 JWTs. Refresh tokens are opaque random values in secure HttpOnly SameSite=Lax cookies. Redis stores only SHA-256 token hashes, session/user identifiers and TTLs.
- Refresh rotation is an atomic Redis Lua operation. A rotated token cannot be reused. Logout removes the refresh session; password reset revokes every remembered session. Access verification also requires the current Redis session and an active database user.
- Verification and password-reset tokens are random, hashed at rest in Redis, expiring and consumed once. Recovery and resend responses are account-enumeration-resistant and say instructions were *requested*, not that delivery succeeded. Registration returns an explicit 503 if its required verification email cannot be sent; resend is available.
- Private controllers use `AuthGuard`, which resolves the current user from the access session and PostgreSQL. Services additionally scope owned records. Admin routes also require the database `ADMIN` role.
- Auth writes have Redis-backed route/IP limits, all routes have a global Redis-backed limit, DTOs are allow-listed and validated, security headers are enabled, and cookie writes have origin checks. CORS is credentialed and restricted to configured origins so Next.js same-origin rewrites work without a wildcard.
- Responses include request IDs and a consistent error envelope. `GET /v1/health` performs a real database readiness query and returns 503 if it fails.

### Auth contract

All paths below are under `/v1`.

- `POST /auth/register {email,password,name,username,timezone}` returns `{user,verificationRequired}`. Cookies are set when verification is not required.
- `POST /auth/login {email,password}` returns `{user}` and sets both cookies.
- `POST /auth/logout` clears cookies and revokes the presented refresh session.
- `POST /auth/refresh` rotates cookies and returns `{user}`.
- `GET /auth/me` returns `{profile,settings}`.
- `POST /auth/verify-email {token}` verifies the account, sets cookies and returns `{user}`.
- `POST /auth/forgot-password {email}` and `POST /auth/resend-verification {email}` return generic `{message}` responses.
- `POST /auth/reset-password {token,password}` resets the password and revokes sessions.

## Persistent application flows

### Bootstrap and onboarding

`GET /bootstrap` requires authentication and preserves the application shape: `{profile,stats,missions,honesty,leaderboard,badges,hallOfFame,focusSessions,posts,challenges,notifications,settings}`. There is no mode flag or sample entity. A new account has 1000 provisional honesty, zero XP/activity/streaks, null consistency/rank, no posts/badges/hall-of-fame entries and no invented leaderboard participants. Public leaderboard rows come from real weekly rows whose owners opted into stats; the current user can always see their own real row/rank.

`PATCH /me/onboarding` accepts goals, interests, schedule, optional privacy and timezone. It stores them in `user_settings.notification_prefs`/`privacy_prefs` and creates three deterministic, preference-specific curated offers once per onboarding template. Availability controls planned duration and interests select the category. Offers over 60 minutes are structurally ranked; exactly 60 minutes or less is non-ranked.

### Missions and scoring

Existing routes remain: `GET /missions`, `GET /missions/:id`, `POST /missions/:id/accept`, `/decline` and `/outcome`.

- Acceptance locks the user in a serializable transaction, snapshots local date/timezone/week and atomically reserves slots 1-5. Only `PLATFORM`/`AI` work planned **strictly over 60 minutes** can be ranked. Personal and exactly-60-minute work is non-ranked. A sixth eligible acceptance returns 409; it is never converted silently.
- Acceptance and decline append task logs. Declining an offer has no score effect.
- Outcome requires `{outcome:'COMPLETED'|'FAILED',reflection?,idempotencyKey}`. The task-log key, row locks and serializable transaction make retries idempotent. Ranked outcomes append permanent honesty and XP events once and update score caches, streak, consistency and the week row once. Provisional policy `provisional-v1` awards +1 honesty for completion and +2 for honest failure; failure receives no completion or 70-point weekly completion credit. Non-ranked outcomes receive no ranked ledger/score credit.
- Late completion is rejected. The documented review path is `POST /reports` with `kind:'review'`, `targetTaskId` and a reason. An administrator can audit a restoration from `MISSED` to `ACCEPTED` with a new future deadline through `POST /admin/missions/:id/restore`; only then can an outcome be submitted.
- The worker marks expired accepted tasks `MISSED` once and applies the provisional ranked -5 missed event. It does not infer fraud. Weekly rows separate periods; permanent logs, XP, badges and longest streak never reset.
- Self-reported focus contributes a daily-capped provisional bonus (`30 * min(minutes / 60, 5)`). Completion contributes 70 points per ranked completion. The weekly worker waits a 24-hour review grace period; the annual worker waits until January 7. Administrators can explicitly finalize with a reason.
- Weekly finalization uses a database advisory lock, stable score/completion/focus/UUID ordering, distinct rank badges and unique award/notification keys. Only positive-score rows qualify for placement. Annual finalization uses only weekly placement badges attributed by week-start year, then rank-one count and UUID tie-breaks, archiving at most ten actual winners.

### Focus

`GET/POST /focus/sessions` and `PATCH /focus/sessions/:id` persist start, pause, resume and finish. Presets are 25/50/90 minutes and custom integer durations are 5-180 minutes. A partial unique index permits one unfinished session per user. The persisted segment timestamp and server clock bound elapsed active seconds to the planned duration; paused time is excluded. Focus remains `SELF_REPORTED`, never proof of work or dishonesty.

### Social, challenges and settings

- Posts, edits/soft deletion, comments/replies, idempotent likes, follows and notification reads use owned/visible PostgreSQL records. `GET /profiles/:username` hides private profiles and omits stats unless shared (or viewed by self/admin); it never exposes email or financial data.
- `GET /challenges`, `POST /challenges/:id/join` and `PATCH /challenges/:id/progress` persist membership and monotonic 0-100 progress. Challenges do not alter ranked slots.
- `GET/PATCH /settings` and aliases `GET/PATCH /me/settings` persist theme, language, prospective timezone, notification/privacy/AI preferences and boolean `financialConsent`. Consent changes record policy version, timestamps and an audit-log entry. No card fields exist.
- `PATCH /me/profile` updates owned profile fields. `GET /me/export` returns a JSON-safe export of user-related records without password hashes, provider subjects or Stripe customer identifiers. `POST /me/deletion-request` creates an audited open review case; it does not pretend immediate erasure.
- `POST /reports` accepts exactly one target and `kind:'abuse'|'appeal'|'review'`. Mission/outcome, honesty and payment reviews are restricted to the owner's records. The fixed report schema stores the kind as an uppercase reason prefix.

### Coach

`POST /coach/reports {period:'week'|'month'}` reads actual persisted tasks, focus and profile metrics and writes `ai_reports`. The implemented provider is deterministic `RULES_BASED_V1`, returned as `source:'rules-based'`, `aiGenerated:false`. It makes no fraud, medical or financial inference. No external AI provider is configured by this backend.

### Billing

`GET /billing` returns actual consent fields, payment/subscription records and explicit disabled-feature state. `POST /billing/checkout` always returns 503 and creates no payment attempt. A consenting user's downward 700-threshold crossing can create a **pending review** USD 300-cent candidate only when the server `penalty_kill_switch` reference setting is explicitly enabled; it defaults OFF. Candidates have consent version and a 72-hour eligibility window. There is no charging route, Stripe webhook, subscription checkout or simulated provider success.

### Administration

`GET /admin/overview` returns live safe user records, reports, appeals, audit records, app settings and pending-review count. Reason-audited routes cover report review, post moderation, mission restoration, compensating honesty reversal, user suspension/reactivation, pending-payment cancellation, feature-flag updates and weekly/annual finalization. Ordinary users receive 403. Financial penalties, evidence and private content are not exposed on public profiles.

## Database migration

`prisma/schema.prisma` retains exactly 28 application models. `prisma/migrations/20261208000000_initial/migration.sql` contains all snake_case tables/columns, enums, relations and generated indexes plus hand-reviewed SQL for:

- `citext`/`pgcrypto`, score/duration/date/progress/money/consent checks and exactly-one-report-target validation.
- Ranked-slot invariants, partial unique finalized ranks, one weekly award and one unfinished focus session.
- Same-post comment-parent triggers, unread/FK indexes and append-only task/honesty/XP/audit/badge/annual ledgers.
- Immutable finalized weekly rows and annual archives. Corrections use new compensating records, not ledger deletion.

## Verification and remaining external work

Vitest covers the >60/60 boundary, personal-work eligibility, sixth-slot behavior, score deltas, streak idempotency, stable ties, focus bounds and the daily focus cap. Specs and `dist` are excluded from test discovery; specs are excluded from typecheck/build. Prisma validation/generation needs no live database. Live migration, SMTP delivery, Redis rotation, concurrent PostgreSQL requests and worker reruns must still be exercised against staging infrastructure before deployment; unit tests do not claim to replace those integration checks.

External production work not represented as implemented here: Stripe provider approval/integration/webhooks/reconciliation, R2 media upload/signing, Socket.IO, Google OAuth, an external AI provider, automated legal-retention erasure, and outbound delivery of in-app notifications. SMTP is implemented specifically for verification and recovery email. Payment and unavailable checkout behavior is explicit rather than simulated.
