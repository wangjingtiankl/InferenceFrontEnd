---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0470-operator-roster-and-non-operator-test-sessions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9c4f1bf7400656e83bf33c4e438cef2c51708d0db9ffbbac76fc36f3b752f274
---

# Frontend ADR-0470: Operator roster and non-operator test sessions

## Context

Operator-only routes need both a fail-closed roster and a way to test a signed-in non-operator.

## Decision

The demo user is the declared platform operator; other seeded users are tenants. Missing users and an empty roster deny access. Tests mint a non-operator session directly because demoCookie can never exercise the roster 403.

## Consequences

Operator checks fail closed and roster-denial paths remain testable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-deploy.test.ts:81`

```text
// ADR-0041: the metered creates (POST /deployments and the serverless one)
```

### `mock/operators.ts:1`, `mock/operators.ts:2`, `mock/operators.ts:3`, `mock/operators.ts:4`, `mock/operators.ts:6`, `mock/operators.ts:7`, `mock/operators.ts:14`

```text
// Platform operator roster — USER-level and platform-wide: the SAME roster the
// backend's admin-guard consults for /admin/* and for
// GET /deployments/metered-eligibility (operatorIds.has(user.id)). It fails
// closed: an empty roster denies everyone.
// The demo account is the declared operator; every other seeded user (Alice)
// is a plain tenant member — a signed-in non-operator, not an admin.
/** Is this session user a declared platform operator? An absent id — or an
 *  empty roster — denies everyone (the backend's fail-closed rule). */
```

### `mock/testkit.ts:143`

```text
/** Mint a session for any seeded user id and return the cookie — the harness
 *  for a NON-operator session (the demo account is a declared operator, so
 *  demoCookie() can never exercise the roster 403). */
```
