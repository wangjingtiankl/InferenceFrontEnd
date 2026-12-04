---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0350-reserved-refusals-are-authoritative-actionable-bodies.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 802f3f9328ac9718c335d6ca0a7e2d6a568809b04245f0aa1d9ddc9bc8b7c391
---

# Frontend ADR-0350: Reserved refusals are authoritative actionable bodies

## Context

An unsellable quote or empty menu is a normal response body containing named reasons, platform detail and possible counterfactuals. Some historical capacity refusals share the over_limit code, and cold-start-budget refusals share the capacity axis but require a different remedy.

## Decision

Render the platform’s verdict and detail, distinguish capacity and cold-start-budget cases, offer no counterfactual where none can help, and make adoption replace the complete declaration and re-quote.

## Consequences

The buyer is not told to shrink a valid declaration, wait on a budget failure, or treat a refusal as a purchasable promise.

See [archived source comments](archive/source-comments/0350-reserved-refusals-are-authoritative-actionable-bodies.md).
