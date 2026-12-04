---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0067-paper-depth-comes-from-hairlines-before-shadow.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fca5148574f29acf94a4636f0075bde82a5201e23dda62acf192c5f820509a48
---

# Frontend ADR-0067: Paper depth comes from hairlines before shadow

## Context

The paper treatment depends on a fine border and small shadow rather than heavy drop shadow.

## Decision

Use a 1px translucent outline plus 2px micro-shadow, with the outline as the primary depth cue.

## Consequences

Theme changes must preserve the hairline hierarchy; removing the border weakens the paper effect.

See [archived source comments](archive/source-comments/0067-paper-depth-comes-from-hairlines-before-shadow.md).
