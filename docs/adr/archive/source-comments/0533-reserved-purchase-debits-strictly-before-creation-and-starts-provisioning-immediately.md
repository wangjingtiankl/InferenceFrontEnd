---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0533-reserved-purchase-debits-strictly-before-creation-and-starts-provisioning-immediately.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1d527ea141cabaf8161cf0f941be80dc57fd82ff094df2d7ba1ac489a11bf626
---

# Frontend ADR-0533: Reserved purchase debits strictly before creation and starts provisioning immediately

## Context

Purchase atomically consumes a quoted arrangement.

## Decision

Project gate applies; price comes only from quote. Name check, strict debit, create occur in order, so refusal leaves no row/handle/ledger. Client never renames arrangement. Payment starts provisioning in purchase. Machine facts stay internal; declared promise freezes and replay ledger marks handle spent.

## Consequences

No free/half-created purchase, one UI request, tenant sees only promise.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/reserved.ts:228`, `mock/handlers/registry/reserved.ts:235`, `mock/handlers/registry/reserved.ts:240`, `mock/handlers/registry/reserved.ts:241`, `mock/handlers/registry/reserved.ts:242`, `mock/handlers/registry/reserved.ts:243`, `mock/handlers/registry/reserved.ts:252`, `mock/handlers/registry/reserved.ts:253`, `mock/handlers/registry/reserved.ts:257`, `mock/handlers/registry/reserved.ts:258`, `mock/handlers/registry/reserved.ts:259`, `mock/handlers/registry/reserved.ts:261`, `mock/handlers/registry/reserved.ts:262`, `mock/handlers/registry/reserved.ts:274`, `mock/handlers/registry/reserved.ts:284`

```text
// gh #199 — optional client-project attribution (404 foreign / 409 archived).
// The price comes from the QUOTE, never from the client: preview ≡ bill.
// STRICT DEBIT FIRST: the wallet pays the tier price before the row
// lands (the backend's order — name check -> debit -> create, one
// transaction). A refusal leaves NO deployment row, NO spent handle and
// NO ledger row: the endpoint is not free.
// The arrangement comes from the quote — the client never names the
// model, the version or the numbers again.
// 付款即启动: the purchase STARTS the endpoint. The row never sits in
// `creating` waiting for a client PATCH {action:'start'} — the
// backend brings it up inside the purchase.
// The mock's own fulfillment evidence for the solved arrangement. It
// is never published: the tenant sees the promise, not the machine.
// ADR-0052 (#47) — the promise the row was sold for, frozen.
// The handle is spent by this purchase — the replay ledger.
```
