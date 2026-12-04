---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0348-checkout-tests-prevent-jsdom-navigation.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b519ff6bb8b06ff24f639e17f123ca338a7db458c920da1cfec9a990c4af6ab3
---

# Frontend ADR-0348: Checkout tests prevent jsdom navigation

## Context

A successful checkout mutation navigates the jsdom window, which would prevent the suite from observing the requested checkout.

## Decision

Fail the checkout stub deliberately while asserting the request it received.

## Consequences

The test remains focused on amount and checkout intent rather than browser redirect behavior.

See [archived source comments](archive/source-comments/0348-checkout-tests-prevent-jsdom-navigation.md).
