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
when it is out of date.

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

The session id from the sign-in or sign-up response identifies the session; the
browser presents it on every request through the `Set-Cookie` header of that same
response. The cookie holds a random 256-bit token (HttpOnly, SameSite=Strict, Secure
behind HTTPS); the database stores only its SHA-256 hash. Sessions expire after 30
minutes of inactivity and 24 hours in total. Every signed-in user is treated as an
administrator, as the challenge defines.

### Domain rules

- `createdAt` is immutable; `updatedAt` changes on every update, including sign-in.
- First and last name cannot change while a user is inactive, also when the same
  request reactivates the user.
- Inactive users cannot create sessions; deactivating a user ends all their sessions.
- Users cannot deactivate or delete their own account.

## Quality gates

Git hooks and CI run the same scripts:

| When       | Command              | Checks                                                                                                                              |
| ---------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| commit     | `pnpm verify:commit` | format (staged), types, lint, secrets (staged), unit tests                                                                          |
| push       | `pnpm verify:push`   | unused code, architecture, OpenAPI drift, `pnpm audit`, secrets, Trivy (deps and images), Hadolint, actionlint, integration and e2e |
| commit-msg | commitlint           | Conventional Commits                                                                                                                |

`pnpm verify` runs everything CI runs. CodeQL runs in CI only.

Lint fails on any use of a deprecated API and on parent-relative imports. Code
outside the current folder is imported through the package alias: `@/` for `src`
and `@tests/` for `tests`, or the package root in e2e. Imports within one folder
stay `./`, so a module can be moved without touching its internals. The Nest CLI
rewrites the aliases in the built output.

| Layer         | Scope                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Unit          | services, guards, policies, error mapping (coverage threshold 85%)                                                       |
| Component     | web pages and dialogs with MSW-mocked API (coverage threshold 70%)                                                       |
| Integration   | every endpoint against PostgreSQL in Testcontainers, including races                                                     |
| E2E           | every PDF scenario in Playwright against the production compose stack                                                    |
| Accessibility | axe-core WCAG 2.2 AA on every page and dialog in both themes, keyboard-only sign-in, dialog focus handling, 375px layout |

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
