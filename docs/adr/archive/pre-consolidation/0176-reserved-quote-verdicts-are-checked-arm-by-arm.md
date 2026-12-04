---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0176-reserved-quote-verdicts-are-checked-arm-by-arm.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 35526d20f2577dbaf98c513040b7bebace233da276e11ce8c9b77ac0864941a8
---

# Frontend ADR-0176: Reserved quote verdicts are checked arm by arm

## Context

The reserved quote schema is a four-way union over verdict and token/speech arm.

## Decision

Split the union on sellable before comparing key sets so arm-specific fields are actually checked.

## Consequences

Whole-union checks cannot silently validate only the common sellable key.

See [archived source comments](archive/source-comments/0176-reserved-quote-verdicts-are-checked-arm-by-arm.md).
