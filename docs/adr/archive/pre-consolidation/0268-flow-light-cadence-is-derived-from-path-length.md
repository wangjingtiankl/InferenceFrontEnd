---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0268-flow-light-cadence-is-derived-from-path-length.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a9ac096ce57a9075e0515b3822489148bc420f70749f64270eb29a776a60c4b
---

# Frontend ADR-0268: Flow-light cadence is derived from path length

## Context

Directional light grows from the package and repeats four times per loop.

## Decision

Offset the dash pattern by wrapped arc length and use one quarter of total length as its period.

## Consequences

Light stays attached to package motion and remains consistent after geometry changes.

See [archived source comments](archive/source-comments/0268-flow-light-cadence-is-derived-from-path-length.md).
