# 5. Domain rules as atomic conditional updates

Status: accepted

## Context

Three rules depend on the current state of a user:

- inactive users cannot create sessions;
- first and last name cannot change while a user is inactive;
- deactivating a user ends all their sessions.

The natural first version reads the user, checks the status in code, then writes. Under
concurrency that is a check-then-act race: a sign-in can read `ACTIVE`, a deactivation
commits, and the sign-in still issues a session to an inactive user. The same gap lets
a rename slip in after a deactivation. Parallel sign-ins that read and write the
counter in code also lose increments.

## Decision

Put the condition into the write and let PostgreSQL row locks order the transactions.

| Operation    | Statement (simplified)                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Sign-in      | `UPDATE users SET logins_counter = logins_counter + 1 WHERE id = $1 AND status = 'ACTIVE'`, then insert the session, one transaction |
| Edit         | `UPDATE users SET ... WHERE id = $1 AND (status = 'ACTIVE' OR (first_name, last_name) = (sent names))` when names are sent           |
| Deactivation | `UPDATE users SET status = 'INACTIVE' ...`, then terminate all open sessions of the user, one transaction                            |

When a conditional update matches no row, the repository tells "not found" from
"inactive" with one extra lookup and returns the matching domain error.

## Consequences

- The default Read Committed isolation is enough. The `UPDATE` takes the row lock, so a
  concurrent sign-in and deactivation run one after the other. If the deactivation wins,
  the sign-in matches no active row and fails. If the sign-in wins, the deactivation
  waits, then terminates the session the sign-in just created.
- The counter is incremented by the database, so parallel sign-ins never lose a count.
- No `SELECT ... FOR UPDATE`, serializable retries or application locks.
- The rule lives in the repository query, not only in the service. Integration tests
  cover it against a real PostgreSQL in Testcontainers, including ten parallel sign-ins,
  a sign-in that waits on a deactivation and an edit that waits on a rename plus
  deactivation.
- Sending a name equal to the stored one is not a rename, so an inactive user can still
  be saved from a form that posts every field. The comparison happens in the same
  `WHERE`, against the row as it is after any concurrent write commits.

## Alternatives considered

- Read, check, write in a serializable transaction: correct, but every caller has to
  retry on serialization failures.
- `SELECT ... FOR UPDATE` before the check: correct, one more round trip, and easy to
  forget on a new code path.
- Optimistic locking with a version column: suits long edits in a UI, not these short
  server-side writes.
