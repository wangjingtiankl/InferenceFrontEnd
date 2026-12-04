---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0417-public-pricing-terms-cta-and-referral-behavior-remain-honest.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a1a54c7c2e59f5fc0909886017c76bdadf6cdbec7316b66fc2bcc955f515c63e
---

# Frontend ADR-0417: Public pricing terms, CTA, and referral behavior remain honest

## Context

pricing.tsx renders closing terms and conversion actions for pricing offers.

## Decision

Keep legal/usage terms next to the relevant offer, use the shared primary CTA, and avoid retriggering referral binding for signed-in users.

## Consequences

Conversion actions respect authentication state and acquisition attribution without overstating offer guarantees.

See [archived source comments](archive/source-comments/0417-public-pricing-terms-cta-and-referral-behavior-remain-honest.md).
