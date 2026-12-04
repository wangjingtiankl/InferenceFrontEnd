---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0463-training-dataset-deep-links-only-move-the-form-forward.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 785526dcdd35281c1935dcd0754aa0a84361202df33e432f48d33e0f7552cf12
---

# Frontend ADR-0463: Training dataset deep links only move the form forward

## Context

useJobForm synchronizes an externally supplied dataset step into the wizard.

## Decision

Apply dataset deep links as forward-only transitions so stale navigation cannot erase a later valid selection.

## Consequences

Linked training flows can resume without resetting subsequent form state.

See [archived source comments](archive/source-comments/0463-training-dataset-deep-links-only-move-the-form-forward.md).
