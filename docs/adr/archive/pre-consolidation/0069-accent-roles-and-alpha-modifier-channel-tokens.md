---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0069-accent-roles-and-alpha-modifier-channel-tokens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f8ac89d98143c2225f4efaa5e68b3c593a1a02bddc897718fb3d03ea41afc0de
---

# Frontend ADR-0069: Accent roles and alpha-modifier channel tokens

## Context

Text, fills and rings have different contrast jobs, and Tailwind opacity modifiers do not work with plain var() colors.

## Decision

Store RGB channel triplets; map text to -ink, fills/borders to -solid, rings to base hue, and keep on-accent text AA-safe in both themes.

## Consequences

Modifiers work without losing theme remapping; hue/role changes must preserve contrast.

See [archived source comments](archive/source-comments/0069-accent-roles-and-alpha-modifier-channel-tokens.md).
