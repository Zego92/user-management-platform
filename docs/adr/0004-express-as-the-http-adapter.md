# 4. Express as the HTTP adapter

Status: accepted

## Context

NestJS runs on Express or Fastify. Fastify is often picked for raw throughput: it routes
and serializes faster, and benchmarks of trivial handlers show several times more
requests per second.

In this service the cost of a request is elsewhere. Sign-in and sign-up spend tens of
milliseconds in Argon2id on purpose. Every other endpoint makes one or two indexed
PostgreSQL queries. Framework overhead is a small share of either.

## Decision

Use the default Express adapter (`@nestjs/platform-express`).

## Consequences

- The security middleware we rely on is the reference implementation for Express:
  `helmet`, `cookie-parser`, `nestjs-pino` and the throttler guard work without adapters
  or plugin ports.
- `@nestjs/swagger`, Terminus and the test helpers (`supertest` against
  `app.getHttpServer()`) need no extra setup.
- Throughput per instance is lower than it could be. The service is stateless, so it
  scales out behind the load balancer instead.
- Moving to Fastify later touches only the bootstrap and the few places that use
  Express types (`Request`, `Response`, cookie handling). Controllers, services and
  repositories do not depend on the adapter.

## Alternatives considered

- Fastify: faster routing and JSON serialization, schema-based validation. Worth it for
  an API dominated by cheap requests at high volume. Here it would add
  `@fastify/cookie`, `@fastify/helmet` and adapter-specific code for a gain that the
  password hashing and database round trips hide.
