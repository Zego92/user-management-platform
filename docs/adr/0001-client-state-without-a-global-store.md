# 1. Client state without a global store

Status: accepted

## Context

The web app needs state for the signed-in session, the users list, the current page,
the color theme and which dialog is open. A global store such as Redux or Zustand is
a common default in React projects.

## Decision

Each kind of state lives where it belongs:

| State                       | Owner                                                |
| --------------------------- | ---------------------------------------------------- |
| Server data: session, users | TanStack Query (cache, invalidation after mutations) |
| Current page                | URL query `?page=N`                                  |
| Color theme                 | MUI color scheme, persisted in `localStorage`        |
| UI state: open dialog, form | Component state, React Hook Form                     |

A 401 from any request clears the cached session in one place (the query client),
and route guards react to that.

## Consequences

- Server data has a single source of truth. A global store would hold a second copy
  that has to be kept in sync with the server by hand.
- The page survives reloads and can be shared as a link.
- No shared client-only state exists today. If it appears (for example user preferences
  used across unrelated screens), Zustand is the first candidate: small, no boilerplate,
  and it does not compete with TanStack Query for server data.

## Alternatives considered

- Redux Toolkit with RTK Query: covers both kinds of state, but adds slices and
  boilerplate for an app with two resources.
- Zustand for everything: would duplicate caching, deduplication and invalidation that
  TanStack Query already provides.
