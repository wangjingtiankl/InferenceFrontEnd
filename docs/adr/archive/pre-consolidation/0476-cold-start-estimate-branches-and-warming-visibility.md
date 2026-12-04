---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0476-cold-start-estimate-branches-and-warming-visibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6f309f22719a7acb42a6f71b735613f37929c5e6bb288ff8bd23de86373bf20
---

# Frontend ADR-0476: Cold-start estimate branches and warming visibility

## Context

Cold-start reads expose wait estimates rather than machine configuration and have distinct measured and derived branches.

## Decision

At or above 20 samples, publish a derived P90 and point ETA; below the floor, publish only sample count and observed min/max. Estimates are recomputed at read time, appear only in warming states, and disappear on ready or scaled-to-zero rows until a wake begins.

## Consequences

The console can render honest measured or sparse estimates without showing a card or a stale seeded ETA.

See [archived source comments](archive/source-comments/0476-cold-start-estimate-branches-and-warming-visibility.md).
