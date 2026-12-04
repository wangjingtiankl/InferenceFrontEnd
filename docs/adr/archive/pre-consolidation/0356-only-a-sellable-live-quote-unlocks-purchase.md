---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0356-only-a-sellable-live-quote-unlocks-purchase.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5a5180afe346e2b00b8ab9b2cef861b130c37a9a674a11bd212d9c25fa4c03fe
---

# Frontend ADR-0356: Only a sellable live quote unlocks purchase

## Context

Quotes re-solve as the declaration changes, and refusals carry alternatives rather than a purchasable offer.

## Decision

Treat continue as navigation only, open the purchase step only with a current sellable quote, and keep refusals on the declaration step.

## Consequences

The button never requests a price or bypasses quote validity, and buyers cannot purchase a refusal.

See [archived source comments](archive/source-comments/0356-only-a-sellable-live-quote-unlocks-purchase.md).
