---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0342-checkout-navigation-accepts-only-safe-targets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cd536f2c02653bd9862a602df34acc44309bf23a00194024559c01c2ca951f0c
---

# Frontend ADR-0342: Checkout navigation accepts only safe targets

## Context

The top-up response controls full-page navigation in a money flow and therefore cannot be trusted as an arbitrary URL.

## Decision

Allow console-relative paths and absolute HTTPS URLs only; reject active schemes, protocol-relative targets, cleartext and malformed URLs, and surface an error instead of navigating.

## Consequences

A compromised or malformed checkout response cannot redirect the paying user to an unsafe destination.

See [archived source comments](archive/source-comments/0342-checkout-navigation-accepts-only-safe-targets.md).
