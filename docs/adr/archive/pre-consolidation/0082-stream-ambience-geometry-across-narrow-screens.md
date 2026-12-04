---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0082-stream-ambience-geometry-across-narrow-screens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c105b536c589c8380fbcccc5c43d7d391978389a042cecca4d2c9a9008a1cf50
---

# Frontend ADR-0082: Stream ambience geometry across narrow screens

## Context

A fixed comet becomes a solid bar on mobile, and short travel makes it appear/disappear mid-screen.

## Decision

Scale width with viewport, reserve travel for the full comet/head, and use measured vertical bands per breakpoint.

## Consequences

Width, breakpoint and travel changes require rechecking entry/exit continuity.

See [archived source comments](archive/source-comments/0082-stream-ambience-geometry-across-narrow-screens.md).
