---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0247-status-charts-preserve-semantic-color-and-total-relative-lengths.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b1cd88e47cc66eea93c24f0f0f9de94ce0f2f95ce347e6f5682cc47b32f3c348
---

# Frontend ADR-0247: Status charts preserve semantic color and total-relative lengths

## Context

Distribution bars represent parts of a known total and may receive unknown labels.

## Decision

Normalize bar lengths to the total rather than the largest value, and map unknown labels to indigo/info instead of muted gray.

## Consequences

A displayed percentage fills the same percentage of its track, and unknown states remain informational.

See [archived source comments](archive/source-comments/0247-status-charts-preserve-semantic-color-and-total-relative-lengths.md).
