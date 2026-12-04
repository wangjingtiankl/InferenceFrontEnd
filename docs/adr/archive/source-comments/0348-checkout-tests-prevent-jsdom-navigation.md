---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0348-checkout-tests-prevent-jsdom-navigation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2c432bb4081d520f9c8b90b31a5ba3c322a597901f20bb25eb7e1e6039be4d50
---

# Frontend ADR-0348: Checkout tests prevent jsdom navigation

## Context

A successful checkout mutation navigates the jsdom window, which would prevent the suite from observing the requested checkout.

## Decision

Fail the checkout stub deliberately while asserting the request it received.

## Consequences

The test remains focused on amount and checkout intent rather than browser redirect behavior.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useWallet.test.tsx:118`, `src/pages/billing/useWallet.test.tsx:119`, `src/pages/billing/useWallet.test.tsx:120`

```text
// The checkout stub FAILS on purpose: a resolving checkout would make the
// mutation navigate the jsdom window, and this suite wants to observe what
// the click requests, not where a redirect would land.
```
