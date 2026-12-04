---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0372-reserved-deployment-summaries-promise-purchase-not-machine-inventory.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 486ef141bcb7d81ac92eccdf4891871c18b30aea3b1027bbd534d667768ed12c
---

# Frontend ADR-0372: Reserved deployment summaries promise purchase, not machine inventory

## Context

GlanceGrid displays a legacy-facing reserved deployment card alongside model and instance details.

## Decision

Describe reserved capacity through the purchase promise and hide machine-specific labels that the public contract does not expose.

## Consequences

The UI cannot leak or imply undisclosed GPU/card inventory while preserving the older customer-facing terminology.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/dashboard/GlanceGrid.tsx:76`, `src/pages/dashboard/GlanceGrid.tsx:77`, `src/pages/dashboard/GlanceGrid.tsx:78`

```text
// ADR-0052: the glance shows the PROMISE, never the machine. A
// package bought before the promise contract has none — it is
// labelled 历史包 instead of getting an invented promise.
```
