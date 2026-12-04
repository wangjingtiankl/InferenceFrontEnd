---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0338-billing-usage-aggregates-expose-settled-money-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5ae41e9aee09a0bc99d71cf9da1acdad01845b9b6629f3319f91c2864dc658c1
---

# Frontend ADR-0338: Billing usage aggregates expose settled money only

## Context

The storage usage response contains operational metadata, but the customer billing face must not expose retired machine quantity.

## Decision

Present the settled CNY charge as the monetary usage value and avoid adding a separate currency label to the already formatted amount.

## Consequences

Machine capability information stays off the tenant billing surface while operational metadata remains available in the raw payload viewer.

See [archived source comments](archive/source-comments/0338-billing-usage-aggregates-expose-settled-money-only.md).
