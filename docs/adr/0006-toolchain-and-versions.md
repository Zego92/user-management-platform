# 6. Toolchain and versions

Status: accepted

## Context

The challenge sets minimums: Node.js 22+, TypeScript 5+, React 18+, Playwright 1.50+.
The repository is a pnpm workspace with an API, a web app, an end-to-end test package
and a shared contracts package. Each tool below replaces a more common default, so the
reasons are recorded here.

## Decision

| Area                                  | Choice                                                | Instead of                    |
| ------------------------------------- | ----------------------------------------------------- | ----------------------------- |
| Runtime                               | Node.js 26 (`.nvmrc`, Docker images)                  | Node.js 22 or 24              |
| Language                              | TypeScript 6 in every package                         | TypeScript 7                  |
| API framework                         | NestJS 12                                             | NestJS 11                     |
| Data access                           | Prisma 7 with the `pg` driver adapter                 | Prisma query engine binary    |
| Unit, integration and component tests | Vitest in both apps                                   | Jest for the API              |
| Linting                               | oxlint with type-aware rules                          | ESLint with typescript-eslint |
| Packages                              | pnpm 12 workspaces, install scripts denied by default | npm or yarn                   |

Node.js 26 is the current LTS line, so the images get security fixes for the longest
time.

TypeScript 7 is the native compiler and has no JavaScript compiler API yet. The Nest CLI
build and `openapi-typescript` both call that API, so the repository stays on
TypeScript 6 and Dependabot holds back the major until both support it.

Prisma 7 runs queries through `@prisma/adapter-pg`, so the images ship no native query
engine. One Vitest setup serves unit tests, integration tests with Testcontainers and
React component tests; Jest would need its own TypeScript and ESM configuration for the
API. oxlint runs the type-aware rules we use (floating promises, deprecated APIs,
parent-relative imports) much faster than ESLint, which keeps the pre-commit hook short.

## Consequences

- One test runner, one assertion API and one coverage tool across the repository.
- `@prisma/adapter-pg` 7.10 mishandles `timestamptz` when the session time zone is not
  UTC ([prisma/orm#26786](https://github.com/prisma/orm/issues/26786)). Reads replace the
  offset with `+00:00` instead of converting, and writes send the time without an
  offset, so PostgreSQL reads it in the session zone. The two errors cancel out in a
  Prisma round trip and show only against `now()` or raw SQL. Every connection
  therefore sets `TimeZone=UTC` (`createPgAdapter`), and an integration test runs
  against a database set to `Europe/Berlin`. The option is a startup parameter, so a
  PgBouncer in transaction mode would drop it; the workaround goes once the upstream
  fix ships.
- Upgrades come from Dependabot: minor and patch updates grouped weekly, majors one by
  one, Vitest and its plugins together. Every update has to pass the full CI.
- oxlint has fewer plugins than ESLint. A rule it lacks would need ESLint next to it for
  that rule only.
- Moving to TypeScript 7 is a version bump once the Nest CLI and `openapi-typescript`
  support it; the web app could switch earlier, but one compiler version keeps editor
  and CI behaviour the same everywhere.

## Alternatives considered

- Node.js 22, the challenge minimum: works, but leaves the shortest support window.
- Jest for the API and Vitest for the web app: two configurations and two mocking APIs
  for the same team.
- ESLint with typescript-eslint: the widest rule set, at several times the run time.
