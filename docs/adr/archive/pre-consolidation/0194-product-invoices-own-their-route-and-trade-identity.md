---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0194-product-invoices-own-their-route-and-trade-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5dda5a2844c9ab4a831d8a63c98977013d6cd49154770758f71c3ba6bf267437
---

# Frontend ADR-0194: Product invoices own their route and trade identity

## Context

The invoice resource distinguishes product invoice requests from framework provider invoices.

## Decision

Use the product route with query org scoping, submit the outTradeNo trade path, preserve XOR trade identifiers, keep amount and invoice number null until back-office issuance, and retain documented error semantics.

## Consequences

Invoice requests cannot collide with framework provider-invoice URLs or invent issued invoice facts.

See [archived source comments](archive/source-comments/0194-product-invoices-own-their-route-and-trade-identity.md).
