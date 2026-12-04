---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0047-commit-ancestry-rule-for-verification-stamps.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a0a8c3de48e8817091ebf40a72dd248539550c102c6a2d2d4a6b09dab4d87416
---

# Frontend ADR-0047: Commit ancestry rule for verification stamps

## Context

A body-changing commit must name the tree it verified, and a commit cannot name its own resulting SHA.

## Decision

Compare the body commit parent with verified-against; accept a later stamp containing the edit, but reject an older stamp with no later verification.

## Consequences

Amend-safe parent comparison and stamp-only follow-ups are valid; stale stamps correctly fail.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-docs.mjs:174`, `scripts/check-docs.mjs:175`, `scripts/check-docs.mjs:176`, `scripts/check-docs.mjs:177`, `scripts/check-docs.mjs:178`, `scripts/check-docs.mjs:180`, `scripts/check-docs.mjs:181`, `scripts/check-docs.mjs:182`, `scripts/check-docs.mjs:197`, `scripts/check-docs.mjs:198`, `scripts/check-docs.mjs:199`, `scripts/check-docs.mjs:200`, `scripts/check-docs.mjs:201`, `scripts/check-docs.mjs:202`, `scripts/check-docs.mjs:203`

```text
// A doc's body may only change in a commit that RE-VERIFIED it: the stamp in
// that commit must name the tree the edit was made against (its parent).
// This is the mechanical form of the repo's own rule ("bump both on
// substantive edits") — without it a doc can be rewritten and its stamp keeps
// pointing at a tree it no longer describes.
// The stamp can never be the commit that contains the body it verifies (the
// sha changes when you amend), so the comparison is against the PARENT —
// which is exactly "HEAD at edit time".
// The doc is honest if EITHER:
//   (a) the stamp names the tree the edit was made against (C's parent) —
//       the convention, "verified-against = HEAD at edit time"; or
//   (b) the stamp names a tree that INCLUDES the edit — the doc was
//       re-verified afterwards (a stamp-only commit).
// What it must NOT be: a tree older than the edit, with nobody looking
// at the doc since — that is the stamp lying.
```
