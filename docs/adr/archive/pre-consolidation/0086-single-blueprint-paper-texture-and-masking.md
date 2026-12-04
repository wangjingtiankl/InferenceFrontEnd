---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0086-single-blueprint-paper-texture-and-masking.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6881a6906573b18a160f491cebac96e3ac322e515f0ff3f3156aa8d35d85b699
---

# Frontend ADR-0086: Single blueprint paper texture and masking

## Context

Multiple textures read as unrelated surfaces and abrupt masks connect adjacent paper sections.

## Decision

Use one 44px indigo grid, symmetric entry/exit masks with hero bottom fade, and grain between navigation and content.

## Consequences

New transparent sections reuse the treatment; extra textures or z-order changes break continuity and legibility.

See [archived source comments](archive/source-comments/0086-single-blueprint-paper-texture-and-masking.md).
