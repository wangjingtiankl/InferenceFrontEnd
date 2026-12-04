---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0334-purchased-window-inference-usage-has-no-per-unit-charge.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6246e13bf3a38804c7935495f49ebb67e9b915cd18b71d90979f60fba705247e
---

# Frontend ADR-0334: Purchased-window inference usage has no per-unit charge

## Context

A null per-unit charge can mean the usage was covered by the purchased window rather than free or missing usage.

## Decision

Render null per-unit cost as covered by the purchased window.

## Consequences

Customers do not mistake prepaid coverage for a data error or a zero-priced unit.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/InferenceLinesCard.tsx:95`, `src/pages/billing/InferenceLinesCard.tsx:96`

```text
// No per-unit charge: the unit sits inside the purchased
// window (ADR-0060) — the platform never billed it.
```
