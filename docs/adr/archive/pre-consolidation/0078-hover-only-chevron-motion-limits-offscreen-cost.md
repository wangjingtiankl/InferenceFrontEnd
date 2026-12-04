---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0078-hover-only-chevron-motion-limits-offscreen-cost.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a9435df16549fa370e0f0487fd73b3a9a79757ea582df4130c77c32bbb8654f2
---

# Frontend ADR-0078: Hover-only chevron motion limits offscreen cost

## Context

A permanent 3px loop consumed compositor work offscreen and did not communicate meaningful continuous motion.

## Decision

Animate only on host hover, share the rule across group and direct triggers, and retain reduced-motion override.

## Consequences

Scroll-heavy pages avoid infinite offscreen animations; new call sites reuse one behavior.

See [archived source comments](archive/source-comments/0078-hover-only-chevron-motion-limits-offscreen-cost.md).
