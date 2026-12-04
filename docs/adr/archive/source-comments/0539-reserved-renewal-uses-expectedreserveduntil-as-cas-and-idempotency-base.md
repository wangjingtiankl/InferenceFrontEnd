---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0539-reserved-renewal-uses-expectedreserveduntil-as-cas-and-idempotency-base.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b1c59d41ecd5537f0a9023fe0b0a20165d981481657538ed7c3d61c158bb1600
---

# Frontend ADR-0539: Reserved renewal uses expectedReservedUntil as CAS and idempotency base

## Context

Renewal must quote original prices and extend exactly once.

## Decision

Price table comes from bought quote; unknown is 404 and non-reserved 409. expectedReservedUntil is CAS/idempotency key; stale is 409 before debit. Strict debit precedes window move, so refusal leaves current window.

## Consequences

Retries/concurrency cannot double-charge or double-extend and preview equals debit.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reservedRenew.ts:1`, `mock/handlers/registry/reservedRenew.ts:2`, `mock/handlers/registry/reservedRenew.ts:4`, `mock/handlers/registry/reservedRenew.ts:5`, `mock/handlers/registry/reservedRenew.ts:6`, `mock/handlers/registry/reservedRenew.ts:15`, `mock/handlers/registry/reservedRenew.ts:16`, `mock/handlers/registry/reservedRenew.ts:17`, `mock/handlers/registry/reservedRenew.ts:18`, `mock/handlers/registry/reservedRenew.ts:39`, `mock/handlers/registry/reservedRenew.ts:40`, `mock/handlers/registry/reservedRenew.ts:41`, `mock/handlers/registry/reservedRenew.ts:42`, `mock/handlers/registry/reservedRenew.ts:67`, `mock/handlers/registry/reservedRenew.ts:68`, `mock/handlers/registry/reservedRenew.ts:69`, `mock/handlers/registry/reservedRenew.ts:70`

```text
// The RENEWAL surface of a bought reserved endpoint (ADR-0052 / #47) —
// extend the window, and read the tier table the extension would buy.
// The renewal CAS base IS the idempotency key: the request carries
// `expectedReservedUntil` and a stale base answers 409, so a replayed
// renewal refuses BEFORE its debit and the same order is never billed twice.
// GET /deployments/:deploymentId/reserved-price — the tier table of a BOUGHT
// endpoint, read from the quote the row was bought from: the same prices
// the quote showed, so preview ≡ bill holds inside the mock too. 404 when
// the deployment is unknown, 409 when it is not a prepaid reserved endpoint.
// POST /deployments/:deploymentId/renew — CAS on expectedReservedUntil;
// a stale base answers 409 (already-renewed / refetch), never double-extends.
// The CAS base IS the idempotency key (ADR-0052 #47) — there is no
// `idempotencyKey` field.
// STRICT DEBIT FIRST: the wallet pays before the window moves, so a
// refusal leaves the endpoint on its CURRENT window — no free
// extension. The CAS base is the idempotency key, so a replayed renewal
// refuses above, before its debit.
```
