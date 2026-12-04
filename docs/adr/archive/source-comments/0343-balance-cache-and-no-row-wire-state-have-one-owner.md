---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0343-balance-cache-and-no-row-wire-state-have-one-owner.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3ab90ec58ae9641d54e9d6b70dc4dba2bae6cbf85dfbf1f9981ff50b23cc1b05
---

# Frontend ADR-0343: Balance cache and no-row wire state have one owner

## Context

GET /balances converges in the contracts resource, and a successful no-row response is an object containing balance null plus grantCents, not a 404. The page URL org parameter belongs to OrgRouteGate.

## Decision

Share the contracts balance key across consumers, gate row-dependent reads on the row itself, and clear only the topup parameter while preserving org and other query state.

## Consequences

No-row answers do not trigger undefined-id ledger requests, cache ownership stays singular, and top-up cleanup cannot break routing.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useWallet.test.tsx:40`, `src/pages/billing/useWallet.test.tsx:41`, `src/pages/billing/useWallet.test.tsx:50`, `src/pages/billing/useWallet.test.tsx:51`, `src/pages/billing/useWallet.test.tsx:52`, `src/pages/billing/useWallet.test.tsx:53`, `src/pages/billing/useWallet.test.tsx:131`, `src/pages/billing/useWallet.test.tsx:132`, `src/pages/billing/useWallet.test.tsx:133`, `src/pages/billing/useWallet.test.tsx:134`, `src/pages/billing/useWallet.test.tsx:142`, `src/pages/billing/useWallet.test.tsx:143`

```text
// Only the checkout is stubbed — the balance read belongs to resources/
// contracts since the GET /balances convergence (one owner for the answer).
// contractsKeys must stay real — the hook builds its balance/entries query
// keys with them; only the network reads are stubbed. The balance stub is
// the NO-ROW answer on purpose: the wire's {balance:null, grantCents} state
// (a valid state, NOT a 404) is what the whole flow below runs against.
// The GET /balances convergence (one owner in resources/contracts): the
// wire's no-row answer is `{balance:null, grantCents}` — the ROW is null, the
// answer object is not. Every truthy gate reads the ROW, or a no-row answer
// would fire /balances/undefined/entries — tsc cannot catch that flip.
// The ledger query is gated on the row (`!!balance.data?.balance`) — it
// stays shut here, so the fetcher is never handed a nonexistent id.
```

### `src/pages/billing/useWallet.ts:111`, `src/pages/billing/useWallet.ts:112`, `src/pages/billing/useWallet.ts:118`

```text
// The shared balance cache domain — one owner (resources/contracts), one
// entry for the wallet, the Contracts page and the Dashboard glance alike.
/** Clear only `topup` — the rest of the query string (?orgId= for one) is
   *  OrgRouteGate's, not this page's. Stable identity: the effects below take
   *  it as a dependency, and a fresh function each render would re-run them. */
```
