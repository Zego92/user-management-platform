# user-management-platform

Back-office user management system: NestJS API, React dashboard, PostgreSQL.

## Prerequisites

- Docker with Compose v2 (required for the stack, integration and e2e tests, security checks)
- Node.js 26 (`.nvmrc`) and pnpm 12 (`packageManager` in `package.json`), for local tooling

## Run the production-like stack

```bash
cp .env.example .env   # set POSTGRES_PASSWORD
docker compose up --build
```

Open http://localhost:8080. nginx serves the web app and proxies `/api` to the API;
the API and the database are not published to the host. A one-shot `migrate` service
applies migrations and, with `SEED=true`, loads demo data before the API starts.
Every published port listens on `127.0.0.1` only, because the demo ships known
passwords, open sign-up and a cookie without `Secure`. To reach the app from another
machine, set `BIND_ADDRESS=0.0.0.0` and add its origin to `ALLOWED_ORIGINS` (a
comma-separated list; the default is `localhost` and `127.0.0.1` on `WEB_PORT`). The
origin check only stops cross-site browser requests; it is not network access control.

Demo data: 36 users (24 active, 12 inactive) and a few sessions. Sign in as
`admin@example.com` with `SEED_ADMIN_PASSWORD`; every other seeded user has
`SEED_USER_PASSWORD`. Seeding is idempotent and meant for demos, never for a real
production database.

## Develop with hot reload

```bash
pnpm install
pnpm docker:dev
```

- Web (Vite HMR): http://localhost:5173, proxies `/api` to the API
- API (`nest --watch`): http://localhost:3000, OpenAPI UI at `/api/docs`
- PostgreSQL: `localhost:5432`

The API container applies migrations and seeds on start. Source code is bind-mounted,
so edits apply without restarting containers. Ports come from `.env` (see
`.env.example`) if the defaults are taken. After changing `prisma/schema.prisma`, run
`pnpm --filter @ump/api db:migrate`.

After `git pull`, `git pull --rebase` or a branch switch, git hooks keep the local
environment in sync: a changed lockfile triggers `pnpm install`, changed Prisma files
regenerate the client and apply new migrations to the running dev database. The hooks
only touch the local dev stack; set `HUSKY=0` to skip them.

## Challenge requirements

