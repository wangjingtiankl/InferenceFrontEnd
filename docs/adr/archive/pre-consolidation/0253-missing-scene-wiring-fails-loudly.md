---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0253-missing-scene-wiring-fails-loudly.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0180d35137741c9d8fb489b83df2ec2666034abaa7c7cfd65cc793a32e44eacf
---

# Frontend ADR-0253: Missing scene wiring fails loudly

## Context

The engine expects every animated element in the JSX scene.

## Decision

Throw when a required element is missing rather than silently drawing a partial figure.

## Consequences

Contract drift is visible immediately instead of producing a broken hero.

See [archived source comments](archive/source-comments/0253-missing-scene-wiring-fails-loudly.md).
