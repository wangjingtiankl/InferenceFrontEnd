---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0313-evaluation-exposes-one-charged-fee-and-qualified-paired-results.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c62ca55631f92873fcb9bacbdfb443c00bdedf0e716d0e44f9255dfb3f16cdd8
---

# Frontend ADR-0313: Evaluation exposes one charged fee and qualified paired results

## Context

Evaluation list and detail surfaces report customer-facing scores, charged amounts, settled legs, and exports. Single and paired runs have different payload and billing shapes, and failed runs may already have incurred leg charges.

## Decision

chargedCny is the one fee slot; measured cost, rates, cards, and card-seconds are not tenant claims. Partial failure remains visible when money left the wallet, settled-leg breakdowns appear only where the billing model supports them, and an empty settled list on failure is meaningful. Single runs omit base-dependent columns and winners, paired winners use wire averages and paired-test qualification, interval bounds fail safely, and markdown export uses the backend attachment.

## Consequences

The UI must not infer a price before settlement, hide charges after failure, fabricate a second leg, or turn platform measurement records into tenant-facing machine facts. Comparisons and exports must use identical verdict phrasing and the same wire statistics.

See [archived source comments](archive/source-comments/0313-evaluation-exposes-one-charged-fee-and-qualified-paired-results.md).
