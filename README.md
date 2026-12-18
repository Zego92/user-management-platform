# user-management-platform

Back-office user management system: NestJS API, React dashboard, PostgreSQL.

Work in progress.

## Prerequisites

- Docker with Compose v2 (required for the stack, integration tests and security checks)
- Node.js 26 (`.nvmrc`) and pnpm 12 (`packageManager` in `package.json`), for local tooling

## Run the production-like stack

```bash
cp .env.example .env   # set POSTGRES_PASSWORD
docker compose up --build
```

Open http://localhost:8080. nginx serves the web app and proxies `/api` to the API;
the API and the database are not published to the host.

## Develop with hot reload

```bash
pnpm install
pnpm docker:dev
```

- Web (Vite HMR): http://localhost:5173, proxies `/api` to the API
- API (`nest --watch`): http://localhost:3000, liveness at `/health/live`
- PostgreSQL: `localhost:5432`

Source code is bind-mounted, so edits apply without restarting containers. Ports
come from `.env` (see `.env.example`) if the defaults are taken.

## Quality gates

Git hooks and CI run the same scripts:

| When       | Command              | Checks                                                                                                                     |
| ---------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| commit     | `pnpm verify:commit` | format (staged), types, lint, secrets (staged), unit tests                                                                 |
| push       | `pnpm verify:push`   | unused code, architecture, `pnpm audit`, secrets, Trivy (deps and images), Hadolint, actionlint, integration and e2e tests |
| commit-msg | commitlint           | Conventional Commits                                                                                                       |

`pnpm verify` runs everything CI runs. CodeQL runs in CI only.

### Accepted security risks

Entries in `.trivyignore` expire, after which the scan fails again and the risk is re-assessed.

| ID             | Expires    | Reason                                                                                                                                                                                                                     |
| -------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CVE-2026-38754 | 2027-02-01 | BusyBox shell DoS in the nginx-unprivileged base image. The fix is not in the Alpine 3.24 repository the image is built on, and BusyBox is needed by the nginx entrypoint. The container runs no shell on untrusted input. |
