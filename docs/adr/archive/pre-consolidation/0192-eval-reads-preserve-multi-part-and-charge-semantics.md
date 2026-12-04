---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0192-eval-reads-preserve-multi-part-and-charge-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bc2e1492f25f58e650447508acd64aa6feeaf39a34616dde2183838eac613147
---

# Frontend ADR-0192: Eval reads preserve multi-part and charge semantics

## Context

The eval resource returns run detail whole and handles settled legs and exports.

## Decision

Keep run, report, and settledLegs together; interpret settledLegs null as run-level pricing and an empty array as no drawn leg; export raw text and surface conflict responses.

## Consequences

The detail page cannot lose report siblings or mistake no leg charges for missing run-level pricing.

See [archived source comments](archive/source-comments/0192-eval-reads-preserve-multi-part-and-charge-semantics.md).
