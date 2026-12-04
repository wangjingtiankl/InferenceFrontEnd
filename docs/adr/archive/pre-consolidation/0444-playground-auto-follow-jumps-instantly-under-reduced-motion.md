---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0444-playground-auto-follow-jumps-instantly-under-reduced-motion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b444ebb83e7926d138a45414f645a58ee780183c2c13909e88dd6296a046ea68
---

# Frontend ADR-0444: Playground auto-follow jumps instantly under reduced motion

## Context

useAutoFollow keeps streamed output pinned to the latest content.

## Decision

Use instant scrolling when reduced motion is requested; keep user-controlled interruption behavior otherwise.

## Consequences

Streaming remains accessible without animated scrolling or fighting reduced-motion preferences.

See [archived source comments](archive/source-comments/0444-playground-auto-follow-jumps-instantly-under-reduced-motion.md).
