---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0048-working-tree-documentation-verification.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8c3e55968db17f05c3ff88edc89e8fdb6e1ac1c61a198357dd7cef684a9ff8a9
---

# Frontend ADR-0048: Working-tree documentation verification

## Context

An uncommitted body edit has no commit parent yet.

## Decision

Require its verified-against stamp to name current HEAD.

## Consequences

Substantive local doc edits need a refreshed stamp or the working tree is unverified.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-docs.mjs:221`, `scripts/check-docs.mjs:222`

```text
// The same rule for an edit still in the working tree: its stamp must name
// HEAD, the tree it was written against.
```
