---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0343-balance-cache-and-no-row-wire-state-have-one-owner.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ef9c61f5bd451768a24e7e4534fca8143bb78135b2a5e5a9af87145b3f22c17e
---

# Frontend ADR-0343: Balance cache and no-row wire state have one owner

## Context

GET /balances converges in the contracts resource, and a successful no-row response is an object containing balance null plus grantCents, not a 404. The page URL org parameter belongs to OrgRouteGate.

## Decision

Share the contracts balance key across consumers, gate row-dependent reads on the row itself, and clear only the topup parameter while preserving org and other query state.

## Consequences

No-row answers do not trigger undefined-id ledger requests, cache ownership stays singular, and top-up cleanup cannot break routing.

See [archived source comments](archive/source-comments/0343-balance-cache-and-no-row-wire-state-have-one-owner.md).
