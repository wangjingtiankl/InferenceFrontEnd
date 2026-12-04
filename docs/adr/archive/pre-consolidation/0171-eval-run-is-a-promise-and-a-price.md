---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0171-eval-run-is-a-promise-and-a-price.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fbb516522957b59f5b143cc1b63310debe3fff6976328bc52546e759a157e504
---

# Frontend ADR-0171: Eval run is a promise and a price

## Context

EvalRun combines the refined scorer union with required nullable summary fields.

## Decision

Expose no machine facts and keep chargedCny as the single fee slot, null until money is actually charged.

## Consequences

Queued and running evaluations cannot appear charged, and tenant types cannot expose the execution machine.

See [archived source comments](archive/source-comments/0171-eval-run-is-a-promise-and-a-price.md).
