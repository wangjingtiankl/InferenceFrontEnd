---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0261-closed-loop-geometry-is-pre-sampled-with-one-typed-array-assertion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f24a8283cd8f18caa852cef2fc0e5d4f145fff5931bf69c8c51ddc888a4e00be
---

# Frontend ADR-0261: Closed-loop geometry is pre-sampled with one typed-array assertion

## Context

Per-frame path queries are expensive, and noUncheckedIndexedAccess widens typed-array indexes.

## Decision

Measure hidden paths once, pre-sample the table, avoid runtime getPointAtLength, and centralize the safe index assertion in num().

## Consequences

Playback stays cheap and sampling code is not flooded with fallback operators.

See [archived source comments](archive/source-comments/0261-closed-loop-geometry-is-pre-sampled-with-one-typed-array-assertion.md).
