---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0186-audit-reads-preserve-filter-envelope-and-cursor-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: abccaf52073a9fa4a89844c4dcf290afed379574814d5f0d83f817d1e3a6f9f7
---

# Frontend ADR-0186: Audit reads preserve filter, envelope, and cursor semantics

## Context

The audit resource and tests cover the read-only org audit trail.

## Decision

Support exact or family-prefix actions and anonymous actors, accept bare or success-enveloped page objects, treat id as the keyset cursor, and expose total only for rows still satisfying that cursor.

## Consequences

The page cannot confuse offset pagination with keyset pagination or present a shrinking later-page total as the full org count.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/audit.test.ts:10`, `src/lib/resources/audit.test.ts:11`, `src/lib/resources/audit.test.ts:12`, `src/lib/resources/audit.test.ts:13`

```text
// The ENVELOPE rule itself (a bare body passes through, a {success,data}
// layer is consumed and the walk stops there) is owned by transport.ts and
// pinned in src/lib/transport.contract.test.ts — the resource never branches
// on the dialect, so it does not re-pin it here.
```

### `src/lib/resources/audit.ts:3`, `src/lib/resources/audit.ts:4`, `src/lib/resources/audit.ts:5`, `src/lib/resources/audit.ts:6`, `src/lib/resources/audit.ts:7`, `src/lib/resources/audit.ts:8`, `src/lib/resources/audit.ts:9`, `src/lib/resources/audit.ts:11`, `src/lib/resources/audit.ts:12`, `src/lib/resources/audit.ts:13`, `src/lib/resources/audit.ts:14`, `src/lib/resources/audit.ts:15`, `src/lib/resources/audit.ts:16`, `src/lib/resources/audit.ts:26`, `src/lib/resources/audit.ts:32`, `src/lib/resources/audit.ts:51`, `src/lib/resources/audit.ts:52`, `src/lib/resources/audit.ts:68`

```text
// The wire shape comes from the generated OpenAPI contract
// (components['schemas']['AuditEntry']): one row per mutating request plus the
// framework's own org/member/subscription events. The route is org-scoped
// (?orgId=) and member-visible; `?action=` takes an exact action
// ('POST /deployments') or the 'family.*' prefix form ('member.*' covers every
// member event). `?actorId=` also matches the literal 'anonymous' the backend
// writes for pre-session rows.
// ENVELOPE: the OpenAPI 200 body is the bare {entries,total,nextCursor}
// object, while the mounted SaasKit module answers `c.json(ok(result))` — i.e.
// {success:true,data:{…}}. peelEnvelope yields the SAME object from both (a
// {success,data} layer is consumed and the walk stops there; a bare object
// has no `data` key and is left alone), so the console declares the peeled
// shape once and never branches on the dialect.
/**
   * Matching rows under the current filters. The backend counts WITH the
   * cursor condition applied, so the number shrinks page by page — show it for
   * the FIRST page only (a walk's later pages are strictly smaller).
   */
/** Last entry id of the page — pass back as `cursor` for the next one; null on the last page. */
// The filter values ride the key as plain strings so two filter sets never
// share a cache entry.
/**
 * One page of the org's audit trail. `cursor` walks the keyset forward — the
 * backend's cursor is the last entry id of the previous page (stable, unlike
 * an offset).
 */
```
