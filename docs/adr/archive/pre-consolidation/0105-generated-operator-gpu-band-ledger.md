---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0105-generated-operator-gpu-band-ledger.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9a8d4f2325af33635f062de8a8908a7608d353bf322587532d5bf69c54fcbd93
---

# Frontend ADR-0105: Generated operator GPU band ledger

## Context

GPU capability bands are now an internal operator cost ledger rather than a tenant-facing pricing unit.

## Decision

Read rates and ordering only from the generated backend artifact, preserve stable tie ordering, and test structural invariants rather than duplicating prices.

## Consequences

There is one price-table owner, operator displays stay aligned with backend rates, and retired public band pricing cannot silently return.

See [archived source comments](archive/source-comments/0105-generated-operator-gpu-band-ledger.md).
