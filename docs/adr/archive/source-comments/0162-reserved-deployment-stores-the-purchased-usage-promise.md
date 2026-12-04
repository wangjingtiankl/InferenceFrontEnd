---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0162-reserved-deployment-stores-the-purchased-usage-promise.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7d7923e042cf999dd68c7859fd48760e84c4b917e4c859436102fa3005d9af84
---

# Frontend ADR-0162: Reserved deployment stores the purchased usage promise

## Context

ReservedSpec in src/types/api.ts freezes the buyer declaration and platform-priced values.

## Decision

Represent token and speech arms by field presence, with no explicit kind flag and no context axis for speech.

## Consequences

The row and quote use the same arm discrimination and cannot invent a speech context requirement.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:77`, `src/types/api.ts:78`, `src/types/api.ts:80`, `src/types/api.ts:81`, `src/types/api.ts:82`, `src/types/api.ts:83`

```text
// The promised usage a reserved endpoint was bought for (ADR-0052 / #47).
// The buyer declared it; the platform priced it; the row froze it.
// TWO ARMS (ADR-0084): a token endpoint freezes (speed, context,
// concurrency); a speech endpoint freezes (RTF, concurrency) — no context
// axis exists on that arm. Field presence is the discriminant, exactly as on
// the quote wire.
```
