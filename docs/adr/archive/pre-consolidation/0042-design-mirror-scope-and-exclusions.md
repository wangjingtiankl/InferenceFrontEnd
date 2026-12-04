---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0042-design-mirror-scope-and-exclusions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fa3befa1fdcb23c019f919a96b49e0b62f1d84cb1eb411a9035d9ec0a2f8329f
---

# Frontend ADR-0042: Design mirror scope and exclusions

## Context

DESIGN.md is a curated mirror and some Tailwind scales do not map one-to-one to CSS variables.

## Decision

Check only documented colors and four named radii; omit aliases, motion/private tokens, typography and spacing.

## Consequences

New mirrored entries expand the contract; checking non-mirrored scales would create false failures.

See [archived source comments](archive/source-comments/0042-design-mirror-scope-and-exclusions.md).
