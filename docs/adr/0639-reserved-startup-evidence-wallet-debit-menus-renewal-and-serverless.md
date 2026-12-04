---
status: accepted
date: 2026-12-04
consolidates:
  - "0535"
  - "0536"
  - "0537"
  - "0538"
  - "0539"
  - "0540"
---

# Frontend ADR-0639: Reserved startup evidence, wallet debit, menus, renewal, and serverless

## Context

This domain record consolidates ADR-0535 through ADR-0540. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0535 — Reserved startup estimates, refusal vocabulary, and counterfactuals are wire contracts.** Quote has first-load class/window but no ready time. Demo evidence covers raw interval, P90 and null; hub-pinned stands in for hot because no all-provider attestation. Token/speech declarations differ and arm uses field presence. Two mock refusal codes retain detail; next-rung or over-top refusal applies. Every counterfactual is re-solved, lowers the binding axis, preserves per-stream-at-concurrency, and uses measured same-model/same-arm siblings.
- **ADR-0536 — Reserved wallet debit is strict, idempotent, attributable, and refuses missing balances.** Tier price debits pooled balance before create and attributes project when present, with stable server key. Missing balance is 404, insufficient is 409; refusal changes neither balance nor ledger. Already-billed replay succeeds without debit/funds check and no zero balance is auto-created.
- **ADR-0537 — Reserved options are a coupled menu matrix, not independent selector lists.** Menu is a matrix for one version. Mock only bounds measurement/ladders, so it publishes ladders rather than a second solver. No price/machine appears; quote owns price.
- **ADR-0538 — Unmeasured reserved menus return a platform refusal packet and arm-correct easiest declaration.** Return empty matrix plus reasons/re-solved counterfactuals, not error. Start from easiest rung of version arm because no declaration exists. Speech omits contexts; token alone carries that discriminant.
- **ADR-0539 — Reserved renewal uses expectedReservedUntil as CAS and idempotency base.** Price table comes from bought quote; unknown is 404 and non-reserved 409. expectedReservedUntil is CAS/idempotency key; stale is 409 before debit. Strict debit precedes window move, so refusal leaves current window.
- **ADR-0540 — Serverless estimate and create preserve mapped 200 verdicts and operator gating.** Four-field estimate maps errors to status/warnings, uses 1.3x redundancy and ~800/param-billions TPS. Create maps sold-out/undeployable/unknown to 200 pending; soldout name forces queuing and success creates pollable metered row. Create is roster-gated; estimate publishes no row; serverless row has no promise.

## Consequences

- **ADR-0535:** UI renders honest unknown evidence and one-click alternatives that do not immediately fail. See [archived source comments](archive/source-comments/0535-reserved-startup-estimates-refusal-vocabulary-and-counterfactuals-are-wire-contracts.md).
- **ADR-0536:** Purchases cannot be free/partial and retries are idempotent. See [archived source comments](archive/source-comments/0536-reserved-wallet-debit-is-strict-idempotent-attributable-and-refuses-missing-balances.md).
- **ADR-0537:** Console offers acceptable combinations while matrix shape stays production-like. See [archived source comments](archive/source-comments/0537-reserved-options-are-a-coupled-menu-matrix-not-independent-selector-lists.md).
- **ADR-0538:** Console renders verdict without inventing alternatives or quoting an empty menu. See [archived source comments](archive/source-comments/0538-unmeasured-reserved-menus-return-a-platform-refusal-packet-and-arm-correct-easiest-decla.md).
- **ADR-0539:** Retries/concurrency cannot double-charge or double-extend and preview equals debit. See [archived source comments](archive/source-comments/0539-reserved-renewal-uses-expectedreserveduntil-as-cas-and-idempotency-base.md).
- **ADR-0540:** Pending UI works without raw errors, tenants cannot create, and no package promise is fabricated. See [archived source comments](archive/source-comments/0540-serverless-estimate-and-create-preserve-mapped-200-verdicts-and-operator-gating.md).

## Sources

- [ADR-0535 — Reserved startup estimates, refusal vocabulary, and counterfactuals are wire contracts](archive/pre-consolidation/0535-reserved-startup-estimates-refusal-vocabulary-and-counterfactuals-are-wire-contracts.md)
- [ADR-0536 — Reserved wallet debit is strict, idempotent, attributable, and refuses missing balances](archive/pre-consolidation/0536-reserved-wallet-debit-is-strict-idempotent-attributable-and-refuses-missing-balances.md)
- [ADR-0537 — Reserved options are a coupled menu matrix, not independent selector lists](archive/pre-consolidation/0537-reserved-options-are-a-coupled-menu-matrix-not-independent-selector-lists.md)
- [ADR-0538 — Unmeasured reserved menus return a platform refusal packet and arm-correct easiest declaration](archive/pre-consolidation/0538-unmeasured-reserved-menus-return-a-platform-refusal-packet-and-arm-correct-easiest-decla.md)
- [ADR-0539 — Reserved renewal uses expectedReservedUntil as CAS and idempotency base](archive/pre-consolidation/0539-reserved-renewal-uses-expectedreserveduntil-as-cas-and-idempotency-base.md)
- [ADR-0540 — Serverless estimate and create preserve mapped 200 verdicts and operator gating](archive/pre-consolidation/0540-serverless-estimate-and-create-preserve-mapped-200-verdicts-and-operator-gating.md)
