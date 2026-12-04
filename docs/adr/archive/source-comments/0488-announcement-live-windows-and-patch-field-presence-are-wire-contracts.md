---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0488-announcement-live-windows-and-patch-field-presence-are-wire-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e5fb395c8451f038bb6c3e708f1f8cfb70dd2073c7a119565615afac8321ef3f
---

# Frontend ADR-0488: Announcement live windows and PATCH field presence are wire contracts

## Context

Nullable bounds and partial updates cannot be inferred from truthiness.

## Decision

Live means startsAt null or <= now and endsAt null or > now. PATCH leaves absent fields untouched, clears explicit null, and rejects a present unparsable instant with 400.

## Consequences

Scheduling matches backend SQL and invalid values are not mistaken for absent fields.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/announcements.ts:34`, `mock/handlers/announcements.ts:109`, `mock/handlers/announcements.ts:110`, `mock/handlers/announcements.ts:164`, `mock/handlers/announcements.ts:165`, `mock/handlers/announcements.ts:166`

```text
/** Live-window predicate — mirrors the SQL in the backend service:
 *  startsAt NULL OR <= now AND endsAt NULL OR > now. */
// Optional fields: absent → null (live now / permanent); a present
// non-instant is a 400.
// Absent field untouched; explicit null clears; a present non-instant
// is a 400 (parseInstant returns undefined for both "absent" and
// "unparsable" — disambiguate on the field's own presence).
```
