---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0338-billing-usage-aggregates-expose-settled-money-only.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6306064e724989100e632b2d05f94ae4dd7a65715f9eb7c13ed74de9aff805e2
---

# Frontend ADR-0338: Billing usage aggregates expose settled money only

## Context

The storage usage response contains operational metadata, but the customer billing face must not expose retired machine quantity.

## Decision

Present the settled CNY charge as the monetary usage value and avoid adding a separate currency label to the already formatted amount.

## Consequences

Machine capability information stays off the tenant billing surface while operational metadata remains available in the raw payload viewer.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/UsageBlock.tsx:12`, `src/pages/billing/UsageBlock.tsx:13`, `src/pages/billing/UsageBlock.tsx:14`, `src/pages/billing/UsageBlock.tsx:15`

```text
// Usage aggregate block — GET /billing/storage/usage peels to {usage: MeteredUsage}
// ({value, periodStart, periodEnd, aggregation, source, rollupLag}). value is the
// settled CNY charge. The per-second card quantity is retired from the customer
// face (GLOSSARY 机器信息), so this block only ever carries money.
```
