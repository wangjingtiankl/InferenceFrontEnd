---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0249-closed-loop-scene-copy-is-injected-and-flow-light-period-is-path-derived.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 668b3697fc8662a925951eafecc606c8b91acd9afd914c556d5626cbee4d1ff1
---

# Frontend ADR-0249: Closed-loop scene copy is injected and flow-light period is path-derived

## Context

The SVG shares one scene across locales, and directional light must repeat evenly around the loop.

## Decision

Inject runtime copy through i18n and derive the flow-light dash period as one quarter of total arc length.

## Consequences

No Chinese copy is hard-coded, and light cadence remains consistent if geometry changes.

See [archived source comments](archive/source-comments/0249-closed-loop-scene-copy-is-injected-and-flow-light-period-is-path-derived.md).
