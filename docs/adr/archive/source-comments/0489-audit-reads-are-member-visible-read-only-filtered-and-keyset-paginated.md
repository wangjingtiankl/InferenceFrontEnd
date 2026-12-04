---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0489-audit-reads-are-member-visible-read-only-filtered-and-keyset-paginated.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3995d8d07dd61c9cf711d02d30e69ae393ef2466a631a974c573d2de13ce1600
---

# Frontend ADR-0489: Audit reads are member-visible, read-only, filtered, and keyset-paginated

## Context

The console consumes a seeded org ledger; production writes through mutation-audit middleware.

## Decision

Action is exact or family.* prefix; actor/resource fields are exact; after/before are inclusive instants; ULID id is the keyset cursor. total includes the cursor and shrinks after page one, nextCursor is the last id, and only org members read their ledger.

## Consequences

The UI must not treat later-page totals as global, foreign orgs fail closed, and no audit-write route exists.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/core/audit.ts:1`, `mock/handlers/core/audit.ts:2`, `mock/handlers/core/audit.ts:4`, `mock/handlers/core/audit.ts:5`, `mock/handlers/core/audit.ts:6`, `mock/handlers/core/audit.ts:7`, `mock/handlers/core/audit.ts:8`, `mock/handlers/core/audit.ts:9`, `mock/handlers/core/audit.ts:10`, `mock/handlers/core/audit.ts:12`, `mock/handlers/core/audit.ts:13`, `mock/handlers/core/audit.ts:15`, `mock/handlers/core/audit.ts:16`, `mock/handlers/core/audit.ts:17`, `mock/handlers/core/audit.ts:18`, `mock/handlers/core/audit.ts:19`, `mock/handlers/core/audit.ts:20`, `mock/handlers/core/audit.ts:21`

```text
// The org's audit trail (GET /audit/entries) — the framework's ledger over
// audit_entries. The semantics mirror the mounted module's service exactly:
//  · `action` is an exact match, or the 'family.*' prefix form → LIKE '<prefix>%';
//  · `actorId` / `resourceType` / `resourceId` are exact matches;
//  · `after` / `before` are instants (createdAt >= / <=);
//  · the cursor is a keyset on the ULID id (desc: id < cursor, asc: id > cursor);
//  · `total` counts WITH the cursor condition applied — it shrinks page by
//    page, so the console shows it for the first page only;
//  · `nextCursor` is the last row of the page, or null on the last page.
// The ledger is READ-ONLY here: the real backend writes a row per mutating
// request through its mutation-audit middleware; the mock's rows are seeded.
// The route is MEMBER-VISIBLE: the backend mounts it behind the org-guard
// membership gate — its own spec says so ("Member-visible (the org-guard
// membership gate)"). A session claiming an org it does not belong to — or an
// unknown orgId — is `403 org.NOT_A_MEMBER` (the shared resolveOrg answers it,
// fail-closed like the backend's guard). Inside an org you DO belong to, the
// ledger is that org's own rows: never another org's, never empty for a
// visible org.
```
