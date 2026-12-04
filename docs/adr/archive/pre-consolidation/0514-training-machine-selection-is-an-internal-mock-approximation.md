---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0514-training-machine-selection-is-an-internal-mock-approximation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 41e9da8fcd27dcb1f61b70ec9dc8b1f34bb714426c3ee27a2c3be4aa204336ec
---

# Frontend ADR-0514: Training machine selection is an internal mock approximation

## Context

The mock needs plausible metering hardware; production planning is authoritative.

## Decision

Base footprint picks class and fewest-card count. Mock uses 2 bytes/param for bf16 LoRA or 0.5 for QLoRA plus 8 GB activation, and never publishes it.

## Consequences

Metering is deterministic without a tenant sizing contract.

See [archived source comments](archive/source-comments/0514-training-machine-selection-is-an-internal-mock-approximation.md).
