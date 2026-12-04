---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0247-status-charts-preserve-semantic-color-and-total-relative-lengths.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5d29a156d94f5a1a6e430ed005607f5d18594ec6055826822edbb55079a57fd8
---

# Frontend ADR-0247: Status charts preserve semantic color and total-relative lengths

## Context

Distribution bars represent parts of a known total and may receive unknown labels.

## Decision

Normalize bar lengths to the total rather than the largest value, and map unknown labels to indigo/info instead of muted gray.

## Consequences

A displayed percentage fills the same percentage of its track, and unknown states remain informational.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/charts/StatusDistributionChart.tsx:25`, `src/components/charts/StatusDistributionChart.tsx:97`

```text
// Unknown labels fallback to indigo (info) rather than muted gray, preserving prior semantics
/* 条长按总量占比归一 — 67% 即填 67% 轨道，不按最大值拉伸 */
```
