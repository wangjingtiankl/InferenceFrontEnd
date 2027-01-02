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

This domain record consolidates ADR-0337 through ADR-0342. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0337 — Referral rewards follow deposit-gated grant rules.** Keep the reward amount in programme copy, bind the invitee at signup, describe grant credit as non-cash and lapsing, use the org id as the invite code, and report clipboard success only from the actual copy result including fallback.
- **ADR-0338 — Billing usage aggregates expose settled money only.** Present the settled CNY charge as the monetary usage value and avoid adding a separate currency label to the already formatted amount.
- **ADR-0339 — Prepaid wallet balance is a hard cap with separate expiring grants.** Treat paid balance as the spending cap with no overdraft, show grant credit separately, include both ledgers in the low-balance total, and mention expiry without inventing an arrival date.
- **ADR-0340 — Wallet runway uses pooled trailing-day debit burn.** Calculate hours remaining from this balance ledger’s trailing-24-hour debits across inference, training, storage and eval; return no runway claim when burn is zero.
- **ADR-0341 — Top-up deep links prefill only and disclose clamping.** Accept only positive plain decimal amounts as prefills, preserve sentinel and manual-form behavior, clamp to the same ¥10–¥50,000 server window, disclose adjustment, and never auto-pay from a link.
- **ADR-0342 — Checkout navigation accepts only safe targets.** Allow console-relative paths and absolute HTTPS URLs only; reject active schemes, protocol-relative targets, cleartext and malformed URLs, and surface an error instead of navigating.

## Consequences

- **ADR-0337:** The offer cannot imply cash or refundability, and clipboard feedback remains truthful in non-secure contexts.
- **ADR-0338:** Machine capability information stays off the tenant billing surface while operational metadata remains available in the raw payload viewer.
- **ADR-0339:** A blended figure cannot hide grant expiry, and users with grant credit are not incorrectly urged to top up.
- **ADR-0340:** Runway reflects pooled spend and never turns zero observed burn into a misleading infinite number.
- **ADR-0341:** Deep links remain actionable without confusing return-flow sentinels or charging without customer intent.
- **ADR-0342:** A compromised or malformed checkout response cannot redirect the paying user to an unsafe destination.

