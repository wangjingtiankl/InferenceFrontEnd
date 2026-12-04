---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0203-reserved-refusal-codes-have-distinct-remedies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b90cbdcb92a02957fc6218cbbc6285cb66d0fa9c9b08e5464822283d1c1d0c09
---

# Frontend ADR-0203: Reserved refusal codes have distinct remedies

## Context

Reserved refusal vocabulary, legacy capacity-marker handling, and tier availability comments.

## Decision

Distinguish over-limit, no-measurement, no-capacity, and cold-start-over-budget; read the legacy capacity marker only under over_limit; never advise shrinking a valid declaration for capacity refusals; and treat unavailable as a platform decision rather than a warm-up state.

## Consequences

The panel gives each refusal the correct remedy and does not turn sold-out capacity or an exceeded cold-start budget into misleading sizing advice.

See [archived source comments](archive/source-comments/0203-reserved-refusal-codes-have-distinct-remedies.md).
