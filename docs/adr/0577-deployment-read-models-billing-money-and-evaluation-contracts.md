---
status: accepted
date: 2026-12-04
consolidates:
  - "0163"
  - "0164"
  - "0165"
  - "0166"
  - "0167"
  - "0168"
---

# Frontend ADR-0577: Deployment read models, billing money, and evaluation contracts

## Context

This domain record consolidates ADR-0163 through ADR-0168. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0163 — Deployment is a purchase promise, not machine facts.** Expose only the declared spec and reserved window the tenant bought; allow legacy rows to have neither promise field.
- **ADR-0164 — Deployment timeline and failure are durable read models.** Keep failure absent when no failure exists and retain durable code/message after hard delete without container logs.
- **ADR-0165 — Inference billing exposes money, not cost basis.** Require the tenant reconciliation fields, keep costCny nullable for covered units, and expose only settled money and grant provenance.
- **ADR-0166 — Eval charges have one money slot.** Expose charged money and counts without rates, providers, or card-seconds; allow null id for a failed partially charged run and nullable leg charge for run-level pricing.
- **ADR-0167 — Eval quotes hide the price basis.** Expose only the amount and claim, never card, formation, cap, or rate; preserve null for a quote stored before the claim was frozen.
- **ADR-0168 — Eval scorer configuration is discriminated.** Narrow string versus judge scorers, attach normalization knobs to string scorers, and attach judgeVersionId plus rubric to judge scorers.

## Consequences

- **ADR-0163:** Historical packages render as legacy instead of fabricating a promise, and machine topology never crosses the tenant wire. See [archived source comments](archive/source-comments/0163-deployment-is-a-purchase-promise-not-machine-facts.md).
- **ADR-0164:** The console can explain bring-up and failure without pretending logs or nonexistent failure facts are available. See [archived source comments](archive/source-comments/0164-deployment-timeline-and-failure-are-durable-read-models.md).
- **ADR-0165:** Tenant billing cannot reveal or reconstruct platform economics and card configuration. See [archived source comments](archive/source-comments/0165-inference-billing-exposes-money-not-cost-basis.md).
- **ADR-0166:** A run-level fee cannot be double-counted as leg fees, and failed but accrued charges remain visible. See [archived source comments](archive/source-comments/0166-eval-charges-have-one-money-slot.md).
- **ADR-0167:** The tenant sees what the evaluation costs and buys without receiving the platform pricing basis. See [archived source comments](archive/source-comments/0167-eval-quotes-hide-the-price-basis.md).
- **ADR-0168:** EvalDetail can safely branch on scorer type and send the correct judge inputs. See [archived source comments](archive/source-comments/0168-eval-scorer-configuration-is-discriminated.md).

## Sources

- [ADR-0163 — Deployment is a purchase promise, not machine facts](archive/pre-consolidation/0163-deployment-is-a-purchase-promise-not-machine-facts.md)
- [ADR-0164 — Deployment timeline and failure are durable read models](archive/pre-consolidation/0164-deployment-timeline-and-failure-are-durable-read-models.md)
- [ADR-0165 — Inference billing exposes money, not cost basis](archive/pre-consolidation/0165-inference-billing-exposes-money-not-cost-basis.md)
- [ADR-0166 — Eval charges have one money slot](archive/pre-consolidation/0166-eval-charges-have-one-money-slot.md)
- [ADR-0167 — Eval quotes hide the price basis](archive/pre-consolidation/0167-eval-quotes-hide-the-price-basis.md)
- [ADR-0168 — Eval scorer configuration is discriminated](archive/pre-consolidation/0168-eval-scorer-configuration-is-discriminated.md)
