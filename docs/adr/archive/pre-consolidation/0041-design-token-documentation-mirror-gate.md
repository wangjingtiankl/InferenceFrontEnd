---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0041-design-token-documentation-mirror-gate.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 61ef31bed989c2bb3755ec14350812f5f2fc6bb7e8ba58fd6bbe8442d7c65d44
---

# Frontend ADR-0041: Design-token documentation mirror gate

## Context

The normal token guard scans only TS/TSX, so CSS and DESIGN.md previously drifted while verification stayed green.

## Decision

Require every mirrored DESIGN.md token to exist at the same value in src/index.css.

## Consequences

CSS token edits must update the mirror; the gate is intentionally one-way.

See [archived source comments](archive/source-comments/0041-design-token-documentation-mirror-gate.md).
