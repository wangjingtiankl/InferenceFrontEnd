---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0468-audit-ledger-pagination-row-families-and-identifiers.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0452a59c77eddc231711c17214b2645adb4bc8385329e11ae7765cb4d82cadaa
---

# Frontend ADR-0468: Audit ledger pagination row families and identifiers

## Context

Audit reads mix framework events with mutation-audit rows and use keyset pagination.

## Decision

The total includes the cursor condition and is meaningful on the first page. ULID-shaped ids sort with createdAt. Mutation rows derive action, resource type/id, and request bookkeeping consistently; rejected pre-session calls use anonymous. Timestamps are compared as instants, not strings.

## Consequences

Keyset walks remain stable and audit rows retain the backend shape. The test prose mentions +08:00 while its fixture uses +00:00; the instant-comparison rule is still valid.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-audit.test.ts:1`, `mock/contract-audit.test.ts:2`, `mock/contract-audit.test.ts:3`, `mock/contract-audit.test.ts:4`, `mock/contract-audit.test.ts:5`, `mock/contract-audit.test.ts:159`, `mock/contract-audit.test.ts:160`, `mock/contract-audit.test.ts:161`

```text
// Audit contract test — the mock's GET /audit/entries must answer like the
// mounted SaasKit module (@saaskit/module-audit 2.2.0): the same envelope, the
// same filters (the 'family.*' prefix form), the same keyset cursor, and the
// same `total` semantics — the count INCLUDES the cursor condition, so it
// shrinks page by page and is only meaningful on the first page.
// The same instant written with a +08:00 offset. A lexicographic compare
// would read '2026-10-01T08:00:00+08:00' as LATER than any 'Z' instant
// and drop rows the backend keeps.
```

### `mock/rows.ts:547`, `mock/rows.ts:548`, `mock/rows.ts:549`, `mock/rows.ts:550`, `mock/rows.ts:551`

```text
// audit_entries mirror — the framework's audit ledger, the wire shape
// GET /audit/entries serves. `id` is a ULID (the keyset cursor AND the sort
// key — newer rows sort higher); `actorId` is 'anonymous' for pre-session
// rows; `details` is the free-form jsonb payload (the mutation-audit rows
// carry {path, params, status, ms, traceId, requestId}).
```

### `mock/seed/audit.ts:4`, `mock/seed/audit.ts:5`, `mock/seed/audit.ts:6`, `mock/seed/audit.ts:7`, `mock/seed/audit.ts:8`, `mock/seed/audit.ts:9`, `mock/seed/audit.ts:10`, `mock/seed/audit.ts:11`, `mock/seed/audit.ts:12`, `mock/seed/audit.ts:14`, `mock/seed/audit.ts:15`, `mock/seed/audit.ts:16`, `mock/seed/audit.ts:21`, `mock/seed/audit.ts:33`, `mock/seed/audit.ts:147`, `mock/seed/audit.ts:148`

```text
// The ledger mixes TWO row families, exactly like the real one:
//  · framework events (org.created / member.added / member.roleChanged /
//    subscription.updated) — the module's own event handlers, whose details
//    carry the event's own payload;
//  · mutation rows — one per mutating request. Their action is
//    "<METHOD> <route>" ('POST /deployments'), the resourceType is the route's
//    FIRST segment ('deployments'), the resourceId is the LAST *Id route param
//    (null when the route has none), and the details are the request's own
//    bookkeeping: {path, params, status, ms, traceId, requestId}.
// The id is a ULID (Crockford base32) because the ledger SORTS by id and the
// keyset cursor IS the id — so the id has to order with createdAt, the way a
// real ULID does.
/** Fixed-width base32 — a ULID is 10 timestamp chars + 16 random chars. The
 *  alphabet is in ASCII order, so string order matches numeric order. */
/** ULID-shaped id derived from the row's timestamp — time-ordered, sortable. */
// A rejected call: the request carried the org but no session, so the row
// lands with actorId 'anonymous' and the 401 it got.
```
