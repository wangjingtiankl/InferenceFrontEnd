---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0181: Referral channel enum is pinned to the wire

## Context

The hand-kept channel union is checked against the generated wire enum.

## Decision

Keep the local list only as a typed mirror and fail compilation when the backend enum changes.

## Consequences

The console cannot silently accept a retired channel or omit a newly supported one.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/acquisition.ts:18`, `src/lib/resources/acquisition.ts:19`, `src/lib/resources/acquisition.ts:20`

```text
// The channel list is hand-kept in @/lib/acquisition (the generated contract is
// types-only), so pin it against the wire enum: tsc fails the moment the
// backend's enum moves and the two drift apart.
```
