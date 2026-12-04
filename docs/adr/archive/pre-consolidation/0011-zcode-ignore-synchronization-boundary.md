---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0011-zcode-ignore-synchronization-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5d02928f4f829283b09668f7bd8540eb4bf3c4ee728e869cf0b8b720edc4736c
---

# Frontend ADR-0011: ZCode ignore synchronization boundary

## Context

ZCode rewrites its managed exclusion region, but custom exclusions must survive sync and restoration.

## Decision

Treat the region above the marker as synchronized and keep custom rules only below the custom-rules marker.

## Consequences

Custom rules placed in the managed region can be lost; marker removal must preserve the boundary.

See [archived source comments](archive/source-comments/0011-zcode-ignore-synchronization-boundary.md).
