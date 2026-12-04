---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0081-closed-loop-reduced-motion-terminal-frame.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bc3146d6ac3ab7d5c1a0851d0e1175f012e12480cfe4191254db5b2824d9e04a
---

# Frontend ADR-0081: Closed-loop reduced-motion terminal frame

## Context

The engine draws a static final frame under reduced motion while CSS owns one looping gate.

## Decision

Let the script render the terminal frame and disable the remaining CSS loop.

## Consequences

The static scene stays complete without a spinning gate; engine and CSS behavior must be checked together.

See [archived source comments](archive/source-comments/0081-closed-loop-reduced-motion-terminal-frame.md).
