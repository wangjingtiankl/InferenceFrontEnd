---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0255-deployment-relative-time-removes-the-loop-seam-as-a-special-case.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a80dca21c1d3a229bf505d572045e35fa8535a438f1a5597d9347f2b05b94ab8
---

# Frontend ADR-0255: Deployment-relative time removes the loop seam as a special case

## Context

The loop seam falls at the end of the deployment segment.

## Decision

Anchor narrative events to depT while continuing to use gn for geometry.

## Consequences

Deployment, gate, ticket, and landing events remain linear across wraparound.

See [archived source comments](archive/source-comments/0255-deployment-relative-time-removes-the-loop-seam-as-a-special-case.md).
