# 3. Opaque sessions in an HttpOnly cookie

Status: accepted

## Context

The challenge asks for a Session domain (id, user id, creation and termination time),
endpoints to create and terminate sessions, and a browser client that treats the id
from the sign-in or sign-up response as the session identifier for every later request.
Sessions must be revocable at once: on log out, on termination and when an admin
deactivates a user.

The client is a single browser app served from the same origin as the API.

## Decision

Server-side sessions with an opaque token, checked by a custom NestJS `SessionGuard`.

| Concern     | Choice                                                                   |
| ----------- | ------------------------------------------------------------------------ |
| Token       | 32 random bytes (`crypto.randomBytes`), base64url                        |
| Storage     | `sessions` table keeps only the SHA-256 hash of the token                |
| Transport   | `Set-Cookie` on sign-in and sign-up: HttpOnly, SameSite=Strict, Path=/   |
| Cookie name | `__Host-sid` behind HTTPS (`COOKIE_SECURE=true`), `sid` on plain HTTP    |
| Lifetime    | 30 minutes idle, 24 hours absolute, configurable through the environment |
| Renewal     | `last_seen_at` is written only when older than 5 minutes                 |
| CSRF        | SameSite=Strict plus an Origin check on every state-changing request     |
| Brute force | sign-in and sign-up limited to 10 requests per minute per client         |
| Passwords   | Argon2id                                                                 |
| Revocation  | log out, `DELETE /sessions/:id` and deactivation set `terminated_at`     |

The response body carries the session `id`, its `createdAt` and `expiresAt`, and the
user. The `id` is the public identifier of the session: it is what
`DELETE /sessions/:id` and the database refer to. The credential the browser presents
on every request is the token in the cookie set by that same response, and it resolves
to exactly that session. So every request after sign-in is bound to the returned session
id, as the challenge requires, while the secret itself never reaches JavaScript.

## Consequences

- An XSS bug cannot read or exfiltrate the credential. A token returned in JSON and
  kept in `localStorage` or memory could be.
- Revocation is immediate and needs no deny list: the guard rejects a session as soon as
  `terminated_at` is set or a timeout passes.
- A database leak does not expose usable tokens, only their hashes.
- Every authenticated request reads one session row (by a unique index). Renewal writes
  at most once per 5 minutes per session, not on every request. The renewing `UPDATE`
  repeats the validity checks in its `WHERE`, so a session ended by a concurrent sign-out
  or deactivation is refused instead of extended. It also matches only a `last_seen_at`
  older than the renewal threshold, so parallel requests renew once and the timestamp
  never moves back; a request that loses that race re-reads the session and proceeds
  if it is still valid.
- The client cannot send the session id by hand to a different origin. Non-browser
  clients (scripts, mobile apps) would need a bearer variant of the same token; the
  guard is the single place to add it.
- Reading the challenge literally, the client would send the response id itself on each
  request. We chose not to make the public id a credential. The trade-off is noted in
  the README.

## Alternatives considered

- Bearer token in the response body, sent in `Authorization`: closest to the literal
  wording, but the token has to live in JavaScript-readable storage, and the client
  needs its own logic to restore the session after a reload.
- JWT: stateless checks, but revocation needs a deny list or very short lifetimes plus
  refresh tokens. That is more moving parts than a session table, which the challenge
  requires anyway.
- Passport.js: adds strategies and serialization for a single cookie check that fits in
  one guard.
- A managed identity provider such as Amazon Cognito: worth it for SSO, MFA, federation
  or many services. For one back office it moves the core of the exercise out of the
  codebase. With several services, a gateway can keep these sessions at the edge and mint
  short-lived internal JWTs for downstream calls.
