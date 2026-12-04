---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0046-body-only-normalized-freshness-comparison.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a44b3d58712a4f0e51e27357fcd6e6b2579e13074dce826489e114e3fb350c12
---

# Frontend ADR-0046: Body-only normalized freshness comparison

## Context

Freshness must distinguish body edits from stamp-only edits, and Git treats LF/CRLF as equivalent.

## Decision

Strip frontmatter and normalize line endings before comparing bodies.

## Consequences

Raw bytes would flag CRLF docs; including frontmatter would hide valid stamp-only verification.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-docs.mjs:134`

```text
/** A doc's body — frontmatter stripped, line endings normalized. The stamp
 *  lives in the frontmatter, so comparing BODIES is what separates "the doc was
 *  edited" from "the stamp was bumped". The normalization matters: git stores
 *  LF while a working tree can hold CRLF (core.autocrlf), and git calls those
 *  the same file — so a raw comparison would read every doc as edited. */
```
