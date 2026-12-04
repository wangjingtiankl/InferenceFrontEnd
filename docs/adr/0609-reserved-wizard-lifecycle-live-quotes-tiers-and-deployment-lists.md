---
status: accepted
date: 2026-12-04
consolidates:
  - "0355"
  - "0356"
  - "0357"
  - "0358"
  - "0359"
  - "0360"
---

# Frontend ADR-0609: Reserved wizard lifecycle, live quotes, tiers, and deployment lists

## Context

This domain record consolidates ADR-0355 through ADR-0360. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0355 — The wizard owns steps while the reserved hook owns quote lifecycle.** Keep reserved orchestration in useReservedPath and invalidate the quote whenever model or version changes.
- **ADR-0356 — Only a sellable live quote unlocks purchase.** Treat continue as navigation only, open the purchase step only with a current sellable quote, and keep refusals on the declaration step.
- **ADR-0357 — Deployment errors preserve product-boundary guidance.** Route errors through the deployments error taxonomy, preserving mapped operator/product guidance and the standard fallback for unmapped codes.
- **ADR-0358 — Expert and guided modes share one reserved step model.** Render the same StepShell content in both modes; expert mode expands it and removes accordion gating.
- **ADR-0359 — Deployment filters partition states and keep one live indicator.** Assign every deployment to exactly one filter group and keep count plus live/idle status in the page header’s single ARIA live region.
- **ADR-0360 — Deployment rows preserve package-window and metered compatibility.** Let the package window govern reserved rows and do not invent idle-timeout or machine details for metered rows.

## Consequences

- **ADR-0355:** The step machine stays separate from pricing state and a stale handle cannot survive a model/version switch. See [archived source comments](archive/source-comments/0355-the-wizard-owns-steps-while-the-reserved-hook-owns-quote-lifecycle.md).
- **ADR-0356:** The button never requests a price or bypasses quote validity, and buyers cannot purchase a refusal. See [archived source comments](archive/source-comments/0356-only-a-sellable-live-quote-unlocks-purchase.md).
- **ADR-0357:** An out-of-scope model names the licence/delivery route instead of telling the buyer merely to choose a smaller model. See [archived source comments](archive/source-comments/0357-deployment-errors-preserve-product-boundary-guidance.md).
- **ADR-0358:** The two modes cannot drift into different step content or validation models. See [archived source comments](archive/source-comments/0358-expert-and-guided-modes-share-one-reserved-step-model.md).
- **ADR-0359:** Filter counts remain coherent and assistive technology receives one authoritative status announcement. See [archived source comments](archive/source-comments/0359-deployment-filters-partition-states-and-keep-one-live-indicator.md).
- **ADR-0360:** Legacy and current billing modes remain displayable without exposing obsolete machine facts. See [archived source comments](archive/source-comments/0360-deployment-rows-preserve-package-window-and-metered-compatibility.md).

## Sources

- [ADR-0355 — The wizard owns steps while the reserved hook owns quote lifecycle](archive/pre-consolidation/0355-the-wizard-owns-steps-while-the-reserved-hook-owns-quote-lifecycle.md)
- [ADR-0356 — Only a sellable live quote unlocks purchase](archive/pre-consolidation/0356-only-a-sellable-live-quote-unlocks-purchase.md)
- [ADR-0357 — Deployment errors preserve product-boundary guidance](archive/pre-consolidation/0357-deployment-errors-preserve-product-boundary-guidance.md)
- [ADR-0358 — Expert and guided modes share one reserved step model](archive/pre-consolidation/0358-expert-and-guided-modes-share-one-reserved-step-model.md)
- [ADR-0359 — Deployment filters partition states and keep one live indicator](archive/pre-consolidation/0359-deployment-filters-partition-states-and-keep-one-live-indicator.md)
- [ADR-0360 — Deployment rows preserve package-window and metered compatibility](archive/pre-consolidation/0360-deployment-rows-preserve-package-window-and-metered-compatibility.md)
