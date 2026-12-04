---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0334-purchased-window-inference-usage-has-no-per-unit-charge.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6e0aaf5fbb00b6ea39b96243c4fa5c4ecac980006a45e0a622b058143abbab92
---

# Frontend ADR-0334: Purchased-window inference usage has no per-unit charge

## Context

A null per-unit charge can mean the usage was covered by the purchased window rather than free or missing usage.

## Decision

Render null per-unit cost as covered by the purchased window.

## Consequences

Customers do not mistake prepaid coverage for a data error or a zero-priced unit.

See [archived source comments](archive/source-comments/0334-purchased-window-inference-usage-has-no-per-unit-charge.md).
