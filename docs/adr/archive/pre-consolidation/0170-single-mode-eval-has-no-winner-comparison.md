---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0170-single-mode-eval-has-no-winner-comparison.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e7eccc4fe5c8f2e3027e805916671476eb2f8ed4a28d64ded4fc0932fc7bff48
---

# Frontend ADR-0170: Single-mode eval has no winner comparison

## Context

Single-mode EvalRun and report fields encode the backend equivalence.

## Decision

Omit base and comparison for single mode and render pass-rate spread instead of a winner; keep the backend-enforced nullability.

## Consequences

The UI cannot imply a comparison that the run never performed.

See [archived source comments](archive/source-comments/0170-single-mode-eval-has-no-winner-comparison.md).
