---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0095-referral-attribution-and-deposit-gated-binding.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9fe63dcefb18d21280eb9b168e1aac2d5487e3662aee478aedea946599fab25c
---

# Frontend ADR-0095: Referral attribution and deposit-gated binding

## Context

Acquisition replaced the retired unconditional launch grant with marketing attribution and an org-scoped referral bind.

## Decision

Keep attribution inputs narrow and privacy-preserving; let the backend own reward settlement and binding idempotency. Treat storage and the browser latch as best-effort, and render definitive referral answers as calm state rather than errors.

## Consequences

No signup credit is invented client-side, malformed or free-form tracking input is discarded, unavailable storage cannot block a valid bind, and repeat calls cannot create repeat rewards.

See [archived source comments](archive/source-comments/0095-referral-attribution-and-deposit-gated-binding.md).
