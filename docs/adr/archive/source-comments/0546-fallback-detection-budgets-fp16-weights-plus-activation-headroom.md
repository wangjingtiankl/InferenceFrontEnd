---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0546-fallback-detection-budgets-fp16-weights-plus-activation-headroom.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: dbd84da3cfeec85339ce82983d43ea39e3a8ea2e4ed0c12a7c47acbeb35ce1b6
---

# Frontend ADR-0546: Fallback detection budgets FP16 weights plus activation headroom

## Context

Uploaded versions without manifests need deterministic detection and VRAM facts for mock deployment planning.

## Decision

Use 2240 MiB per billion parameters for the fallback FP16-weight and activation budget; planFromDetection adds further planning headroom.

## Consequences

Mock planning remains deterministic and plausible without presenting the estimate as a backend measurement.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/util.ts:150`

```text
// FP16 weights + activations headroom
```
