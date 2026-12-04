---
status: accepted
date: 2026-12-04
consolidates:
  - "0409"
  - "0410"
  - "0411"
  - "0412"
  - "0413"
  - "0414"
---

# Frontend ADR-0618: Public pricing layout, assumptions, fallbacks, and accessibility

## Context

This domain record consolidates ADR-0409 through ADR-0414. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0409 — Landing mechanism chain layout preserves cascade and connection order.** Keep connector geometry in the component cascade and preserve source-to-target order instead of using absolute offsets that break at responsive sizes.
- **ADR-0410 — Public landing prices describe workload, not machine inventory.** Describe prices through public workload and duration tiers, source them from the generated public rate card, and never expose GPU type/count as a pricing selector.
- **ADR-0411 — Public pricing merges adjacent equal-price model sizes.** Merge only adjacent sizes that share a price into an interval; preserve gaps and do not collapse differing prices.
- **ADR-0412 — Public pricing tier selector is single-choice and accessible.** Show one tier at a time, default to the lowest public starting tier without implying recommendation, and retain tablist keyboard and selected-state semantics.
- **ADR-0413 — Public pricing assumptions and edition claims stay explicit.** Tie every displayed price to its declared workload and edition, keep the default workload consistent with comparison, and label starting-price claims as starting points rather than universal totals.
- **ADR-0414 — Missing public prices use quotation fallback and accessible transitions.** Render “按需报价” when no published price exists, announce meaningful changes to assistive technology, and use fade motion only as progressive enhancement.

## Consequences

- **ADR-0409:** The chain remains legible and connected across breakpoints and translations. See [archived source comments](archive/source-comments/0409-landing-mechanism-chain-layout-preserves-cascade-and-connection-order.md).
- **ADR-0410:** Public pages stay consistent with reserved/training/billing claim restrictions and backend-owned prices. See [archived source comments](archive/source-comments/0410-public-landing-prices-describe-workload-not-machine-inventory.md).
- **ADR-0411:** The displayed range accurately summarizes the generated rate card without inventing intermediate prices. See [archived source comments](archive/source-comments/0411-public-pricing-merges-adjacent-equal-price-model-sizes.md).
- **ADR-0412:** Users are not shown contradictory bundles and can operate the selector with a keyboard or screen reader. See [archived source comments](archive/source-comments/0412-public-pricing-tier-selector-is-single-choice-and-accessible.md).
- **ADR-0413:** Visitors can compare like-for-like offers and are not led to apply the lowest price to every workload. See [archived source comments](archive/source-comments/0413-public-pricing-assumptions-and-edition-claims-stay-explicit.md).
- **ADR-0414:** The UI never guesses a price or shows a dead dash, and reduced-motion users retain stable readable content. See [archived source comments](archive/source-comments/0414-missing-public-prices-use-quotation-fallback-and-accessible-transitions.md).

## Sources

- [ADR-0409 — Landing mechanism chain layout preserves cascade and connection order](archive/pre-consolidation/0409-landing-mechanism-chain-layout-preserves-cascade-and-connection-order.md)
- [ADR-0410 — Public landing prices describe workload, not machine inventory](archive/pre-consolidation/0410-public-landing-prices-describe-workload-not-machine-inventory.md)
- [ADR-0411 — Public pricing merges adjacent equal-price model sizes](archive/pre-consolidation/0411-public-pricing-merges-adjacent-equal-price-model-sizes.md)
- [ADR-0412 — Public pricing tier selector is single-choice and accessible](archive/pre-consolidation/0412-public-pricing-tier-selector-is-single-choice-and-accessible.md)
- [ADR-0413 — Public pricing assumptions and edition claims stay explicit](archive/pre-consolidation/0413-public-pricing-assumptions-and-edition-claims-stay-explicit.md)
- [ADR-0414 — Missing public prices use quotation fallback and accessible transitions](archive/pre-consolidation/0414-missing-public-prices-use-quotation-fallback-and-accessible-transitions.md)
