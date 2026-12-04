---
status: accepted
date: 2026-12-04
consolidates:
  - "0337"
  - "0338"
  - "0339"
  - "0340"
  - "0341"
  - "0342"
---

# Frontend ADR-0606: Referral rewards, usage aggregates, wallet, and safe checkout

## Context

This domain record consolidates ADR-0337 through ADR-0342. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0337 — Referral rewards follow deposit-gated grant rules.** Keep the reward amount in programme copy, bind the invitee at signup, describe grant credit as non-cash and lapsing, use the org id as the invite code, and report clipboard success only from the actual copy result including fallback.
- **ADR-0338 — Billing usage aggregates expose settled money only.** Present the settled CNY charge as the monetary usage value and avoid adding a separate currency label to the already formatted amount.
- **ADR-0339 — Prepaid wallet balance is a hard cap with separate expiring grants.** Treat paid balance as the spending cap with no overdraft, show grant credit separately, include both ledgers in the low-balance total, and mention expiry without inventing an arrival date.
- **ADR-0340 — Wallet runway uses pooled trailing-day debit burn.** Calculate hours remaining from this balance ledger’s trailing-24-hour debits across inference, training, storage and eval; return no runway claim when burn is zero.
- **ADR-0341 — Top-up deep links prefill only and disclose clamping.** Accept only positive plain decimal amounts as prefills, preserve sentinel and manual-form behavior, clamp to the same ¥10–¥50,000 server window, disclose adjustment, and never auto-pay from a link.
- **ADR-0342 — Checkout navigation accepts only safe targets.** Allow console-relative paths and absolute HTTPS URLs only; reject active schemes, protocol-relative targets, cleartext and malformed URLs, and surface an error instead of navigating.

## Consequences

- **ADR-0337:** The offer cannot imply cash or refundability, and clipboard feedback remains truthful in non-secure contexts. See [archived source comments](archive/source-comments/0337-referral-rewards-follow-deposit-gated-grant-rules.md).
- **ADR-0338:** Machine capability information stays off the tenant billing surface while operational metadata remains available in the raw payload viewer. See [archived source comments](archive/source-comments/0338-billing-usage-aggregates-expose-settled-money-only.md).
- **ADR-0339:** A blended figure cannot hide grant expiry, and users with grant credit are not incorrectly urged to top up. See [archived source comments](archive/source-comments/0339-prepaid-wallet-balance-is-a-hard-cap-with-separate-expiring-grants.md).
- **ADR-0340:** Runway reflects pooled spend and never turns zero observed burn into a misleading infinite number. See [archived source comments](archive/source-comments/0340-wallet-runway-uses-pooled-trailing-day-debit-burn.md).
- **ADR-0341:** Deep links remain actionable without confusing return-flow sentinels or charging without customer intent. See [archived source comments](archive/source-comments/0341-top-up-deep-links-prefill-only-and-disclose-clamping.md).
- **ADR-0342:** A compromised or malformed checkout response cannot redirect the paying user to an unsafe destination. See [archived source comments](archive/source-comments/0342-checkout-navigation-accepts-only-safe-targets.md).

## Sources

- [ADR-0337 — Referral rewards follow deposit-gated grant rules](archive/pre-consolidation/0337-referral-rewards-follow-deposit-gated-grant-rules.md)
- [ADR-0338 — Billing usage aggregates expose settled money only](archive/pre-consolidation/0338-billing-usage-aggregates-expose-settled-money-only.md)
- [ADR-0339 — Prepaid wallet balance is a hard cap with separate expiring grants](archive/pre-consolidation/0339-prepaid-wallet-balance-is-a-hard-cap-with-separate-expiring-grants.md)
- [ADR-0340 — Wallet runway uses pooled trailing-day debit burn](archive/pre-consolidation/0340-wallet-runway-uses-pooled-trailing-day-debit-burn.md)
- [ADR-0341 — Top-up deep links prefill only and disclose clamping](archive/pre-consolidation/0341-top-up-deep-links-prefill-only-and-disclose-clamping.md)
- [ADR-0342 — Checkout navigation accepts only safe targets](archive/pre-consolidation/0342-checkout-navigation-accepts-only-safe-targets.md)
