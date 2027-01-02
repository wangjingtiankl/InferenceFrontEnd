---
status: accepted
date: 2026-12-04
consolidates:
  - "0505"
  - "0506"
  - "0507"
  - "0508"
  - "0509"
  - "0510"
---

# Frontend ADR-0634: Grants, dataset attribution, eval views, usage, and observability

## Context

This domain record consolidates ADR-0505 through ADR-0510. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0505 — Grant credit remains separate from paid balance and has no expiry field.** grantCents is a sibling figure, never blended into paid balance, and no expiry is published.
- **ADR-0506 — Dataset project attribution uses the shared active-project gate.** Foreign/missing projects are 404 and archived projects 409 through requireActiveProject.
- **ADR-0507 — Evaluation tenant views expose scores and charges while hiding machine and cost basis.** The cap mirrors eval.maxExamples. Legs/reports expose scores, counts and charged money but no card, card-seconds, formation, rate or source cost. Report is returned on GET; production stores reportUri. The mock sells no tiers, so every run is leg-billed and has one fee slot.
- **ADR-0508 — Evaluation mode, scorer errors, export, and project attribution are explicit contracts.** Single has no base or winner; paired is default and requires a different base over the same examples. Registered bad scorer fields are invalid argument; unregistered types are unsupported scorer. Export refuses non-completed with 409; project attribution is 404/409.
- **ADR-0509 — Metered usage wire values are settled money plus customer-owned counts.** Usage contains value, period, aggregation, source and rollupLag, not records. Tenant unit is CNY, count is requests/jobs or null, and card-seconds stay internal. Inference uses settled lines; mock training prices elapsed card time at card rate.
- **ADR-0510 — Observability preserves the full usage envelope and names no training machine.** It returns per-domain aggregates plus advancedAccess.granted and no records. Domains publish CNY and customer count; card-seconds stay internal and training progress names no card.

## Consequences

- **ADR-0505:** The console cannot misstate paid funds or invent expiry policy.
- **ADR-0506:** Attribution matches other workload handlers.
- **ADR-0507:** The UI renders score/charge facts without machine economics or treating rows as report stores.
- **ADR-0508:** Forms/exports do not invent comparisons and failures map to backend categories.
- **ADR-0509:** Billing/observability share one shape without leaking machine quantities.
- **ADR-0510:** Consumers read both keys and progress without machine details.

