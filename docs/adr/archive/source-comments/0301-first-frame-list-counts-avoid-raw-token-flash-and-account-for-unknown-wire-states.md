---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0301-first-frame-list-counts-avoid-raw-token-flash-and-account-for-unknown-wire-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7f57d1e80faa7e60b70fe83ff486e9d9d54f147ed60f67d6296dbaf95d8ed7cc
---

# Frontend ADR-0301: First-frame list counts avoid raw-token flash and account for unknown wire states

## Context

The first list response may lack counts and can introduce backend values ahead of the frontend config.

## Decision

Return only known display-ready states on the first frame, put unfamiliar states in an unknown bucket, and keep that fallback undefined when no rows exist.

## Consequences

The UI never displays internal state tokens or invents a zero-state placeholder before polling supplies authoritative counts.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/useStateCountProbes.test.tsx:50`, `src/components/useStateCountProbes.test.tsx:51`

```text
// Idempotent: a test that unmounts an early mount itself (the remount suite
// does) must not have afterEach unmount the same root a second time.
```

### `src/components/useStateCountProbes.ts:88`, `src/components/useStateCountProbes.ts:89`, `src/components/useStateCountProbes.ts:90`, `src/components/useStateCountProbes.ts:91`, `src/components/useStateCountProbes.ts:92`

```text
// The probes haven't landed yet → fall back to the page's visible rows so
// the first frame doesn't flash a round of 0s. The wire state is read
// defensively: a row without a state lands in an 'unknown' bucket the
// state walk below never reads — it names what happened instead of
// silently swallowing the row into an empty key.
```
