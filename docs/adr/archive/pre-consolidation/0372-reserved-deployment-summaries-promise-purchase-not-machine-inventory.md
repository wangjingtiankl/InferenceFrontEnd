---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0372-reserved-deployment-summaries-promise-purchase-not-machine-inventory.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0b448ba0cfff10be59e42c090b64ecdc1f6e4a10de4c3a665158948b1fd29a85
---

# Frontend ADR-0372: Reserved deployment summaries promise purchase, not machine inventory

## Context

GlanceGrid displays a legacy-facing reserved deployment card alongside model and instance details.

## Decision

Describe reserved capacity through the purchase promise and hide machine-specific labels that the public contract does not expose.

## Consequences

The UI cannot leak or imply undisclosed GPU/card inventory while preserving the older customer-facing terminology.

See [archived source comments](archive/source-comments/0372-reserved-deployment-summaries-promise-purchase-not-machine-inventory.md).
