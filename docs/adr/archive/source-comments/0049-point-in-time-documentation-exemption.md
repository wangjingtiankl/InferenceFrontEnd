---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0049-point-in-time-documentation-exemption.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 650ade1800a15554d80b5d755e732b6438029b04b10887a5a24003506c553696
---

# Frontend ADR-0049: Point-in-time documentation exemption

## Context

A status-marked record describes its original tree, not current code.

## Decision

Exempt point-in-time records from current-body rewrite/strike enforcement instead of forcing a false current stamp.

## Consequences

Historical records stay tied to their original tree; ordinary docs retain current-truth requirements.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-docs.mjs:238`, `scripts/check-docs.mjs:239`, `scripts/check-docs.mjs:240`, `scripts/check-docs.mjs:241`

```text
// A point-in-time record describes the tree it was written against, not HEAD:
// telling it to "re-verify and bump the stamp" asks for a stamp that would be
// a lie (the record would then claim to describe the current code). Same
// exemption the strike ban already gives `status:` files.
```
