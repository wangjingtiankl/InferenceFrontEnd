---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0539-reserved-renewal-uses-expectedreserveduntil-as-cas-and-idempotency-base.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4ae99808ed48144afcb30a613328e3baf8588a59734fade19d755c76360af11e
---

# Frontend ADR-0539: Reserved renewal uses expectedReservedUntil as CAS and idempotency base

## Context

Renewal must quote original prices and extend exactly once.

## Decision

Price table comes from bought quote; unknown is 404 and non-reserved 409. expectedReservedUntil is CAS/idempotency key; stale is 409 before debit. Strict debit precedes window move, so refusal leaves current window.

## Consequences

Retries/concurrency cannot double-charge or double-extend and preview equals debit.

See [archived source comments](archive/source-comments/0539-reserved-renewal-uses-expectedreserveduntil-as-cas-and-idempotency-base.md).
