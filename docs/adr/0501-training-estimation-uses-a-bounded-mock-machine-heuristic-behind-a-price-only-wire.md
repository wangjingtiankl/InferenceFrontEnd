---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0501: Training estimation uses a bounded mock machine heuristic behind a price-only wire

## Context

Production chooses the machine; the mock only needs a plausible price.

## Decision

The mock picks the smallest catalog card fitting the base, with QLoRA as 4-bit, but publishes no card facts.

## Consequences

Mock estimates work without becoming an authoritative sizing engine.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/billing.ts:166`, `mock/handlers/mlops/billing.ts:167`

```text
// The platform picks the machine; the mock's own simplification is the
// smallest catalog card that fits the base (4-bit base for qlora).
```
