---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0092-semantic-type-scale-and-shared-eyebrow.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fe8e0fa65ab3a662f88c1869e50e9bfa9ab093ae6e068829cbedaaf51e0110cb
---

# Frontend ADR-0092: Semantic type scale and shared eyebrow

## Context

The console needed a block-title tier, retired 10px labels for 11px, and shares one eyebrow treatment. The old h1=40px/h3=14px values are historical, not current.

## Decision

Keep the semantic title tier, 11px minimum labels and shared mono lowercase eyebrow in Tailwind.

## Consequences

Typography changes preserve hierarchy and cross-surface consistency; historical numbers are not current tokens.

See [archived source comments](archive/source-comments/0092-semantic-type-scale-and-shared-eyebrow.md).
