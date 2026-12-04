---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0514-training-machine-selection-is-an-internal-mock-approximation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 936e318161ca5f998a041e3c2cf08eab52206a7d7ab4bb96d2c4543ff9df3b82
---

# Frontend ADR-0514: Training machine selection is an internal mock approximation

## Context

The mock needs plausible metering hardware; production planning is authoritative.

## Decision

Base footprint picks class and fewest-card count. Mock uses 2 bytes/param for bf16 LoRA or 0.5 for QLoRA plus 8 GB activation, and never publishes it.

## Consequences

Metering is deterministic without a tenant sizing contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/training.ts:84`, `mock/handlers/mlops/training.ts:97`, `mock/handlers/mlops/training.ts:98`

```text
/**
 * The machine the platform would pick: the base's own footprint decides the
 * card class, the fewest-card rule decides the count. The mock's arithmetic is
 * its own simplification (the platform's plan is authoritative) — what matters
 * here is that the CONSOLE never sees the answer.
 */
// bf16 base = 2 bytes/param (lora), 4-bit base = 0.5 (qlora) + an 8 GB
// activation allowance — the same shape the platform's model uses.
```
