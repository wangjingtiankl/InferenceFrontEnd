---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0501-training-estimation-uses-a-bounded-mock-machine-heuristic-behind-a-price-only-wire.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5a39a575defa80e216cd66f9f097a5623562b3418cf3bbc5cc9f191ba0d3ce04
---

# Frontend ADR-0501: Training estimation uses a bounded mock machine heuristic behind a price-only wire

## Context

Production chooses the machine; the mock only needs a plausible price.

## Decision

The mock picks the smallest catalog card fitting the base, with QLoRA as 4-bit, but publishes no card facts.

## Consequences

Mock estimates work without becoming an authoritative sizing engine.

See [archived source comments](archive/source-comments/0501-training-estimation-uses-a-bounded-mock-machine-heuristic-behind-a-price-only-wire.md).
