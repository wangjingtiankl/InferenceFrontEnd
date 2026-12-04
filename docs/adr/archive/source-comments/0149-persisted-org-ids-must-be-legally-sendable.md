---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0149-persisted-org-ids-must-be-legally-sendable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 861cf66bd6f68b50d3643869aecc3b5f889515fdb62ea41cd1dc91e1ea6d5db4
---

# Frontend ADR-0149: Persisted org ids must be legally sendable

## Context

useOrg rehydration and its regression test.

## Decision

Accept only a UUID-shaped persisted activeOrgId and clear malformed legacy values before any org-scoped request; reset modules and dynamically import the store to test creation-time hydration.

## Consequences

An old org_acme-style id cannot produce a 400 before membership checks or be replayed into every request.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/stores/org.test.ts:1`, `src/stores/org.test.ts:2`, `src/stores/org.test.ts:8`, `src/stores/org.test.ts:32`, `src/stores/org.test.ts:33`

```text
// The active-org rehydration guard (src/stores/org.ts readStored): a persisted
// id the org-guard cannot answer for must not come back to life on reload.
/** `activeOrgId` is computed once, at store creation, so watching the guard run
 *  means a fresh import — resetModules + dynamic import is the only seam. */
// 'org_acme…' is the shape the mock seeded before org ids became uuid
// columns — exactly the value that would 400 on every org-scoped call.
```

### `src/stores/org.ts:18`

```text
/** Rehydrate the persisted active org — only if it can legally be sent.
 *
 * `orgId` is a uuid column and the org-guard mounted on every declared route
 * checks the shape BEFORE anything else (src/lib/org-id.ts), so a stale or
 * corrupted key is not "an org you cannot see" — it is a 400 on every
 * org-scoped call the console makes. Drop it here rather than let it ride,
 * and remove the key so it cannot come back on the next reload; `refresh()`
 * then repairs the value from the real `GET /orgs` list. */
```
