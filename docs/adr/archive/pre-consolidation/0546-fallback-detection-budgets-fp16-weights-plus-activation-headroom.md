---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0546-fallback-detection-budgets-fp16-weights-plus-activation-headroom.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 33f2ed5224d81a358bc935d71250cbd70aefdf281c537d6a1e41b87dd2c63445
---

# Frontend ADR-0546: Fallback detection budgets FP16 weights plus activation headroom

## Context

Uploaded versions without manifests need deterministic detection and VRAM facts for mock deployment planning.

## Decision

Use 2240 MiB per billion parameters for the fallback FP16-weight and activation budget; planFromDetection adds further planning headroom.

## Consequences

Mock planning remains deterministic and plausible without presenting the estimate as a backend measurement.

See [archived source comments](archive/source-comments/0546-fallback-detection-budgets-fp16-weights-plus-activation-headroom.md).
