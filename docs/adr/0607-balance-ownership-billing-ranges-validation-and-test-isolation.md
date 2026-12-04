---
status: accepted
date: 2026-12-04
consolidates:
  - "0343"
  - "0344"
  - "0345"
  - "0346"
  - "0347"
  - "0348"
---

# Frontend ADR-0607: Balance ownership, billing ranges, validation, and test isolation

## Context

This domain record consolidates ADR-0343 through ADR-0348. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0343 — Balance cache and no-row wire state have one owner.** Share the contracts balance key across consumers, gate row-dependent reads on the row itself, and clear only the topup parameter while preserving org and other query state.
- **ADR-0344 — Billing ranges commit explicitly and stay mount-stable.** Key queries from an explicitly committed range and capture the default window once at mount.
- **ADR-0345 — Invoice validation mirrors backend tax rules.** Mirror that requirement in client-side submit validation.
- **ADR-0346 — Tests isolate mounted hooks and asynchronous observers.** Unmount hooks before resetting shared org state and settle query observers with a macrotask before assertions.
- **ADR-0347 — Translation test doubles preserve resolved-key semantics.** Stub only the hook with readable resolved-key markers and preserve interpolation where assertions need the supplied figures.
- **ADR-0348 — Checkout tests prevent jsdom navigation.** Fail the checkout stub deliberately while asserting the request it received.

## Consequences

- **ADR-0343:** No-row answers do not trigger undefined-id ledger requests, cache ownership stays singular, and top-up cleanup cannot break routing. See [archived source comments](archive/source-comments/0343-balance-cache-and-no-row-wire-state-have-one-owner.md).
- **ADR-0344:** Draft edits remain local until fetch/preset, and query keys and default Date objects stay stable. See [archived source comments](archive/source-comments/0344-billing-ranges-commit-explicitly-and-stay-mount-stable.md).
- **ADR-0345:** The form rejects requests the backend would reject without redefining the wire rule locally. See [archived source comments](archive/source-comments/0345-invoice-validation-mirrors-backend-tax-rules.md).
- **ADR-0346:** Call counts, seeded org state and rendered query results cannot leak between tests or be asserted before observers settle. See [archived source comments](archive/source-comments/0346-tests-isolate-mounted-hooks-and-asynchronous-observers.md).
- **ADR-0347:** Tests can assert keys and parameters without changing locale-store initialization or accidentally exercising missing-key fallback. See [archived source comments](archive/source-comments/0347-translation-test-doubles-preserve-resolved-key-semantics.md).
- **ADR-0348:** The test remains focused on amount and checkout intent rather than browser redirect behavior. See [archived source comments](archive/source-comments/0348-checkout-tests-prevent-jsdom-navigation.md).

## Sources

- [ADR-0343 — Balance cache and no-row wire state have one owner](archive/pre-consolidation/0343-balance-cache-and-no-row-wire-state-have-one-owner.md)
- [ADR-0344 — Billing ranges commit explicitly and stay mount-stable](archive/pre-consolidation/0344-billing-ranges-commit-explicitly-and-stay-mount-stable.md)
- [ADR-0345 — Invoice validation mirrors backend tax rules](archive/pre-consolidation/0345-invoice-validation-mirrors-backend-tax-rules.md)
- [ADR-0346 — Tests isolate mounted hooks and asynchronous observers](archive/pre-consolidation/0346-tests-isolate-mounted-hooks-and-asynchronous-observers.md)
- [ADR-0347 — Translation test doubles preserve resolved-key semantics](archive/pre-consolidation/0347-translation-test-doubles-preserve-resolved-key-semantics.md)
- [ADR-0348 — Checkout tests prevent jsdom navigation](archive/pre-consolidation/0348-checkout-tests-prevent-jsdom-navigation.md)
