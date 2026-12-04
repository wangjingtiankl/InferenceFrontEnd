---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0080-use-case-rotation-timer-and-progress-line-stay-synchronized.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 98051b60076e5580834592d3ee4ef035edfd5b9e1b1eded15338e79a4a38ecf7
---

# Frontend ADR-0080: Use-case rotation timer and progress line stay synchronized

## Context

CSS progress and JS rotation must pause/restart together on hover, focus, offscreen and reduced motion.

## Decision

Keep the 9s literal synchronized with UC_ROTATE_MS, remount on item change, pause both together, and omit the line for reduced motion.

## Consequences

Rotation changes require CSS and component edits; treating it as a generic token would hide the cross-file contract.

See [archived source comments](archive/source-comments/0080-use-case-rotation-timer-and-progress-line-stay-synchronized.md).
