---
status: accepted
date: 2026-12-04
consolidates:
  - "0391"
  - "0392"
  - "0393"
  - "0394"
  - "0395"
  - "0396"
---

# Frontend ADR-0615: Landing typography, layout, comparison, and calculator scope

## Context

This domain record consolidates ADR-0391 through ADR-0396. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0391 — Landing closing typography follows the single-h1 and subset constraints.** Maintain one page-level h1, respect the loaded font subsets, avoid an eyebrow capsule in closing, and keep the closing title responsive to translated text.
- **ADR-0392 — Landing closing layout and reveal share one alignment grid.** Use the shared 720px closing measure, align heading and actions consistently, and trigger reveal only when both reveal and in-view classes are present.
- **ADR-0393 — Landing comparison axes compare operations, not idle utilization.** Compare operational dimensions and workload outcomes; do not use idle utilization or unsupported machine-specific advantages as the axis.
- **ADR-0394 — Landing comparison and calculator share one pricing model.** Colocate the two operations with their definitions and delegate calculations to the shared monthlyComparison function. Never copy formulas into the comparison component.
- **ADR-0395 — Landing comparison ratios require a meaningful cash-cost baseline.** Show ratio claims only when self-host monthly cash cost is at least the comparable monthly package price; omit a ratio otherwise.
- **ADR-0396 — Landing comparison examples declare workload and self-host input.** Use the published 13B, 8K-token, concurrency-8 workload as the comparison example, and model self-hosting as one monthly machine-cost number rather than machine selection.

## Consequences

- **ADR-0391:** The page does not request unavailable font weights, duplicate the document outline, or clip localized headings. See [archived source comments](archive/source-comments/0391-landing-closing-typography-follows-the-single-h1-and-subset-constraints.md).
- **ADR-0392:** The closing block remains balanced across breakpoints and remains readable without animation. See [archived source comments](archive/source-comments/0392-landing-closing-layout-and-reveal-share-one-alignment-grid.md).
- **ADR-0393:** The comparison supports the reserved-access value proposition without inventing benchmark data. See [archived source comments](archive/source-comments/0393-landing-comparison-axes-compare-operations-not-idle-utilization.md).
- **ADR-0394:** Changing rates, rounding, or pricing rules cannot make the two public surfaces disagree. See [archived source comments](archive/source-comments/0394-landing-comparison-and-calculator-share-one-pricing-model.md).
- **ADR-0395:** Degenerate denominators and misleading above-cost ratios are suppressed. See [archived source comments](archive/source-comments/0395-landing-comparison-ratios-require-a-meaningful-cash-cost-baseline.md).
- **ADR-0396:** Readers can reproduce the comparison and are not asked to infer GPU inventory or hidden cost components. See [archived source comments](archive/source-comments/0396-landing-comparison-examples-declare-workload-and-self-host-input.md).

## Sources

- [ADR-0391 — Landing closing typography follows the single-h1 and subset constraints](archive/pre-consolidation/0391-landing-closing-typography-follows-the-single-h1-and-subset-constraints.md)
- [ADR-0392 — Landing closing layout and reveal share one alignment grid](archive/pre-consolidation/0392-landing-closing-layout-and-reveal-share-one-alignment-grid.md)
- [ADR-0393 — Landing comparison axes compare operations, not idle utilization](archive/pre-consolidation/0393-landing-comparison-axes-compare-operations-not-idle-utilization.md)
- [ADR-0394 — Landing comparison and calculator share one pricing model](archive/pre-consolidation/0394-landing-comparison-and-calculator-share-one-pricing-model.md)
- [ADR-0395 — Landing comparison ratios require a meaningful cash-cost baseline](archive/pre-consolidation/0395-landing-comparison-ratios-require-a-meaningful-cash-cost-baseline.md)
- [ADR-0396 — Landing comparison examples declare workload and self-host input](archive/pre-consolidation/0396-landing-comparison-examples-declare-workload-and-self-host-input.md)
