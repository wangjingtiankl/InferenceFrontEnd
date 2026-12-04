---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0024-resolve-remotion-composition-per-language.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f3a56e91a006bad801b50befe0485151e3657f7ff4ec18ee5d06d854dfe1ec91
---

# Frontend ADR-0024: Resolve Remotion composition per language

## Context

selectComposition bakes resolved props and renderMedia prefers them over separate input props.

## Decision

Call selectComposition separately for zh and en while sharing bundle and footage.

## Consequences

Reusing a zh-resolved composition makes English output byte-identical; per-language resolution is required.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/render.mjs:118`, `demo/scripts/render.mjs:119`, `demo/scripts/render.mjs:120`

```text
// selectComposition PER LANGUAGE: the returned composition bakes resolved
// props, and renderMedia prefers composition.props over its own inputProps —
// sharing one zh-resolved composition made the en render byte-identical.
```