| Requirement                                                        | Where                                                                                                                                                                                                                           | Tests                                                                                                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| User and Session models with the listed fields                     | [Data model](#data-model), `apps/api/prisma/schema.prisma`                                                                                                                                                                      | `apps/api/tests/integration/users.int-spec.ts`                                                                                      |
| Create, fetch all, update and remove users                         | `/users` endpoints, [API](#api)                                                                                                                                                                                                 | `apps/api/tests/integration/users.int-spec.ts`                                                                                      |
| Create and terminate sessions                                      | `/sessions` endpoints, [Sessions](#sessions)                                                                                                                                                                                    | `apps/api/tests/integration/auth.int-spec.ts`, `apps/api/tests/integration/sessions.int-spec.ts`                                    |
| Creation time never changes, last update time always moves         | `@updatedAt`, update DTO without timestamps                                                                                                                                                                                     | `apps/api/tests/integration/users.int-spec.ts`, `apps/api/tests/integration/auth.int-spec.ts`                                       |
| Inactive users cannot change first or last name                    | conditional `UPDATE`, [ADR 5](docs/adr/0005-domain-rules-as-atomic-conditional-updates.md)                                                                                                                                      | `apps/api/tests/integration/users.int-spec.ts`, `apps/api/tests/integration/concurrency.int-spec.ts`                                |
| Inactive users cannot create a session                             | conditional `UPDATE` on sign-in, ADR 5                                                                                                                                                                                          | `apps/api/tests/integration/auth.int-spec.ts`, `apps/api/tests/integration/concurrency.int-spec.ts`, `tests/e2e/specs/auth.spec.ts` |
| Sign-up by default without a session, welcome page with one        | web routes, [Web app](#web-app)                                                                                                                                                                                                 | `tests/e2e/specs/auth.spec.ts`, `apps/web/tests/component/pages/auth.spec.tsx`                                                      |
| Switch between sign-up and sign-in                                 | links on both pages                                                                                                                                                                                                             | `tests/e2e/specs/auth.spec.ts`                                                                                                      |
| Password confirmation checked on the client                        | `signUpSchema` in `apps/web/src/features/auth`                                                                                                                                                                                  | `tests/e2e/specs/auth.spec.ts`, `apps/web/tests/component/pages/auth.spec.tsx`                                                      |
| Welcome page with `Hello <first name>`, Log Out returns to sign-in | `UsersPage`, `useSignOut`                                                                                                                                                                                                       | `tests/e2e/specs/auth.spec.ts`                                                                                                      |
| Every request carries the session identifier from the response     | **Deliberate deviation**: the response returns the session `id`; requests carry an HttpOnly cookie bound to exactly that session. See [Sessions](#sessions) and [ADR 3](docs/adr/0003-opaque-sessions-in-an-httponly-cookie.md) | `apps/api/tests/integration/auth.int-spec.ts`, `apps/api/tests/integration/sessions.int-spec.ts`                                    |
| Dashboard with 6 users per page: list, create, update, delete      | `UsersPage`, `PAGE_SIZE`                                                                                                                                                                                                        | `tests/e2e/specs/users.spec.ts`, `apps/web/tests/component/pages/users.spec.tsx`                                                    |
| Dashboard only for signed-in users                                 | `SessionGuard` on the API, `RequireAuth` on the web                                                                                                                                                                             | `apps/api/tests/integration/users.int-spec.ts`, `tests/e2e/specs/auth.spec.ts`                                                      |
| Dark and light theme kept across launches                          | `ThemeToggle`, MUI `useColorScheme` kept in `localStorage`                                                                                                                                                                      | `tests/e2e/specs/theme.spec.ts`, `apps/web/tests/component/shared/ThemeToggle.spec.tsx`                                             |
| Tests, containers, README                                          | [Quality gates](#quality-gates), `compose.yaml`                                                                                                                                                                                 | CI                                                                                                                                  |
| Node.js 22+, TypeScript 5+, React 18+, Playwright 1.50+            | Node.js 26, TypeScript 6, React 19, Playwright 1.66                                                                                                                                                                             | CI                                                                                                                                  |

## Web app

React 19 with Material UI, React Router, TanStack Query and React Hook Form with Zod.

- Without a session `/` opens sign-up; sign-up and sign-in link to each other. Sign-up
  checks that both passwords match before calling the API.
- Signing in or up opens the dashboard at `/users`, which greets the user
  (`Hello, <first name>`) and is only reachable with a session. Log out ends the session
  and returns to sign-in. An expired session sends any page back to sign-in.
- The dashboard lists six users per page (the page lives in the URL), and creates,
  edits and deletes users in dialogs. The UI mirrors the domain rules: names of
  inactive users are locked, and your own account cannot be deactivated or deleted.
- Light and dark themes follow the system until the user picks one; the choice is stored
  in `localStorage` and applied before the first paint by `public/color-scheme.js`. It is
  an external file because the production CSP allows no inline scripts.

Source layout of `apps/web/src`: `app/` (providers), `config/` (theme, query client),
`routes/` (route table and guards), `layouts/`, `pages/` (one per route), `features/`
(forms, tables and dialogs grouped by domain), `api/` (typed client and query hooks)
and `shared/` (cross-cutting UI and validation).

The API client is typed from `packages/contracts/openapi.json`: `openapi-typescript`
generates the types on install, `openapi-fetch` makes the calls. Server field errors from
problem details are shown on the matching form fields.

Decisions: [client state without a global store](docs/adr/0001-client-state-without-a-global-store.md),
[typed API client from the OpenAPI contract](docs/adr/0002-typed-api-client-from-the-openapi-contract.md).

## API

Base path `/api/v1`. Errors follow RFC 9457 (`application/problem+json`). The OpenAPI
document is generated from the code into `packages/contracts/openapi.json`; CI fails
when it is out of date. Every operation lists the error statuses it can return with the
problem details schema, and validation errors add a per-field `errors` array.

| Method | Path                | Auth   | Purpose                                       |
| ------ | ------------------- | ------ | --------------------------------------------- |
| POST   | `/auth/signup`      | public | Register and open a session                   |
| POST   | `/sessions`         | public | Sign in (create a session)                    |
| GET    | `/sessions/current` | yes    | Current user and session                      |
| DELETE | `/sessions/current` | yes    | Sign out                                      |
| DELETE | `/sessions/:id`     | yes    | Terminate a session                           |
| GET    | `/users`            | yes    | List users, `page` and `pageSize` (default 6) |
| GET    | `/users/:id`        | yes    | Get a user                                    |
| POST   | `/users`            | yes    | Create a user with an initial password        |
| PATCH  | `/users/:id`        | yes    | Update email, names or status                 |
| DELETE | `/users/:id`        | yes    | Delete a user and their sessions              |

Health probes: `/health/live` and `/health/ready` (checks the database).

### Sessions

Sign-in and sign-up return the session `id` and set a cookie in the same response. The
cookie holds a random 256-bit token (HttpOnly, SameSite=Strict, Secure behind HTTPS)
that resolves to exactly that session, and the browser sends it on every request; the
database stores only its SHA-256 hash. The `id` itself is not a credential, so a
script on the page can never read or leak what authenticates the user. Sessions expire
after 30 minutes of inactivity and 24 hours in total, and end at once on log out,
termination or deactivation. Every signed-in user is treated as an administrator, as
the challenge defines. Details and trade-offs: [ADR 3](docs/adr/0003-opaque-sessions-in-an-httponly-cookie.md).

### Domain rules

- `createdAt` is immutable; `updatedAt` changes on every update, including sign-in.
- First and last name cannot change while a user is inactive, also when the same
  request reactivates the user.
- Inactive users cannot create sessions; deactivating a user ends all their sessions.
- Users cannot deactivate or delete their own account.

These rules are enforced by conditional `UPDATE` statements, so concurrent requests
cannot bypass them: [ADR 5](docs/adr/0005-domain-rules-as-atomic-conditional-updates.md).

### Data model

```mermaid
erDiagram
  users ||--o{ sessions : has
  users {
    uuid id PK
    varchar email UK
    text password_hash
    varchar first_name
    varchar last_name
    enum status "ACTIVE or INACTIVE"
    int logins_counter
    timestamptz created_at
    timestamptz updated_at
  }
  sessions {
    uuid id PK
    uuid user_id FK
    char token_hash UK "SHA-256 of the cookie token"
    timestamptz created_at
    timestamptz last_seen_at
    timestamptz expires_at
    timestamptz terminated_at "null while open"
  }
```

Ids are UUIDv7, so they sort by creation time. Deleting a user deletes their sessions.

## Assumptions

The challenge leaves these points open; this is how the solution reads them.

- Users sign up and sign in with an email and a password. The challenge's user model
  has neither, but a session needs a credential; the email is unique.
- Every signed-in user is an administrator. There are no roles.
- An administrator sets the initial password when creating a user. There is no email
  verification, invitation or password reset.
- "Remove a user" is a hard delete; the user's sessions go with it.
- The logins counter counts successful sign-ins, and sign-up counts as the first one.
- Session timeouts (30 minutes idle, 24 hours absolute) are our choice; the challenge
  sets none. All three values are environment variables.
- The session id from the response identifies the session, and the cookie set by the
  same response carries its secret token (see [Sessions](#sessions)).
- Until the user picks a theme, the app follows the system light or dark setting.

## Quality gates

Git hooks run only the fast checks; everything slow belongs to CI:

| When       | Command                           | Checks                                 |
| ---------- | --------------------------------- | -------------------------------------- |
| commit     | lint-staged, `pnpm verify:commit` | format and secrets in staged files     |
| commit-msg | commitlint                        | Conventional Commits                   |
| push       | `pnpm verify:push`                | types, lint, unit and component tests  |
| CI         | per-job `pnpm check:*` / `test:*` | all of the above plus the checks below |

CI also runs unused code, architecture, OpenAPI drift, `pnpm audit`, secrets in the
whole history, Trivy (dependencies and images), Hadolint, actionlint, integration and
e2e tests, and CodeQL. `pnpm verify` runs all of it locally except CodeQL.

Lint fails on any use of a deprecated API and on parent-relative imports. Code
outside the current folder is imported through the package alias: `@/` for `src`
and `@tests/` for `tests`, or the package root in e2e. Imports within one folder
stay `./`, so a module can be moved without touching its internals. The Nest CLI
rewrites the aliases in the built output.

| Layer         | Scope                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Unit          | services, guards, policies, error mapping (coverage threshold 85%; controllers, repositories and DTOs are left to integration) |
| Component     | web pages and dialogs with MSW-mocked API (coverage threshold 70%)                                                             |
| Integration   | every endpoint against PostgreSQL in Testcontainers, including races                                                           |
| E2E           | every challenge scenario in Playwright against the production compose stack                                                    |
| Accessibility | axe-core WCAG 2.2 AA on every page and dialog in both themes, keyboard-only sign-in, dialog focus handling, 375px layout       |

Source folders contain no tests. Each app keeps them in `tests/`, mirroring `src`:
`apps/api/tests/{unit,integration}` with factories and helpers, and
`apps/web/tests/{unit,component}` with MSW support; the browser suite lives in
`tests/e2e/` at the root. Tests import sources through the `@/` alias, and production
builds exclude them.

### Accepted security risks

Entries in `.trivyignore` expire, after which the scan fails again and the risk is re-assessed.

| ID              | Expires    | Reason                                                                                                                                                                                                                              |
| --------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CVE-2026-38754  | 2027-02-01 | BusyBox shell DoS in the nginx-unprivileged base image. The fix is not in the Alpine 3.24 repository the image is built on, and BusyBox is needed by the nginx entrypoint. The container runs no shell on untrusted input.          |
| CVE-2026-124747 | 2027-02-01 | BusyBox wget heap overflow on FTP resume, in both images (Alpine 3.24 and 3.25). The fixed BusyBox is not yet in either stable Alpine repository. BusyBox wget runs only in the HEALTHCHECK, over HTTP to loopback; no FTP is used. |

Transitive `effect` is pinned to a patched 3.x release through `overrides` in
`pnpm-workspace.yaml` (GHSA-7589-6fvf-x4pw, pulled in by the Prisma CLI).

## Architecture decisions

| ADR                                                              | Decision                                                   |
| ---------------------------------------------------------------- | ---------------------------------------------------------- |
| [1](docs/adr/0001-client-state-without-a-global-store.md)        | Server state in TanStack Query, page in the URL, no Redux  |
| [2](docs/adr/0002-typed-api-client-from-the-openapi-contract.md) | Web client typed from the generated OpenAPI document       |
| [3](docs/adr/0003-opaque-sessions-in-an-httponly-cookie.md)      | Opaque server-side sessions in an HttpOnly cookie, not JWT |
| [4](docs/adr/0004-express-as-the-http-adapter.md)                | Express adapter for NestJS, not Fastify                    |
| [5](docs/adr/0005-domain-rules-as-atomic-conditional-updates.md) | Domain rules as conditional `UPDATE`s under row locks      |
| [6](docs/adr/0006-toolchain-and-versions.md)                     | Node.js 26, TypeScript 6, Vitest everywhere, oxlint        |

Deployment on AWS: [docs/deployment-aws.md](docs/deployment-aws.md).

## Known limitations and future improvements

- Authorization has one level: any signed-in user can manage everyone. Roles (admin,
  operator, read-only) and an audit log of admin actions are the next step for a real
  back office.
- Sign-up is public because the challenge asks for it, and every account is an admin.
  In production sign-up would be closed behind a flag or replaced by invitations, with
  the first admin created by a seed.
- The `migrate` image is built from the `build` stage, so it carries dev dependencies and
  sources: `tsx` runs the TypeScript seed. It is a one-shot job with no ports that exits
  before the API starts. A production pipeline would compile the seed or drop it and
  ship migrations with production dependencies only.
- No self-service account flows: email verification, invitations, password reset and
  a forced password change after an admin sets one.
- Rate limits are kept in memory per API instance. With more than one instance they
  need a shared store such as Redis.
- Expired and terminated sessions stay in the table. A scheduled cleanup with a
  retention period is needed before real traffic.
- The users list pages with `OFFSET`. That is fine for thousands of rows; for much
  larger tables keyset pagination on the existing `(created_at, id)` index would keep
  deep pages fast.
- Non-browser clients would need a bearer variant of the session token. The guard is
  the only place to add it.
- The web app ships as one bundle above Vite's 500 kB warning. Route-level code
  splitting would cut the first load.
- Observability is structured logs with request ids and health probes. Metrics and
  traces (OpenTelemetry) are not wired yet.
- TypeScript 7 waits until the Nest CLI and `openapi-typescript` support its compiler
  ([ADR 6](docs/adr/0006-toolchain-and-versions.md)).
