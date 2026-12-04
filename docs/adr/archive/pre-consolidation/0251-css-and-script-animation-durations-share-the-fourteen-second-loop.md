---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0251-css-and-script-animation-durations-share-the-fourteen-second-loop.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 59602aba738d64a578d0f30aae304d101343aceac7a902198bfc87ebeda393db
---

# Frontend ADR-0251: CSS and script animation durations share the fourteen-second loop

## Context

Track glow and gate-ring CSS animations must remain phase-aligned with JavaScript.

## Decision

Set CSS animation duration to the same 14-second period as the loop.

## Consequences

Wraparound does not introduce a visible phase jump.

See [archived source comments](archive/source-comments/0251-css-and-script-animation-durations-share-the-fourteen-second-loop.md).
