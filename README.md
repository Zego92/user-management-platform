# user-management-platform

Back-office user management system: NestJS API, React dashboard, PostgreSQL.

Work in progress: the API is complete, the dashboard is next.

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

| Layer       | Scope                                                                |
| ----------- | -------------------------------------------------------------------- |
| Unit        | services, guards, policies, error mapping (coverage threshold 85%)   |
| Integration | every endpoint against PostgreSQL in Testcontainers, including races |
| E2E         | Playwright against the production compose stack behind nginx         |

Unit and component tests sit next to the code they test (`*.spec.ts`, `*.spec.tsx`),
the NestJS and Vite convention. Tests that exercise a whole app live in `tests/`
folders: `apps/api/tests/` for integration tests with their factories and helpers,
`tests/e2e/` at the root for the browser suite. Production builds exclude both.

### Accepted security risks

Entries in `.trivyignore` expire, after which the scan fails again and the risk is re-assessed.

| ID              | Expires    | Reason                                                                                                                                                                                                                              |
| --------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CVE-2026-38754  | 2027-02-01 | BusyBox shell DoS in the nginx-unprivileged base image. The fix is not in the Alpine 3.24 repository the image is built on, and BusyBox is needed by the nginx entrypoint. The container runs no shell on untrusted input.          |
| CVE-2026-124747 | 2027-02-01 | BusyBox wget heap overflow on FTP resume, in both images (Alpine 3.24 and 3.25). The fixed BusyBox is not yet in either stable Alpine repository. BusyBox wget runs only in the HEALTHCHECK, over HTTP to loopback; no FTP is used. |

Transitive `effect` is pinned to a patched 3.x release through `overrides` in
`pnpm-workspace.yaml` (GHSA-7589-6fvf-x4pw, pulled in by the Prisma CLI).
