---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0075-shared-reveal-and-ambient-timing.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9bbac07068f78d29ce2f92d3d35797e4671f2c05cd322509e5e5d7b23299b705
---

# Frontend ADR-0075: Shared reveal and ambient timing

## Context

Several effects should read as one coordinated motion.

## Decision

Reuse duration tokens, align reveal with badge sheen, shorten cell reveal to fit the stagger, and synchronize sheen/skeleton and ambient/scan cycles.

## Consequences

One token affects multiple surfaces; coordinated timing must be checked across landing and console effects.

See [archived source comments](archive/source-comments/0075-shared-reveal-and-ambient-timing.md).
