---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0256-removed-css-animations-are-tolerated-during-timeline-synchronization.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2b6a8ce657b688c6fe01334999af0da1cd259dca17abed81347af3d9f5000558
---

# Frontend ADR-0256: Removed CSS animations are tolerated during timeline synchronization

## Context

A CSS animation can be removed between enumeration and currentTime assignment.

## Decision

Catch the invalid-state case and continue synchronizing remaining animations.

## Consequences

A removed decorative animation cannot abort the main render loop.

See [archived source comments](archive/source-comments/0256-removed-css-animations-are-tolerated-during-timeline-synchronization.md).
