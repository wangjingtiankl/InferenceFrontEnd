---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0342-checkout-navigation-accepts-only-safe-targets.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cabc20d3ecf663968bf31f2af96001cef13a100021f8fddcbee6b2e9f226568d
---

# Frontend ADR-0342: Checkout navigation accepts only safe targets

## Context

The top-up response controls full-page navigation in a money flow and therefore cannot be trusted as an arbitrary URL.

## Decision

Allow console-relative paths and absolute HTTPS URLs only; reject active schemes, protocol-relative targets, cleartext and malformed URLs, and surface an error instead of navigating.

## Consequences

A compromised or malformed checkout response cannot redirect the paying user to an unsafe destination.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/billing/useWallet.ts:56`, `src/pages/billing/useWallet.ts:160`, `src/pages/billing/useWallet.ts:161`, `src/pages/billing/useWallet.ts:162`

```text
/**
 * REACT-REDIRECT-001 (security spec): `checkout.url` (POST /billing/topup →
 * {checkout:{url}}) drives a full-page navigation in a money flow, so it is
 * the one response field held to a target allowlist before it may navigate.
 * Accepted: a console-relative path (same-origin by construction — what the
 * mock and in-page returns look like) or an absolute https: URL (the
 * production Alipay cashier). Everything else — javascript:/data:, cross-origin
 * cleartext, junk — is refused; the caller surfaces the top-up error instead
 * of navigating.
 */
// Target allowlist before navigate — see safeCheckoutTarget
// (REACT-REDIRECT-001): a wire value that fails it surfaces as the
// flow's error toast instead of moving the paying user.
```
